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
    /** [answers]: what was put aside each payday (0 for skipped). [extra]: anything saved in between. */
    class Goal(val amount: Double, val by: LocalDate, val name: String = "", val answers: Map<LocalDate, Double> = emptyMap(), val extra: Double = 0.0) {
        val saved: Double get() = answers.values.sum() + extra
        val left: Double get() = (amount - saved).coerceAtLeast(0.0)
        val done: Boolean get() = left < .005
        fun answered(payday: LocalDate, put: Double) = Goal(amount, by, name, answers + (payday to put), extra)
        /** More in (or out, but never below nothing). */
        fun plus(more: Double) = Goal(amount, by, name, answers, maxOf(extra + more, -answers.values.sum()))
        val percent: Int get() = (saved / amount * 100).toInt().coerceIn(0, 100)
        val title: String get() = name.replaceFirstChar { it.uppercase() }.ifBlank { "Savings" }
    }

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

    fun format(g: Goal): String = listOf(g.amount, g.by, g.extra, g.answers.toSortedMap().entries.joinToString(",") { "${it.key}=${it.value}" }, g.name.replace('|', '/').replace('\n', ' ')).joinToString("|")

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
    fun ask(context: Context, now: LocalDateTime = LocalDateTime.now()): Due? {
        val n = due(all(context), now.toLocalDate(), Pay.setup(context)) ?: return null
        if (n.payday != now.toLocalDate() || now.hour < 9 || prefs(context).getString("asked", null) == n.payday.toString()) return null
        prefs(context).edit().putString("asked", n.payday.toString()).apply()
        return n
    }

    fun pounds(v: Double): String = if (v % 1.0 == 0.0) "£%,.0f".format(java.util.Locale.UK, v) else "£%,.2f".format(java.util.Locale.UK, v)
}
