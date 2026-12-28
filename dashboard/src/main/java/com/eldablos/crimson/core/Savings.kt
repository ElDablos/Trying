package com.eldablos.crimson.core

import android.content.Context
import java.time.LocalDate
import java.time.LocalDateTime
import kotlin.math.ceil

/**
 * One savings goal ("£500 by 12 March"), shared out over the paydays left. It only keeps count: nothing here
 * can move money. A payday you skip, or never answer, is spread over the ones after it.
 */
object Savings {
    /** [answers]: what was put aside each payday (0 for skipped). [extra]: anything saved in between. */
    class Goal(val amount: Double, val by: LocalDate, val name: String = "", val answers: Map<LocalDate, Double> = emptyMap(), val extra: Double = 0.0) {
        val saved: Double get() = answers.values.sum() + extra
        val left: Double get() = (amount - saved).coerceAtLeast(0.0)
        val done: Boolean get() = left < .005
        fun answered(payday: LocalDate, put: Double) = Goal(amount, by, name, answers + (payday to put), extra)
        fun plus(more: Double) = Goal(amount, by, name, answers, extra + more)
    }

    /** What to put aside on [payday], with [paydays] to go counting that one. */
    class Next(val payday: LocalDate, val put: Double, val paydays: Int)

    private fun prefs(context: Context) = context.getSharedPreferences("savings", Context.MODE_PRIVATE)

    fun goal(context: Context): Goal? = parse(prefs(context).getString("goal", null))

    fun save(context: Context, goal: Goal?) {
        prefs(context).edit().apply { if (goal == null) remove("goal").remove("asked") else putString("goal", format(goal)) }.apply()
        com.eldablos.crimson.money.MoneyWidget.refresh(context)
    }

    fun format(g: Goal): String = listOf(g.amount, g.by, g.extra, g.answers.toSortedMap().entries.joinToString(",") { "${it.key}=${it.value}" }, g.name.replace('|', '/')).joinToString("|")

    fun parse(raw: String?): Goal? = raw?.split('|', limit = 5)?.let { p ->
        runCatching {
            Goal(p[0].toDouble(), LocalDate.parse(p[1]), p[4], p[3].split(',').filter { it.isNotEmpty() }.associate { LocalDate.parse(it.substringBefore('=')) to it.substringAfter('=').toDouble() }, p[2].toDouble())
        }.getOrNull()
    }

    /** The paydays from [from] to [to], both included. Pure. */
    fun paydays(from: LocalDate, to: LocalDate, s: Pay.Setup): List<LocalDate> =
        generateSequence(Pay.nextPaid(from, s)) { Pay.periodOf(it.second.plusDays(1), s) }.map { Pay.payday(it.second) }.takeWhile { !it.isAfter(to) }.take(260).toList()

    /** The next payday still to be answered and its share, in whole pounds rounded up; null once it's saved or out of time. Pure. */
    fun next(g: Goal, today: LocalDate, s: Pay.Setup): Next? {
        if (g.done) return null
        val left = paydays(today, g.by, s).filter { it !in g.answers }
        if (left.isEmpty()) return null
        return Next(left.first(), minOf(ceil(g.left / left.size - 1e-9), g.left), left.size)
    }

    /** Payday, from nine in the morning: what to ask about, once. */
    fun due(context: Context, now: LocalDateTime = LocalDateTime.now()): Next? {
        val g = goal(context) ?: return null
        val n = next(g, now.toLocalDate(), Pay.setup(context)) ?: return null
        if (n.payday != now.toLocalDate() || now.hour < 9 || prefs(context).getString("asked", null) == n.payday.toString()) return null
        prefs(context).edit().putString("asked", n.payday.toString()).apply()
        return n
    }

    fun pounds(v: Double): String = if (v % 1.0 == 0.0) "£%,.0f".format(java.util.Locale.UK, v) else "£%,.2f".format(java.util.Locale.UK, v)
}
