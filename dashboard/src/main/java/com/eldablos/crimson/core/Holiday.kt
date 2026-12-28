package com.eldablos.crimson.core

import android.content.Context
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

/**
 * Time off: stretches of days, first to last. On them work goes quiet: no work alarms, no work nudges, and
 * nothing counts down to a shift. The rota itself isn't touched, and your own alarms still ring. It all comes
 * back by itself on the first day back.
 */
object Holiday {
    class Span(val from: LocalDate, val to: LocalDate) {
        val back: LocalDate get() = to.plusDays(1)
        val days: Long get() = java.time.temporal.ChronoUnit.DAYS.between(from, to) + 1
        operator fun contains(d: LocalDate) = !d.isBefore(from) && !d.isAfter(to)
        fun meets(a: LocalDate, b: LocalDate) = !from.isAfter(b) && !to.isBefore(a)
    }

    private val DAY = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)

    private fun prefs(context: Context) = context.getSharedPreferences("holiday", Context.MODE_PRIVATE)

    fun all(context: Context): List<Span> = parse(prefs(context).getString("spans", null))

    /** Keeps [list] (a year back is plenty) and brings the alarms, nudges and widgets into line. */
    fun save(context: Context, list: List<Span>) {
        prefs(context).edit().putString("spans", format(list.filter { it.to.isAfter(LocalDate.now().minusDays(366)) })).apply()
        Work.changed(context)
    }

    fun parse(raw: String?): List<Span> = raw.orEmpty().split(';').mapNotNull { p ->
        runCatching { Span(LocalDate.parse(p.substringBefore('=')), LocalDate.parse(p.substringAfter('='))) }.getOrNull()?.takeIf { !it.to.isBefore(it.from) }
    }.sortedBy { it.from }

    fun format(list: List<Span>): String = list.sortedBy { it.from }.joinToString(";") { "${it.from}=${it.to}" }

    /** [list] with [span] in it, in place of any it overlaps: telling Jarvis new dates corrects the old ones. Pure. */
    fun with(list: List<Span>, span: Span): List<Span> = (list.filter { !it.meets(span.from, span.to) } + span).sortedBy { it.from }

    /** [list] without the days [from] to [to]: a stretch that sticks out either side keeps the rest. Pure. */
    fun without(list: List<Span>, from: LocalDate, to: LocalDate): List<Span> = list.flatMap { s ->
        if (!s.meets(from, to)) listOf(s)
        else listOfNotNull(Span(s.from, from.minusDays(1)).takeIf { s.from.isBefore(from) }, Span(to.plusDays(1), s.to).takeIf { s.to.isAfter(to) })
    }

    /** How many days off [list] has between [from] and [to], both included. Pure. */
    fun days(list: List<Span>, from: LocalDate, to: LocalDate): Int =
        generateSequence(from) { it.plusDays(1) }.takeWhile { !it.isAfter(to) }.count { d -> list.any { d in it } }

    /** The time off [date] falls in, or null. */
    fun on(context: Context, date: LocalDate = LocalDate.now()): Span? = all(context).firstOrNull { date in it }

    /** The next time off after [date]. */
    fun next(context: Context, date: LocalDate = LocalDate.now()): Span? = all(context).firstOrNull { it.from.isAfter(date) }

    /** The rota without the days you're away: what alarms, nudges and countdowns go by. */
    fun working(context: Context): Map<LocalDate, Shifts.Shift> {
        val off = all(context)
        return if (off.isEmpty()) Shifts.all(context) else Shifts.all(context).filterKeys { d -> off.none { d in it } }
    }

    fun day(d: LocalDate): String = d.format(DAY)
}
