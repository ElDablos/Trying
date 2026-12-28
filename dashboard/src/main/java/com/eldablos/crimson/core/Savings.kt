package com.eldablos.crimson.core

import android.content.Context
import java.time.LocalDate
import java.time.LocalDateTime
import kotlin.math.ceil

/**
 * Savings goals ("£500 by 12 March"), each shared out over the paydays left. It only keeps count: nothing here
 * can move money. A payday you skip, or never answer, is spread over the ones after it.
 */
object Savings {
    /**
     * [answers]: what went in on each day, paydays (0 for missed) and any day in between. [extra]: what's in it that
     * has no day. [since]: when you set it, so paydays before that aren't counted as missed. [from] and [had]: when its
     * amount or date was last settled and what was in it then, which is what "on track" is measured from. [catchBy]: the
     * payday you chose to be back on track by.
     */
    class Goal(val amount: Double, val by: LocalDate, val name: String = "", val answers: Map<LocalDate, Double> = emptyMap(), val extra: Double = 0.0, val since: LocalDate = FIRST,
               val from: LocalDate = since, val had: Double = 0.0, val catchBy: LocalDate? = null, val boosts: Map<LocalDate, Double> = emptyMap()) {
        val saved: Double get() = answers.values.sum() + extra
        val left: Double get() = (amount - saved).coerceAtLeast(0.0)
        val done: Boolean get() = left < .005
        private fun with(answers: Map<LocalDate, Double> = this.answers, extra: Double = this.extra) = Goal(amount, by, name, answers, extra, since, from, had, catchBy, boosts)
        /** The same money, aiming for something new: on track starts again from [today]. */
        fun aiming(amount: Double, by: LocalDate, name: String, today: LocalDate) = if (amount == this.amount && by == this.by) Goal(amount, by, name, answers, extra, since, from, had, catchBy, boosts)
            else Goal(amount, by, name, answers, extra, since, if (today in answers) today.plusDays(1) else today, saved, null, boosts)
        /** Back on track by [day]; null spreads it over every payday left. */
        fun catching(day: LocalDate?) = Goal(amount, by, name, answers, extra, since, from, had, day, boosts)
        /** [more] on top of the share on [payday]; 0 takes that back. */
        fun boosted(payday: LocalDate, more: Double) = Goal(amount, by, name, answers, extra, since, from, had, catchBy, if (more > 0) boosts + (payday to more) else boosts - payday)
        /** What went in on [day], in place of whatever's down for it. */
        fun answered(day: LocalDate, put: Double) = with(answers + (day to put))
        /** Nothing down for [day] at all. */
        fun without(day: LocalDate) = with(answers - day)
        /** More in on [day], on top of what's there. Out, too, but never below nothing; and taking some out isn't an answer for a payday. */
        fun put(money: Double, day: LocalDate): Goal {
            val m = maxOf(money, -saved)
            return if (m < 0 && day !in answers) with(extra = extra + m) else with(answers + (day to (answers[day] ?: 0.0) + m))
        }
        /** Exactly [total] in it, however it got there. */
        fun holding(total: Double) = with(extra = total - answers.values.sum())
        /** A payday that's moved takes its answer along. */
        fun rekeyed(from: LocalDate, to: LocalDate): Goal = (answers[from]?.let { with(answers - from + (to to (answers[to] ?: 0.0) + it)) } ?: this).let { g -> boosts[from]?.let { g.boosted(from, 0.0).boosted(to, it) } ?: g }
        val percent: Int get() = (saved / amount * 100).toInt().coerceIn(0, 100)
        val title: String get() = name.replaceFirstChar { it.uppercase() }.ifBlank { "Savings" }
    }

    /** The day goals first came (2.8): one from then has no date of its own. */
    private val FIRST = LocalDate.of(2026, 12, 28)

    /** What to put aside on [payday], with [paydays] to go counting that one. */
    class Next(val payday: LocalDate, val put: Double, val paydays: Int)

    private fun prefs(context: Context) = context.getSharedPreferences("savings", Context.MODE_PRIVATE)

    /** Every goal, in the order you set them. (2.8 kept just one, under "goal".) */
    fun all(context: Context): List<Goal> = prefs(context).let { p -> (p.getString("goals", null) ?: p.getString("goal", null)).orEmpty().split('\n').mapNotNull { parse(it) } }

    fun save(context: Context, goals: List<Goal>) {
        prefs(context).edit().remove("goal").putString("goals", goals.joinToString("\n") { format(it) }).apply()
        com.eldablos.crimson.money.MoneyWidget.refresh(context)
    }

    /** The goal called [name] ("" is the one with no name), or -1. Pure. */
    fun find(goals: List<Goal>, name: String): Int = goals.indexOfFirst { it.name.trim().equals(name.trim(), true) }

    /** The next payday with anything to put aside, and each goal's share of it. */
    class Due(val payday: LocalDate, val parts: List<Pair<Goal, Next>>) { val put: Double get() = parts.sumOf { it.second.put } }

    /** What's due next over all [goals]; null when there's nothing left to put aside. Pure. */
    fun due(goals: List<Goal>, today: LocalDate, s: Pay.Setup): Due? {
        val each = goals.mapNotNull { g -> next(g, today, s)?.let { g to it } }
        val first = each.minOfOrNull { it.second.payday } ?: return null
        return Due(first, each.filter { it.second.payday == first })
    }

    fun format(g: Goal): String = listOf(g.amount, g.by, g.extra, g.answers.toSortedMap().entries.joinToString(",") { "${it.key}=${it.value}" }, g.name.replace('|', '/').replace('\n', ' '), g.since, g.from, g.had, g.catchBy ?: "", g.boosts.entries.joinToString(",") { "${it.key}=${it.value}" }).joinToString("|")

    fun parse(raw: String?): Goal? = raw?.split('|', limit = 10)?.let { p ->
        runCatching {
            Goal(p[0].toDouble(), LocalDate.parse(p[1]), p[4], p[3].split(',').filter { it.isNotEmpty() }.associate { LocalDate.parse(it.substringBefore('=')) to it.substringAfter('=').toDouble() }, p[2].toDouble(), p.getOrNull(5)?.let { LocalDate.parse(it) } ?: FIRST).let { g ->
                if (p.size < 9) g else Goal(g.amount, g.by, g.name, g.answers, g.extra, g.since, LocalDate.parse(p[6]), p[7].toDouble(), p[8].takeIf { it.isNotEmpty() }?.let { LocalDate.parse(it) },
                    p.getOrNull(9).orEmpty().split(',').filter { it.isNotEmpty() }.associate { LocalDate.parse(it.substringBefore('=')) to it.substringAfter('=').toDouble() })
            }
        }.getOrNull()
    }

    /** The paydays from [from] to [to], both included. Pure. */
    fun paydays(from: LocalDate, to: LocalDate, s: Pay.Setup): List<LocalDate> =
        generateSequence(Pay.nextPaid(from, s)) { Pay.periodOf(it.second.plusDays(1), s) }.map { Pay.payday(it.second, s) }.takeWhile { !it.isAfter(to) }.take(260).toList()

    /** The next payday still to be answered and its share, in whole pounds rounded up; null once it's saved or out of time. Pure. */
    fun next(g: Goal, today: LocalDate, s: Pay.Setup): Next? {
        if (g.done) return null
        val left = paydays(today, g.by, s).filter { it !in g.answers }
        if (left.isEmpty()) return null
        val even = ceil(g.left / left.size - 1e-9)
        // Catching up sooner: the usual share, and what's behind split over the paydays up to the one you chose.
        val quick = g.catchBy?.let { c -> left.count { !it.isAfter(c) } }?.takeIf { it > 0 }?.let { n -> behind(g, today, s).takeIf { it >= 1 }?.let { usual(g, s) + ceil(it / n - 1e-9) } } ?: 0.0
        return Next(left.first(), minOf(maxOf(even, quick) + (g.boosts[left.first()] ?: 0.0), g.left), left.size)
    }

    /** The paydays gone by since [g] was set, up to [today]. Pure. */
    fun gone(g: Goal, today: LocalDate, s: Pay.Setup): List<LocalDate> = if (g.since.isAfter(today)) emptyList() else paydays(g.since, today, s)

    /** The ones before [today] with nothing down for them: already spread over the rest. Pure. */
    fun missed(g: Goal, today: LocalDate, s: Pay.Setup): List<LocalDate> = gone(g, today, s).filter { it != today && (g.answers[it] ?: 0.0) == 0.0 }

    /** The share it takes when nothing's missed. Pure. */
    fun usual(g: Goal, s: Pay.Setup): Double = ceil((g.amount - g.had).coerceAtLeast(0.0) / paydays(g.from, g.by, s).size.coerceAtLeast(1) - 1e-9)

    /** How far short of the plan it is, after the paydays that have been (or been answered). Pure. */
    fun behind(g: Goal, today: LocalDate, s: Pay.Setup): Double {
        val been = paydays(g.from, g.by, s).count { it.isBefore(today) || it in g.answers }
        val should = minOf(usual(g, s) * been, g.amount - g.had)
        return minOf(should - (g.saved - g.had), g.left).coerceAtLeast(0.0)
    }

    /** One way back: [extra] on top of the usual share for [paydays] paydays, the last on [until]. */
    class Way(val paydays: Int, val extra: Double, val until: LocalDate)
    /** [ways]: the quick ones, soonest first; [best] the one that fits. Or [even] every payday to the end, or [weekly] on the side. */
    class CatchUp(val usual: Double, val behind: Double, val ways: List<Way>, val best: Way?, val even: Double, val weekly: Double)

    /** The ways back on track; null when it's on track. [room]: what there is to spend a payday, if the money plan knows. Pure. */
    fun catchUp(g: Goal, today: LocalDate, s: Pay.Setup, room: Double? = null): CatchUp? {
        val behind = behind(g, today, s)
        val left = paydays(today, g.by, s).filter { it !in g.answers }
        if (behind < 1 || g.done || left.isEmpty()) return null
        val usual = usual(g, s)
        val ways = (1..3).filter { it < left.size }.map { Way(it, ceil(behind / it - 1e-9), left[it - 1]) }
        // Quick, but not so much it hurts: a quarter of what there is to spend, or half the usual share again.
        val most = room?.let { it / 4 } ?: (usual / 2 + 1)
        val weeks = (java.time.temporal.ChronoUnit.DAYS.between(today, g.by) / 7).coerceAtLeast(1)
        return CatchUp(usual, behind, ways, ways.firstOrNull { it.extra <= most }, minOf(ceil(g.left / left.size - 1e-9), g.left), ceil(behind / weeks))
    }

    /** What [payday]'s share was, before anything that's happened from that day on. Pure. */
    fun shareOn(g: Goal, payday: LocalDate, s: Pay.Setup): Double =
        next(Goal(g.amount, g.by, g.name, g.answers.filterKeys { it.isBefore(payday) }, g.extra, g.since, g.from, g.had, g.catchBy, g.boosts), payday, s)?.put ?: 0.0

    /** The first finishing date that keeps the share at [each] or less; null if that's years away. Pure. */
    fun dateFor(g: Goal, each: Double, today: LocalDate, s: Pay.Setup): LocalDate? {
        if (each < 1 || g.done) return null
        val n = ceil(g.left / each - 1e-9).toInt()
        return paydays(today, today.plusYears(5), s).filter { it !in g.answers }.getOrNull(n - 1)
    }

    /** Payday, from nine in the morning: what to ask about, once. */
    fun ask(context: Context, now: LocalDateTime = LocalDateTime.now()): Due? {
        val n = due(all(context), now.toLocalDate(), Pay.setup(context)) ?: return null
        if (n.payday != now.toLocalDate() || now.hour < 9 || prefs(context).getString("asked", null) == n.payday.toString()) return null
        prefs(context).edit().putString("asked", n.payday.toString()).apply()
        return n
    }

    fun pounds(v: Double): String = if (v % 1.0 == 0.0) "£%,.0f".format(java.util.Locale.UK, v) else "£%,.2f".format(java.util.Locale.UK, v)
}
