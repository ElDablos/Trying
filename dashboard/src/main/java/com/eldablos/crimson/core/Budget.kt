package com.eldablos.crimson.core

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.ceil
import kotlin.math.floor

/**
 * The money plan: what each payday brings in, less a fair share of the bills and the savings goals, and how the
 * rest could be split. Everything's per payday, so a monthly bill is spread evenly and rent week is no surprise.
 */
object Budget {
    enum class Every(val label: String, val times: Int) { WEEK("a week", 52), FORTNIGHT("a fortnight", 26), MONTH("a month", 12), YEAR("a year", 1) }

    fun every(s: String?): Every = when (s?.lowercase()?.take(4)) { "week" -> Every.WEEK; "fort", "payd" -> Every.FORTNIGHT; "year", "annu" -> Every.YEAR; else -> Every.MONTH }

    /** [day]: the day of the month it goes out, if you've said. */
    class Bill(val name: String, val amount: Double, val every: Every, val day: Int? = null) {
        fun each(periods: Int) = amount * every.times / periods
    }
    /** What you've decided to spend on something, per payday. */
    class Pot(val name: String, val amount: Double)
    class Book(val bills: List<Bill> = emptyList(), val pots: List<Pot> = emptyList(), val pay: Double? = null) {
        val empty: Boolean get() = bills.isEmpty() && pots.isEmpty() && pay == null
        fun bill(b: Bill) = Book(bills.filterNot { it.name.equals(b.name, true) } + b, pots, pay)
        fun pot(p: Pot) = Book(bills, pots.filterNot { it.name.equals(p.name, true) } + p, pay)
        fun without(name: String) = Book(bills.filterNot { it.name.equals(name, true) }, pots.filterNot { it.name.equals(name, true) }, pay)
        fun paid(v: Double?) = Book(bills, pots, v)
    }

    /** One line of what's left: [mine] when you set it, otherwise it's a suggestion. [spent] since the last payday; [usual] a payday, lately. */
    class Share(val name: String, val amount: Double, val mine: Boolean, val spent: Double = 0.0, val usual: Double? = null)
    /** Something worth knowing, and what to say to Jarvis to do it. */
    class Tip(val text: String, val label: String? = null, val say: String? = null)

    class Plan(val pay: Double?, val from: String, val bills: Double, val savings: Double, val shares: List<Share>, val periods: Int) {
        /** What's left for everything else. Null until there's a pay to go on. */
        val free: Double? get() = pay?.let { it - bills - savings }
        val weekly: Double? get() = free?.let { it * periods / 52 }
        var tips: List<Tip> = emptyList()
    }

    private fun prefs(context: Context) = context.getSharedPreferences("budget", Context.MODE_PRIVATE)

    fun book(context: Context): Book = parse(prefs(context).getString("book", null))
    fun save(context: Context, b: Book) = prefs(context).edit().putString("book", format(b)).apply()

    fun format(b: Book): String = JSONObject().put("pay", b.pay ?: JSONObject.NULL)
        .put("bills", JSONArray(b.bills.map { JSONObject().put("n", it.name).put("a", it.amount).put("e", it.every.name).put("d", it.day ?: 0) }))
        .put("pots", JSONArray(b.pots.map { JSONObject().put("n", it.name).put("a", it.amount) })).toString()

    fun parse(raw: String?): Book = runCatching {
        val o = JSONObject(raw!!)
        fun each(k: String) = o.getJSONArray(k).let { a -> (0 until a.length()).map { a.getJSONObject(it) } }
        Book(each("bills").map { Bill(it.getString("n"), it.getDouble("a"), Every.valueOf(it.getString("e")), it.optInt("d").takeIf { d -> d in 1..31 }) },
            each("pots").map { Pot(it.getString("n"), it.getDouble("a")) }, if (o.isNull("pay")) null else o.getDouble("pay"))
    }.getOrDefault(Book())

    /** The kind of spending (as [Spending] sorts it) that comes out of the pot called [name]. */
    fun kindOf(name: String): String? = when {
        Regex("going out|entertain|fun|social|nights? out", RegexOption.IGNORE_CASE).containsMatchIn(name) -> "Going out"
        else -> Spending.categoryOf(name).takeIf { it != "Other" }
    }

    /** How what's left is split until you say otherwise: a starting point, not a rule. */
    private val SPLIT = listOf("Food" to 45, "Going out" to 25, "Everything else" to 15, "Keep back" to 15)

    /** Your own amounts first; what's left over is shared out between the usual things you haven't set. Whole fivers, the odd pounds kept back. Pure. */
    fun shares(free: Double, pots: List<Pot>, spent: (String) -> Double = { 0.0 }, usual: (String) -> Double? = { null }): List<Share> {
        val mine = pots.map { Share(it.name, it.amount, true, spent(it.name), usual(it.name)) }
        val rest = free - pots.sumOf { it.amount }
        if (rest <= 0) return mine
        val open = SPLIT.filter { (n, _) -> pots.none { p -> p.name.equals(n, true) || kindOf(n) != null && kindOf(n) == kindOf(p.name) } }
        if (open.isEmpty()) return mine
        val total = open.sumOf { it.second }
        val rounded = open.map { (n, w) -> n to floor(rest * w / total / 5) * 5 }
        val odd = rest - rounded.sumOf { it.second }
        return (mine + rounded.mapIndexed { i, (n, v) -> Share(n, if (i == rounded.lastIndex) floor(v + odd) else v, false, spent(n), usual(n)) }).filter { it.mine || it.amount > 0 }
    }

    /** The dated monthly bills that go out from [from] up to (not on) [until], in order. Pure. */
    fun due(bills: List<Bill>, from: LocalDate, until: LocalDate): List<Pair<LocalDate, Bill>> = generateSequence(from) { it.plusDays(1) }.takeWhile { it.isBefore(until) }
        .flatMap { d -> bills.filter { it.every == Every.MONTH && it.day != null && minOf(it.day, d.lengthOfMonth()) == d.dayOfMonth }.map { d to it } }.toList()

    /** The whole plan from what's saved on the phone. */
    fun plan(context: Context, today: LocalDate = LocalDate.now()): Plan {
        val s = Pay.setup(context)
        val b = book(context)
        // Your own figure, else what the last payslips came to, else the next one's estimate.
        val slips = Payslips.all(context).filter { it.takeHome > 0 }.takeLast(3)
        val (a, z) = Pay.nextPaid(today, s)
        val (pay, from) = when {
            b.pay != null -> b.pay to "what you told me"
            slips.isNotEmpty() -> floor(slips.sumOf { it.takeHome } / slips.size) to if (slips.size == 1) "your last payslip" else "your last ${slips.size} payslips"
            else -> runCatching { Pay.period(context, a, z, s).net }.getOrDefault(0.0).takeIf { it > 0 }?.let { floor(it) } to "your next payslip's estimate"
        }
        val goals = Savings.all(context)
        val last = Pay.payday(Pay.periodOf(a.minusDays(1), s).second, s)
        val items = Spending.all(context)
        val recent = items.filter { !it.date.isBefore(today.minusDays(56)) && it.date.isBefore(today) }
        // Four weeks of it before calling anything usual.
        val days = recent.minOfOrNull { it.date }?.let { java.time.temporal.ChronoUnit.DAYS.between(it, today) }?.takeIf { it >= 28 }
        fun of(list: List<Spending.Item>, name: String) = kindOf(name)?.let { k -> list.filter { it.category == k }.sumOf { it.amount } }
        val plan = build(b, pay, from, goals, today, s, { n -> of(items.filter { !it.date.isBefore(last) }, n) ?: 0.0 }, { n -> days?.let { d -> of(recent, n)?.let { it / d * 364 / s.periods } }?.takeIf { it > 0 } })
        return plan
    }

    /** Pure. */
    fun build(b: Book, pay: Double?, from: String, goals: List<Savings.Goal>, today: LocalDate, s: Pay.Setup, spent: (String) -> Double = { 0.0 }, usual: (String) -> Double? = { null }): Plan {
        val savings = goals.sumOf { Savings.next(it, today, s)?.put ?: 0.0 }
        val bills = ceil(b.bills.sumOf { it.each(s.periods) })
        val shares = if (pay == null) b.pots.map { Share(it.name, it.amount, true, spent(it.name), usual(it.name)) } else shares(pay - bills - savings, b.pots, spent, usual)
        return Plan(pay, from, bills, savings, shares, s.periods).also { it.tips = tips(it, b, goals, today, s) }
    }

    /** What's worth saying about [p], most pressing first, a handful at most. Pure. */
    fun tips(p: Plan, b: Book, goals: List<Savings.Goal>, today: LocalDate, s: Pay.Setup): List<Tip> {
        val f = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)
        val say = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.UK)
        fun lb(v: Double) = Savings.pounds(ceil(v - 1e-9))
        val out = ArrayList<Tip>()
        val (_, end) = Pay.nextPaid(today, s)
        val payday = Pay.payday(end, s)
        val after = Pay.payday(Pay.periodOf(end.plusDays(1), s).second, s)
        if (p.pay == null) out += Tip("Tell me roughly what you take home each payday and I'll work out the rest: \"I get about £900 a payday\".")
        if (b.bills.isEmpty()) out += Tip("Add your bills (rent, phone, travel, subscriptions) so I only plan with money that's really yours to spend.")

        // The goal with the biggest share: giving it longer is what frees most up.
        val big = goals.mapNotNull { g -> Savings.next(g, today, s)?.let { g to it.put } }.maxByOrNull { it.second }
        fun ease(by: Double): Tip? = big?.let { (g, put) ->
            val to = put - by
            Savings.dateFor(g, to, today, s)?.takeIf { it.isAfter(g.by) }?.let { d ->
                Tip("Finishing ${if (g.name.isBlank()) "your savings goal" else "\"${g.name}\""} by ${d.format(f)} instead of ${g.by.format(f)} brings it down to ${lb(to)} a payday.", "Finish by ${d.format(DateTimeFormatter.ofPattern("d MMM", Locale.UK))}", "Finish my ${g.name.ifBlank { "savings" }} by ${d.format(say)}")
            }
        }
        val free = p.free
        if (free != null) {
            val set = b.pots.sumOf { it.amount }
            if (free < 0) {
                out += Tip("Bills and savings come to ${lb(-free)} more than your pay each payday.")
                ease(ceil(-free / 5) * 5)?.let { out += it }
            } else if (set > free) out += Tip("You've planned ${lb(set - free)} more spending than there is each payday. Something needs trimming.")
            else p.shares.firstOrNull { kindOf(it.name) == "Food & drink" && !it.mine }?.takeIf { it.amount * s.periods / 52 < 35 }?.let { food ->
                out += Tip("That only leaves about ${lb(food.amount * s.periods / 52)} a week for food, which is tight.")
                ease(20.0)?.let { out += it }
            }
        }
        // Missed some savings: the way back that fits.
        goals.forEach { g -> Savings.catchUp(g, today, s, room(p, g, today, s))?.takeIf { g.catchBy == null || g.catchBy.isBefore(today) }?.let { c ->
            c.best?.let { w -> out += Tip("${if (g.name.isBlank()) "Savings are" else "${g.title} is"} ${lb(c.behind)} behind. ${lb(w.extra)} extra ${if (w.paydays == 1) "next payday" else "for ${w.paydays} paydays"} gets you back to ${lb(c.usual)}.", if (w.paydays == 1) "Catch up next payday" else "Catch up over ${w.paydays} paydays", "Catch up ${if (g.name.isBlank()) "" else "on ${g.name} "}over ${w.paydays} payday${if (w.paydays == 1) "" else "s"}") }
        } }
        // Money that's about to be needed.
        due(b.bills, today, payday).takeIf { it.isNotEmpty() }?.let { d -> out += Tip("Going out before payday: ${d.take(3).joinToString(", ") { (on, x) -> "${x.name} ${Savings.pounds(x.amount)} on ${on.format(f)}" }}.") }
        due(b.bills, payday, after).let { d -> val total = d.sumOf { it.second.amount }
            if (total > p.bills) out += Tip("${d.joinToString(" and ") { it.second.name }.replaceFirstChar { it.uppercase() }} (${Savings.pounds(total)}) ${if (d.size == 1) "goes" else "go"} out between ${payday.format(f)} and the payday after. Keep back all of it this time, not just the usual ${lb(p.bills)}, unless some's already put by.") }
        // Going faster than the days are.
        val last = Pay.payday(Pay.periodOf(Pay.nextPaid(today, s).first.minusDays(1), s).second, s)
        val length = java.time.temporal.ChronoUnit.DAYS.between(last, payday).coerceAtLeast(1)
        val gone = java.time.temporal.ChronoUnit.DAYS.between(last, today)
        val left = (length - gone).coerceAtLeast(1)
        p.shares.filter { it.amount > 0 && it.spent > 0 }.forEach { x ->
            if (x.spent >= x.amount) out += Tip("${x.name}: ${lb(x.spent)} spent of ${lb(x.amount)}, with $left day${if (left == 1L) "" else "s"} to payday.")
            else if (x.spent / x.amount > gone.toDouble() / length + .2) out += Tip("${x.name} is going quickly: ${lb(x.amount - x.spent)} left for $left day${if (left == 1L) "" else "s"}, about ${Savings.pounds(floor((x.amount - x.spent) / left))} a day.")
        }
        p.shares.forEach { x -> x.usual?.takeIf { it > x.amount * 1.25 && it - x.amount >= 10 }?.let { out += Tip("You usually spend about ${lb(it)} a payday on ${x.name.lowercase()}, so ${lb(x.amount)} may be hard to stick to.") } }
        // Room to spare.
        val spare = p.shares.firstOrNull { it.name == "Keep back" && !it.mine }?.amount ?: 0.0
        if (b.bills.isNotEmpty() && free != null && spare >= 40) {
            val extra = floor(spare / 2 / 5) * 5
            if (big == null) out += Tip("You could save ${lb(extra)} a payday without feeling it: that's about ${lb(extra * s.periods)} in a year. Tell me a goal and a date.")
            else if (Savings.behind(big.first, today, s) < 1) Savings.dateFor(big.first, big.second + extra, today, s)?.takeIf { d -> Savings.paydays(today, big.first.by, s).filter { it !in big.first.answers }.lastOrNull()?.isAfter(d) == true }?.let { d ->
                out += Tip("Putting ${lb(extra)} more a payday into ${if (big.first.name.isBlank()) "your savings" else big.first.title} would finish it by ${d.format(f)}, and still leave ${lb(spare - extra)} kept back.", "Finish by ${d.format(DateTimeFormatter.ofPattern("d MMM", Locale.UK))}", "Finish my ${big.first.name.ifBlank { "savings" }} by ${d.format(say)}")
            }
        }
        return out.take(5)
    }

    /** What's left to spend each payday with [g] at its usual share: what catching up has to come out of. Null without a pay or any bills to go on. Pure. */
    fun room(p: Plan, g: Savings.Goal, today: LocalDate, s: Pay.Setup): Double? =
        if (p.pay == null || p.bills <= 0) null else p.free!! + (Savings.next(g, today, s)?.put ?: 0.0) - Savings.usual(g, s)
}
