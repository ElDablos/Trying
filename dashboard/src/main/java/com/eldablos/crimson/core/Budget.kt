package com.eldablos.crimson.core

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.time.YearMonth
import kotlin.math.ceil
import kotlin.math.floor

/**
 * The money plan, payday by payday: what that one brings in, less the bills that come out of it and the savings, and
 * how the rest could be split. A monthly bill is spread evenly over the paydays unless you've said which it comes
 * out of. Anything about one payday is kept by the last day of its pay period, so moving the payday doesn't lose it.
 */
object Budget {
    enum class Every(val label: String, val times: Int) { WEEK("a week", 52), FORTNIGHT("a fortnight", 26), MONTH("a month", 12), YEAR("a year", 1), ONCE("just once", 0) }

    fun every(s: String?): Every = when (s?.lowercase()?.take(4)) { "week" -> Every.WEEK; "fort", "payd" -> Every.FORTNIGHT; "year", "annu" -> Every.YEAR; "once", "one-" -> Every.ONCE; else -> Every.MONTH }

    /**
     * [day]: the day of the month it goes out, if you've said. [parts]: a monthly bill that comes out of that many paydays
     * a month (the first ones, or the [last]) in equal parts; 0 spreads it over all of them. [on]: when a one-off is due,
     * planned for since [since]. [start] and [end]: the days it begins and stops. [later]: a new amount, and from when.
     * [forced]: paydays you've said it does (true) or doesn't come out of. [paid]: ones where it's been paid.
     */
    data class Bill(val name: String, val amount: Double, val every: Every, val day: Int? = null, val parts: Int = 0, val last: Boolean = false, val on: LocalDate? = null, val since: LocalDate? = null,
                    val start: LocalDate? = null, val end: LocalDate? = null, val later: Pair<LocalDate, Double>? = null, val forced: Map<LocalDate, Boolean> = emptyMap(), val paid: Set<LocalDate> = emptySet())
    /** What you've decided to spend on something, per payday (null: still a suggestion), and [once] for a payday that's different. */
    data class Pot(val name: String, val amount: Double?, val once: Map<LocalDate, Double> = emptyMap())
    /** [pays]: a payday that brings in something other than the usual [pay]. [since]: when the plan was started. */
    data class Book(val bills: List<Bill> = emptyList(), val pots: List<Pot> = emptyList(), val pay: Double? = null, val pays: Map<LocalDate, Double> = emptyMap(), val since: LocalDate = FIRST) {
        val empty: Boolean get() = bills.isEmpty() && pots.isEmpty() && pay == null && pays.isEmpty()
        fun bill(b: Bill) = if (bills.any { it.name.equals(b.name, true) }) copy(bills = bills.map { if (it.name.equals(b.name, true)) b else it }) else copy(bills = bills + b)
        fun pot(p: Pot) = if (pots.any { it.name.equals(p.name, true) }) copy(pots = pots.map { if (it.name.equals(p.name, true)) p else it }) else copy(pots = pots + p)
        fun without(name: String) = copy(bills = bills.filterNot { it.name.equals(name, true) }, pots = pots.filterNot { it.name.equals(name, true) })
        fun paid(v: Double?) = copy(pay = v)
    }

    /** The plan came in with 2.9. */
    private val FIRST = LocalDate.of(2026, 12, 28)

    /** One line of what's left: [mine] when you set it, otherwise it's a suggestion. [spent] since the payday; [usual] a payday, lately. */
    class Share(val name: String, val amount: Double, val mine: Boolean, val spent: Double = 0.0, val usual: Double? = null)
    /** A bill's part in one payday; 0 when it doesn't come out of it. */
    class Line(val bill: Bill, val amount: Double, val paid: Boolean)
    /** Something worth knowing, and what to say to Jarvis to do it. */
    class Tip(val text: String, val label: String? = null, val say: String? = null)

    /** One payday's money, on [payday], to last until [until]. [end] is its pay period's last day. [spent]: all of it so far, bills aside. */
    class Plan(val end: LocalDate, val payday: LocalDate, val until: LocalDate, val pay: Double?, val from: String, val lines: List<Line>, val savings: Double, val shares: List<Share>, val spent: Double, val now: Boolean) {
        val bills: Double get() = ceil(lines.sumOf { it.amount } - 1e-6)
        /** What's left for everything else. Null until there's a pay to go on. */
        val free: Double? get() = pay?.let { it - bills - savings }
        val days: Long get() = java.time.temporal.ChronoUnit.DAYS.between(payday, until).coerceAtLeast(1)
        val weekly: Double? get() = free?.let { it * 7 / days }
        /** What's still there of it. */
        val left: Double? get() = free?.let { it - spent }
        var tips: List<Tip> = emptyList()
    }

    private fun prefs(context: Context) = context.getSharedPreferences("budget", Context.MODE_PRIVATE)

    fun book(context: Context): Book = parse(prefs(context).getString("book", null))
    fun save(context: Context, b: Book) = prefs(context).edit().putString("book", format(if (book(context).empty) b.copy(since = LocalDate.now()) else b)).apply()

    fun format(b: Book): String {
        fun <V> map(m: Map<LocalDate, V>) = JSONObject().also { o -> m.forEach { (k, v) -> o.put(k.toString(), v) } }
        return JSONObject().put("pay", b.pay ?: JSONObject.NULL).put("since", b.since.toString()).put("pays", map(b.pays))
            .put("bills", JSONArray(b.bills.map { JSONObject().put("n", it.name).put("a", it.amount).put("e", it.every.name).put("d", it.day ?: 0).put("p", it.parts).put("l", it.last).put("on", it.on?.toString() ?: "").put("since", it.since?.toString() ?: "")
                .put("start", it.start?.toString() ?: "").put("end", it.end?.toString() ?: "").put("lf", it.later?.first?.toString() ?: "").put("la", it.later?.second ?: 0.0).put("f", map(it.forced)).put("paid", JSONArray(it.paid.map { d -> d.toString() })) }))
            .put("pots", JSONArray(b.pots.map { JSONObject().put("n", it.name).put("a", it.amount ?: JSONObject.NULL).put("o", map(it.once)) })).toString()
    }

    fun parse(raw: String?): Book = runCatching {
        val o = JSONObject(raw!!)
        fun each(k: String) = o.getJSONArray(k).let { a -> (0 until a.length()).map { a.getJSONObject(it) } }
        fun JSONObject.date(k: String) = optString(k).takeIf { it.isNotEmpty() }?.let { LocalDate.parse(it) }
        fun <V> JSONObject.map(k: String, v: (JSONObject, String) -> V): Map<LocalDate, V> = optJSONObject(k)?.let { m -> m.keys().asSequence().associate { LocalDate.parse(it) to v(m, it) } }.orEmpty()
        Book(each("bills").map { b -> Bill(b.getString("n"), b.getDouble("a"), Every.valueOf(b.getString("e")), b.optInt("d").takeIf { d -> d in 1..31 }, b.optInt("p"), b.optBoolean("l"), b.date("on"), b.date("since"), b.date("start"), b.date("end"),
                b.date("lf")?.let { it to b.getDouble("la") }, b.map("f") { m, k -> m.getBoolean(k) }, b.optJSONArray("paid")?.let { a -> (0 until a.length()).map { LocalDate.parse(a.getString(it)) }.toSet() }.orEmpty()) },
            each("pots").map { Pot(it.getString("n"), if (it.isNull("a")) null else it.getDouble("a"), it.map("o") { m, k -> m.getDouble(k) }) }, if (o.isNull("pay")) null else o.getDouble("pay"), o.map("pays") { m, k -> m.getDouble(k) }, o.date("since") ?: FIRST)
    }.getOrDefault(Book())

    // --- Which bills come out of which payday ---

    private fun step(s: Pay.Setup) = 364L / s.periods
    /** The payday after the one for the period ending [end]. */
    private fun next(end: LocalDate, s: Pay.Setup) = Pay.payday(end.plusDays(step(s)), s)

    /** The pay periods paid in the same calendar month as the one ending [end], in order. */
    private fun month(end: LocalDate, s: Pay.Setup): List<LocalDate> = YearMonth.from(Pay.payday(end, s)).let { m -> (-5L..5L).map { end.plusDays(it * step(s)) }.filter { YearMonth.from(Pay.payday(it, s)) == m } }

    /** The pay periods whose payday [b] comes out of, among [ends]: the ones you named, or else [n] of those you haven't ruled out. */
    private fun chosen(b: Bill, ends: List<LocalDate>, n: Int): List<LocalDate> = ends.filter { b.forced[it] == true }.ifEmpty { ends.filter { b.forced[it] != false }.let { if (b.last) it.takeLast(n) else it.take(n) } }

    /** What [b] takes from the payday for the period ending [end]. Pure. */
    fun share(b: Bill, end: LocalDate, s: Pay.Setup): Double {
        val day = Pay.payday(end, s)
        if (b.start != null && !next(end, s).isAfter(b.start) || b.end != null && day.isAfter(b.end)) return 0.0
        val amount = b.later?.takeIf { !day.isBefore(it.first) }?.second ?: b.amount
        if (b.every == Every.ONCE) {
            // Shared over the paydays from when you told him to when it's due; or all from the money it falls in.
            val on = b.on ?: return 0.0
            val near = Pay.periodPaidNear(on, s)
            val before = (-27L..1L).map { near.plusDays(it * step(s)) }.filter { !Pay.payday(it, s).isAfter(on) }
            val ends = before.filter { !Pay.payday(it, s).isBefore(b.since ?: FIRST) }.ifEmpty { before.takeLast(1) }
            return chosen(b, ends, ends.size).let { if (end in it) amount / it.size else 0.0 }
        }
        if (b.every == Every.MONTH && b.parts > 0) return chosen(b, month(end, s), b.parts).let { if (end in it) amount / it.size else 0.0 }
        if (b.forced[end] == false) return 0.0
        val each = amount * b.every.times / s.periods
        // Left out last time: a monthly or yearly bill still has to be found, so this payday makes it up.
        if (b.every == Every.WEEK || b.every == Every.FORTNIGHT) return each
        return each * (1 + generateSequence(end.minusDays(step(s))) { it.minusDays(step(s)) }.takeWhile { b.forced[it] == false }.count())
    }

    /** A payday this bill, one that comes out of certain paydays, leaves alone; and what it takes from the others. */
    private fun skips(b: Bill, end: LocalDate, s: Pay.Setup): Double? = if (b.every == Every.MONTH && (b.parts > 0 || b.forced[end] == false) && share(b, end, s) == 0.0 && (b.end == null || !Pay.payday(end, s).isAfter(b.end)) && (b.start == null || next(end, s).isAfter(b.start)))
        (if (b.parts > 0) b.amount / b.parts else b.amount * 12 / s.periods) else null

    /** The kind of spending (as [Spending] sorts it) that comes out of the pot called [name]. */
    fun kindOf(name: String): String? = when {
        Regex("going out|entertain|fun|social|nights? out", RegexOption.IGNORE_CASE).containsMatchIn(name) -> "Going out"
        else -> Spending.categoryOf(name).takeIf { it != "Other" }
    }

    /** How what's left is split until you say otherwise: a starting point, not a rule. */
    private val SPLIT = listOf("Food" to 45, "Going out" to 25, "Everything else" to 15, "Keep back" to 15)

    /** Your own amounts first (this payday's, if it's different); what's left over is shared out between the usual things you haven't set. Whole fivers, the odd pounds kept back. Pure. */
    fun shares(free: Double, pots: List<Pot>, spent: (String) -> Double = { 0.0 }, usual: (String) -> Double? = { null }, end: LocalDate? = null): List<Share> {
        val mine = pots.mapNotNull { p -> (p.once[end] ?: p.amount)?.let { Share(p.name, it, true, spent(p.name), usual(p.name)) } }
        val rest = free - mine.sumOf { it.amount }
        if (rest <= 0) return mine
        val open = SPLIT.filter { (n, _) -> mine.none { p -> p.name.equals(n, true) || kindOf(n) != null && kindOf(n) == kindOf(p.name) } }
        if (open.isEmpty()) return mine
        val total = open.sumOf { it.second }
        val rounded = open.map { (n, w) -> n to floor(rest * w / total / 5) * 5 }
        val odd = rest - rounded.sumOf { it.second }
        return (mine + rounded.mapIndexed { i, (n, v) -> Share(n, if (i == rounded.lastIndex) floor(v + odd) else v, false, spent(n), usual(n)) }).filter { it.mine || it.amount > 0 }
    }

    /** The bills with a date that go out from [from] up to (not on) [until], in order. Ones that follow your paydays aren't among them. Pure. */
    fun due(bills: List<Bill>, from: LocalDate, until: LocalDate): List<Pair<LocalDate, Bill>> = generateSequence(from) { it.plusDays(1) }.takeWhile { it.isBefore(until) }
        .flatMap { d -> bills.filter { (it.every == Every.MONTH && it.parts == 0 && it.day != null && minOf(it.day, d.lengthOfMonth()) == d.dayOfMonth || it.every == Every.ONCE && it.on == d) &&
            (it.start == null || !d.isBefore(it.start)) && (it.end == null || !d.isAfter(it.end)) }.map { d to it } }.toList()

    /** The pay period of the payday nearest [day], as it's really paid. Pure. */
    fun near(day: LocalDate, s: Pay.Setup): LocalDate = Pay.periodPaidNear(day, s).let { e -> listOf(e.minusDays(step(s)), e, e.plusDays(step(s))) }.minBy { Math.abs(java.time.temporal.ChronoUnit.DAYS.between(Pay.payday(it, s), day)) }

    /** The payday whose money you're on now, if the plan was going by then; otherwise the next one. */
    fun first(b: Book, today: LocalDate, s: Pay.Setup): LocalDate {
        val (a, z) = Pay.nextPaid(today, s)
        if (Pay.payday(z, s) == today) return z
        return a.minusDays(1).takeIf { !Pay.payday(it, s).isBefore(b.since) } ?: z
    }

    /** The plan for this payday and the ones after it, from what's saved on the phone. */
    fun outlook(context: Context, today: LocalDate = LocalDate.now(), count: Int = 7): List<Plan> {
        val s = Pay.setup(context)
        val b = book(context)
        val slips = Payslips.all(context).filter { it.takeHome > 0 }
        val recent3 = slips.takeLast(3)
        fun estimate(end: LocalDate) = runCatching { Pay.period(context, end.minusDays(step(s) - 1), end, s).net }.getOrDefault(0.0).takeIf { it > 0 }?.let { floor(it) }
        // Your own figure, else what the last payslips came to, else the next one's estimate.
        val usual: Pair<Double?, String> = when {
            b.pay != null -> b.pay to "what you told me"
            recent3.isNotEmpty() -> floor(recent3.sumOf { it.takeHome } / recent3.size) to if (recent3.size == 1) "your last payslip" else "your last ${recent3.size} payslips"
            else -> estimate(Pay.nextPaid(today, s).second) to "your next payslip's estimate"
        }
        val pay = { end: LocalDate ->
            val slip = slips.firstOrNull { it.to == end }
            // A finished fortnight's own shifts beat the usual, as long as they look complete and none of it was holiday.
            val worked = if (end.isBefore(today) && generateSequence(end) { it.minusDays(1) }.take(step(s).toInt()).none { Holiday.on(context, it) != null }) estimate(end) else null
            when {
                b.pays[end] != null -> b.pays[end] to "what you told me about this payday"
                slip != null -> slip.takeHome to "its payslip"
                worked != null && (usual.first == null || worked / usual.first!! in .6..1.6) -> worked to "the shifts you worked"
                else -> usual
            }
        }
        val items = Spending.all(context)
        val recent = items.filter { !it.date.isBefore(today.minusDays(56)) && it.date.isBefore(today) }
        // Four weeks of it before calling anything usual.
        val days = recent.minOfOrNull { it.date }?.let { java.time.temporal.ChronoUnit.DAYS.between(it, today) }?.takeIf { it >= 28 }
        return outlook(b, pay, Savings.all(context), today, s, count, items.filter { it.category != "Bills" }, { n -> days?.let { d -> kindOf(n)?.let { k -> recent.filter { it.category == k }.sumOf { it.amount } / d * step(s) } }?.takeIf { it > 0 } })
    }

    /** Pure. [pay]: what the payday for a period brings in, and where that's from. */
    fun outlook(b: Book, pay: (LocalDate) -> Pair<Double?, String>, goals: List<Savings.Goal>, today: LocalDate, s: Pay.Setup, count: Int = 7, items: List<Spending.Item> = emptyList(), usual: (String) -> Double? = { null }): List<Plan> {
        val start = first(b, today, s)
        var gs = goals
        val plans = (0 until count).map { i ->
            val end = start.plusDays(i * step(s))
            val day = Pay.payday(end, s)
            val until = next(end, s)
            val now = !day.isAfter(today)
            val saved = gs.sumOf { g ->
                val put = g.answers.filterKeys { !it.isBefore(day) && it.isBefore(until) }.values.sum()
                if (day in g.answers || now && put > 0) put.coerceAtLeast(0.0)
                else if (day.isBefore(today)) (if (g.since.isAfter(day)) 0.0 else Savings.shareOn(g, day, s))
                else Savings.next(g, day, s)?.takeIf { it.payday == day }?.put ?: 0.0
            }
            if (!day.isBefore(today)) gs = gs.map { g -> Savings.next(g, day, s)?.takeIf { it.payday == day }?.let { g.answered(day, it.put) } ?: g }
            val (money, from) = pay(end)
            val lines = b.bills.map { Line(it, share(it, end, s), end in it.paid) }.filter { it.amount > 0 || skips(it.bill, end, s) != null }.sortedByDescending { it.amount }
            val mine = if (now) items.filter { !it.date.isBefore(day) && it.date.isBefore(until) } else emptyList()
            val spent = { n: String -> kindOf(n)?.let { k -> mine.filter { it.category == k }.sumOf { it.amount } } ?: mine.filter { it.what.equals(n, true) }.sumOf { it.amount } }
            val free = money?.let { it - ceil(lines.sumOf { l -> l.amount } - 1e-6) - saved }
            Plan(end, day, until, money, from, lines, saved, if (free == null) shares(0.0, b.pots, spent, usual, end) else shares(free, b.pots, spent, usual, end), mine.sumOf { it.amount }, now)
        }
        plans.forEachIndexed { i, p -> p.tips = tips(plans, i, b, goals, today, s) }
        return plans
    }

    /** What's worth saying about the payday at [i], most pressing first, a handful at most. Pure. */
    private fun tips(all: List<Plan>, i: Int, b: Book, goals: List<Savings.Goal>, today: LocalDate, s: Pay.Setup): List<Tip> {
        val p = all[i]
        val f = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)
        val short = DateTimeFormatter.ofPattern("d MMM", Locale.UK)
        val say = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.UK)
        fun lb(v: Double) = Savings.pounds(ceil(v - 1e-9))
        fun names(l: List<String>) = if (l.size < 2) l.joinToString("") else l.dropLast(1).joinToString(", ") + " and " + l.last()
        val out = ArrayList<Tip>()
        if (i == 0 && p.pay == null) out += Tip("Tell me roughly what you take home each payday and I'll work out the rest: \"I get about £900 a payday\".")
        if (i == 0 && b.bills.isEmpty()) out += Tip("Add your bills (rent, phone, travel, subscriptions) so I only plan with money that's really yours to spend.")

        // The goal with the biggest share: giving it longer is what frees most up.
        val big = goals.mapNotNull { g -> Savings.next(g, today, s)?.let { g to it.put } }.maxByOrNull { it.second }
        fun ease(by: Double): Tip? = big?.let { (g, put) ->
            val to = put - by
            Savings.dateFor(g, to, today, s)?.takeIf { it.isAfter(g.by) }?.let { d ->
                Tip("Finishing ${if (g.name.isBlank()) "your savings goal" else "\"${g.name}\""} by ${d.format(f)} instead of ${g.by.format(f)} brings it down to ${lb(to)} a payday.", "Finish by ${d.format(short)}", "Finish my ${g.name.ifBlank { "savings" }} by ${d.format(say)}")
            }
        }
        val free = p.free
        val set = p.shares.filter { it.mine }.sumOf { it.amount }
        if (free != null) {
            if (free < 0) {
                val spare = all.take(i).filter { (it.left ?: 0.0) > 0 }.maxByOrNull { it.left!! }
                out += Tip("Bills and savings come to ${lb(-free)} more than your pay on ${p.payday.format(f)}." + (spare?.takeIf { it.left!! > -free }?.let { " Keep ${lb(-free)} back from ${it.payday.format(f)} to cover it." } ?: ""))
                ease(ceil(-free / 5) * 5)?.let { out += it }
            } else if (set > free) out += Tip("You've planned ${lb(set - free)} more spending than there is on ${p.payday.format(f)}. Something needs trimming.")
            else p.shares.firstOrNull { kindOf(it.name) == "Food & drink" && !it.mine }?.takeIf { it.amount * 7 / p.days < 35 }?.let { food ->
                out += Tip("That only leaves about ${lb(food.amount * 7 / p.days)} a week for food, which is tight.")
                ease(20.0)?.let { out += it }
            }
        }
        // One further on that won't stretch: warn while there's still money to keep back.
        if (i == 0) all.drop(1).firstOrNull { (it.free ?: 0.0) < 0 }?.let { q -> val need = -q.free!!
            out += Tip("${q.payday.format(f)} is ${lb(need)} short${q.lines.firstOrNull()?.takeIf { it.amount > 0 }?.let { " (${it.bill.name} takes ${lb(it.amount)})" } ?: ""}. " + if ((p.left ?: 0.0) > need) "Keep ${lb(need)} back from this payday and it's covered." else "Worth cutting back a bit before then.") }
        val behind = goals.map { it to Savings.behind(it, today, s) }.filter { it.second >= 1 }.maxByOrNull { it.second }
        // A payday some bills leave alone: the extra, and what to do with it. Not once it's half gone.
        val off = p.lines.filter { it.amount == 0.0 && !it.paid }.mapNotNull { l -> skips(l.bill, p.end, s)?.let { l.bill.name to it } }
        if (off.isNotEmpty() && free != null && free > 0) {
            val more = off.sumOf { it.second }
            val g = behind?.first ?: big?.first
            val extra = if (behind != null) minOf(ceil(behind.second), floor(more)) else floor(minOf(more, free - set) / 2 / 5) * 5
            val done = g?.boosts?.containsKey(p.payday) == true
            val could = g != null && !done && extra >= 10 && extra <= free - set && !p.payday.isBefore(today) && all.none { (it.free ?: 0.0) < 0 }
            out += Tip("No ${names(off.map { it.first.lowercase() })} out of this one, so there's about ${lb(more)} more than usual." + (if (could) (if (behind != null) " Put ${lb(extra)} of it towards ${if (extra >= behind.second) "catching up and you're back on track" else "catching up"}." else " Put ${lb(extra)} extra into ${if (g!!.name.isBlank()) "your savings" else g.title} and enjoy the rest.") else if (g == null) " Good one to start some savings with." else ""),
                "Save ${lb(extra)} extra".takeIf { could }, if (could) "Put £${extra.toInt()} extra into my ${g!!.name.ifBlank { "savings" }} on ${p.payday.format(say)}" else null)
        }
        if (i == 0) {
            // Payday's been, and he hasn't heard about the savings.
            if (p.payday.isBefore(today)) goals.filter { !it.done && !it.since.isAfter(p.payday) && it.answers.keys.none { d -> !d.isBefore(p.payday) && d.isBefore(p.until) } }.takeIf { it.isNotEmpty() && p.savings > 0 }?.let {
                out += Tip("Did ${lb(p.savings)} go into savings on ${p.payday.format(f)}? If not, just say \"I missed my savings\" and I'll sort out the rest.", "Yes, it's saved", "I've put it aside") }
            // Missed some savings: the way back that fits.
            goals.forEach { g -> Savings.catchUp(g, today, s, room(all, g, today, s))?.takeIf { g.catchBy == null || g.catchBy.isBefore(today) }?.let { c ->
                c.best?.let { w -> out += Tip("${if (g.name.isBlank()) "Savings are" else "${g.title} is"} ${lb(c.behind)} behind. ${lb(w.extra)} extra ${if (w.paydays == 1) "next payday" else "for ${w.paydays} paydays"} gets you back to ${lb(c.usual)}.", if (w.paydays == 1) "Catch up next payday" else "Catch up over ${w.paydays} paydays", "Catch up ${if (g.name.isBlank()) "" else "on ${g.name} "}over ${w.paydays} payday${if (w.paydays == 1) "" else "s"}") }
            } }
            // Money that's about to be needed, before this plan's own payday.
            if (p.payday.isAfter(today)) due(b.bills.filter { p.end.minusDays(step(s)) !in it.paid }, today, p.payday).takeIf { it.isNotEmpty() }?.let { d -> out += Tip("Going out before payday: ${d.take(3).joinToString(", ") { (on, x) -> "${x.name} ${Savings.pounds(x.amount)} on ${on.format(f)}" }}.") }
        }
        // Going out of this one's money, and more than its share.
        due(b.bills.filter { p.end !in it.paid }, maxOf(p.payday, today), p.until).filter { (_, x) -> x.amount > share(x, p.end, s) + 1 }.takeIf { it.isNotEmpty() }?.let { d ->
            val total = d.sumOf { it.second.amount }
            val part = d.sumOf { share(it.second, p.end, s) }
            out += Tip("${names(d.map { "${it.second.name} (${Savings.pounds(it.second.amount)}, ${it.first.format(short)})" })} ${if (d.size == 1) "goes" else "go"} out of this one's money, but only ${lb(part)} of it is counted here. Keep back ${lb(total - ceil(part - 1e-9))} more unless you've already put it by.") }
        if (p.now && free != null) {
            val left = java.time.temporal.ChronoUnit.DAYS.between(today, p.until).coerceAtLeast(1)
            val gone = java.time.temporal.ChronoUnit.DAYS.between(p.payday, today)
            val d = "$left day${if (left == 1L) "" else "s"}"
            if (p.left!! < 0 && free > 0) out += Tip("You're ${lb(-p.left!!)} over with $d to go. I'd take it off the next payday's going out money.")
            p.shares.filter { it.amount > 0 && it.spent > 0 }.forEach { x ->
                if (x.spent >= x.amount) out += Tip("${x.name}: ${lb(x.spent)} spent of ${lb(x.amount)}, with $d to payday.")
                else if (x.spent / x.amount > gone.toDouble() / p.days + .2) out += Tip("${x.name} is going quickly: ${lb(x.amount - x.spent)} left for $d, about ${Savings.pounds(floor((x.amount - x.spent) / left))} a day.")
            }
        }
        if (i == 0) p.shares.forEach { x -> x.usual?.takeIf { it > x.amount * 1.25 && it - x.amount >= 10 }?.let { out += Tip("You usually spend about ${lb(it)} a payday on ${x.name.lowercase()}, so ${lb(x.amount)} may be hard to stick to.") } }
        // Room to spare, every payday and not just this one.
        val spare = if (i == 0 && off.isEmpty() && all.all { (it.free ?: 0.0) > 0 }) all.minOf { q -> q.shares.firstOrNull { it.name == "Keep back" && !it.mine }?.amount ?: 0.0 } else 0.0
        if (b.bills.isNotEmpty() && spare >= 40) {
            val extra = floor(spare / 2 / 5) * 5
            if (big == null) out += Tip("You could save ${lb(extra)} a payday without feeling it: that's about ${lb(extra * s.periods)} in a year. Tell me a goal and a date.")
            else if (Savings.behind(big.first, today, s) < 1) Savings.dateFor(big.first, big.second + extra, today, s)?.takeIf { d -> Savings.paydays(today, big.first.by, s).filter { it !in big.first.answers }.lastOrNull()?.isAfter(d) == true }?.let { d ->
                out += Tip("Putting ${lb(extra)} more a payday into ${if (big.first.name.isBlank()) "your savings" else big.first.title} would finish it by ${d.format(f)}, and still leave ${lb(spare - extra)} kept back.", "Finish by ${d.format(short)}", "Finish my ${big.first.name.ifBlank { "savings" }} by ${d.format(say)}")
            }
        }
        return out.take(5)
    }

    /** What's left to spend with [g] at its usual share, on the tighter of the next two paydays: what catching up has to come out of. Null without a pay or any bills to go on. Pure. */
    fun room(all: List<Plan>, g: Savings.Goal, today: LocalDate, s: Pay.Setup): Double? =
        all.filter { !it.payday.isBefore(today) }.take(2).takeIf { l -> l.isNotEmpty() && l.all { it.pay != null } && l.any { it.bills > 0 } }?.let { l -> l.minOf { it.free!! } + (Savings.next(g, today, s)?.put ?: 0.0) - Savings.usual(g, s) }
}
