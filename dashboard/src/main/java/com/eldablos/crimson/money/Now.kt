package com.eldablos.crimson.money

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import com.eldablos.crimson.Forecast
import com.eldablos.crimson.R
import com.eldablos.crimson.WidgetTheme
import com.eldablos.crimson.assistant.Agent
import com.eldablos.crimson.assistant.AssistantActivity
import com.eldablos.crimson.core.Holiday
import com.eldablos.crimson.core.HudKit
import com.eldablos.crimson.core.Memory
import com.eldablos.crimson.core.Pay
import com.eldablos.crimson.core.Shifts
import com.eldablos.crimson.core.Theme
import com.eldablos.crimson.core.Travel
import com.eldablos.crimson.core.Work
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

/**
 * The Money widget's "now" panel: whatever matters at this moment, (and a button when it needs one of its own). Before a shift,
 * a live countdown to when you leave; at work, time left and what you've earned; the evening before, tomorrow's
 * start and alarms; on holiday, when you're back; on payday, the pay; otherwise the next shift.
 */
object Now {
    enum class Kind { LEAVE, STARTS, WORKING, TOMORROW, HOLIDAY, PAYDAY, NEXT, FREE }

    /** What's going on: which [kind], the shift it's about, and what the countdown runs to. */
    class Moment(val kind: Kind, val date: LocalDate? = null, val shift: Shifts.Shift? = null, val until: LocalDateTime? = null, val since: LocalDateTime? = null)

    private val HM = DateTimeFormatter.ofPattern("HH:mm")

    /**
     * The moment at [now]. [clockedIn] wins over the rota (you're at work if you say you are); within four
     * hours of a shift it's about leaving, then starting; from 17:00 it's about tomorrow. [back] is
     * the first day back when you're on holiday today ([shifts] leaves days off out already). Pure, for tests.
     */
    fun moment(shifts: Map<LocalDate, Shifts.Shift>, worked: Set<LocalDate>, clockedIn: LocalDateTime?, commute: Int, payday: LocalDate, now: LocalDateTime, back: LocalDate? = null): Moment {
        fun end(d: LocalDate, s: Shifts.Shift) = if (s.overnight) d.plusDays(1).atTime(s.end) else d.atTime(s.end)
        if (clockedIn != null && ChronoUnit.HOURS.between(clockedIn, now) < 16) {
            val d = clockedIn.toLocalDate()
            val s = shifts[d]
            // Past the planned end there's nothing to count down to: just how long it's been.
            return Moment(Kind.WORKING, d, s, s?.let { end(d, it) }?.takeIf { it.isAfter(now) }, clockedIn)
        }
        shifts.entries.firstOrNull { (d, s) -> d !in worked && !d.atTime(s.start).isAfter(now) && end(d, s).isAfter(now) }?.let { (d, s) ->
            return Moment(Kind.WORKING, d, s, end(d, s), d.atTime(s.start))
        }
        val next = shifts.entries.filter { (d, s) -> d !in worked && d.atTime(s.start).isAfter(now) }.minByOrNull { (d, s) -> d.atTime(s.start) }
        if (next != null) {
            val (d, s) = next
            val start = d.atTime(s.start)
            if (ChronoUnit.MINUTES.between(now, start) <= 240) {
                val leave = start.minusMinutes(commute.toLong())
                return if (leave.isAfter(now)) Moment(Kind.LEAVE, d, s, leave) else Moment(Kind.STARTS, d, s, start)
            }
            if (d == now.toLocalDate().plusDays(1) && now.hour >= 17) return Moment(Kind.TOMORROW, d, s)
        }
        if (payday == now.toLocalDate()) return Moment(Kind.PAYDAY, payday)
        if (back != null) return Moment(Kind.HOLIDAY, back)
        return if (next != null) Moment(Kind.NEXT, next.key, next.value) else Moment(Kind.FREE)
    }

    private fun pounds(v: Double) = Pay.money(Math.round(v).toDouble())
    private fun millis(t: LocalDateTime) = t.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
    private fun day(d: LocalDate) = when (d) { LocalDate.now() -> "Today"; LocalDate.now().plusDays(1) -> "Tomorrow"; else -> d.format(DateTimeFormatter.ofPattern("EEEE", Locale.UK)) }

    /** Fills the panel in [v]. Its frame is part of the widget's picture. */
    internal fun fill(context: Context, v: RemoteViews, now: LocalDateTime = LocalDateTime.now()) {
        val setup = Pay.setup(context)
        val shifts = Holiday.working(context)
        val away = Holiday.on(context, now.toLocalDate())
        val (pa, pb) = Pay.nextPaid(now.toLocalDate(), setup)
        val payday = Pay.payday(pb)
        // A payday with nothing worked for it isn't one.
        val paid = runCatching { Pay.period(context, pa, pb, setup).let { it.actual || it.net > 0 } }.getOrDefault(false)
        val m = moment(shifts, Shifts.actual(context).keys, Shifts.clockedIn(context), Memory.commuteMinutes(context), if (paid) payday else LocalDate.MIN, now, away?.back)

        // Words: a small label, the big line, and what else to know. A countdown ticks by itself.
        var label = "NOW"
        var big = ""
        var count: Long? = null
        val sub = ArrayList<String>()
        var progress = -1
        var button = "ASK"
        var tap = "ask"
        val s = m.shift
        when (m.kind) {
            Kind.LEAVE -> {
                label = "LEAVE BY ${m.until!!.format(HM)}"; count = millis(m.until)
                sub += "Shift ${s!!.times()}"
                travel(context, m.date!!)?.let { sub += it }
                rain(context, m.date, s)?.let { sub += it }
            }
            Kind.STARTS -> {
                label = "SHIFT STARTS IN"; count = millis(m.until!!)
                sub += "Shift ${s!!.times()}"
                travel(context, m.date!!)?.let { sub += it }
            }
            Kind.WORKING -> {
                val clocked = Shifts.clockedIn(context) != null
                val mins = ChronoUnit.MINUTES.between(m.since, now).coerceAtLeast(0)
                if (m.until != null) { label = "AT WORK // TIME LEFT"; count = millis(m.until) } else { label = "AT WORK"; big = Work.hours(mins) }
                sub += "${pounds(mins / 60.0 * setup.hourly)} earned before tax"
                sub += if (clocked) "in since ${m.since!!.format(HM)}" else "not clocked in"
                if (m.until != null) progress = (mins * 100 / ChronoUnit.MINUTES.between(m.since, m.until).coerceAtLeast(1)).toInt().coerceIn(1, 100)
            }
            Kind.TOMORROW -> {
                label = "TOMORROW"; big = s!!.times()
                val alarms = com.eldablos.crimson.alarm.Alarms.forShift(context, m.date!!)
                sub += if (alarms.isEmpty()) "No alarms set" else "${alarms.size} alarm${if (alarms.size == 1) "" else "s"} from ${alarms.first().time.format(HM)}"
                sub += "leave by ${s.start.minusMinutes(Memory.commuteMinutes(context).toLong()).format(HM)}"
                rain(context, m.date, s)?.let { sub += it }
            }
            Kind.HOLIDAY -> {
                label = "ON HOLIDAY"; big = "Back ${m.date!!.format(DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK))}"
                sub += "Work alarms off"
                shifts.entries.filter { it.key.isAfter(now.toLocalDate()) }.minByOrNull { it.key }?.let { (d, sh) -> sub += "first shift " + if (d == m.date) sh.start.format(HM) else d.format(DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)) }
                button = "CHANGE"; tap = "holiday"
            }
            Kind.PAYDAY -> {
                val slip = Pay.period(context, pa, pb, setup)
                label = "PAYDAY"; big = pounds(slip.net)
                sub += if (slip.actual) "paid today" else "due today, estimated"
            }
            Kind.NEXT -> {
                label = "NEXT SHIFT"; big = "${day(m.date!!)} ${s!!.start.format(HM)}"
                sub += "till ${s.end.format(HM)}"
                val days = ChronoUnit.DAYS.between(now.toLocalDate(), payday)
                val net = runCatching { Pay.period(context, pa, pb, setup).net }.getOrDefault(0.0)
                val off = Holiday.next(context, now.toLocalDate())?.let { ChronoUnit.DAYS.between(now.toLocalDate(), it.from) }?.takeIf { it <= 14 }
                if (off != null) sub += if (off == 1L) "holiday tomorrow" else "holiday in $off days"
                else sub += (if (net > 0) "${pounds(net)} " else "payday ") + if (days == 1L) "tomorrow" else "in $days days"
            }
            Kind.FREE -> {
                label = "NOTHING ON"; big = "No shifts planned"
                sub += "Send ${Agent.assistantName(context)} your rota"
            }
        }
        v.setTextViewText(R.id.now_label, "◆ $label")
        v.setTextColor(R.id.now_label, Theme.readable(HudKit.HOT))
        v.setViewVisibility(R.id.now_big, if (count == null) View.VISIBLE else View.GONE)
        v.setViewVisibility(R.id.now_count, if (count != null) View.VISIBLE else View.GONE)
        v.setTextViewText(R.id.now_big, big)
        count?.let {
            // Moves on to the next thing the moment the countdown ends (without waking the phone for it).
            runCatching {
                context.getSystemService(android.app.AlarmManager::class.java)?.setExact(android.app.AlarmManager.RTC, it + 1000,
                    PendingIntent.getBroadcast(context, 7791, Intent(context, MoneyWidget::class.java).setAction(MoneyWidget.ACTION_TURN), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            }
            v.setChronometer(R.id.now_count, SystemClock.elapsedRealtime() + it - millis(now), null, true)
            v.setChronometerCountDown(R.id.now_count, true)
        }
        v.setTextViewText(R.id.now_sub, sub.joinToString("  ·  "))
        v.setViewVisibility(R.id.now_bar, if (progress >= 0) View.VISIBLE else View.GONE)
        if (progress >= 0) v.setProgressBar(R.id.now_bar, 100, progress, false)
        WidgetTheme.apply(context, v, bars = intArrayOf(R.id.now_bar))
        // Clocking in and out, the rota and the alarms have their own buttons just below: no second one here.
        val own = tap == "holiday"
        v.setViewVisibility(R.id.now_button_area, if (own) View.VISIBLE else View.GONE)
        if (own) v.setImageViewBitmap(R.id.now_button_bg, HudKit.slantButton(context, 96f, 40f, solid = false))
        v.setTextViewText(R.id.now_button, button)

        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        fun screen(what: String, i: Intent) = PendingIntent.getActivity(context, 0, i.setData(Uri.parse("crimson://now/$what")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags)
        val chat = Intent(context, AssistantActivity::class.java)
        v.setOnClickPendingIntent(R.id.now_button_area, when (tap) {
            "holiday" -> screen("holiday", Intent(context, DayActivity::class.java).putExtra(DayActivity.EXTRA_DATE, now.toLocalDate().toString()))
            else -> screen("ask", chat.putExtra(AssistantActivity.EXTRA_TYPE, true))
        })
        v.setOnClickPendingIntent(R.id.now_words, screen("open", if (m.kind == Kind.TOMORROW || m.kind == Kind.LEAVE) Intent(context, com.eldablos.crimson.alarm.AlarmsActivity::class.java) else Intent(context, AssistantActivity::class.java)))
    }

    /** Your line for [d], from the last look at TfL (never fetched here). */
    private fun travel(context: Context, d: LocalDate): String? = runCatching {
        Travel.report(context, d, fetch = false)?.let { r -> Travel.commute(context, d).firstOrNull()?.let { id -> r.lines.firstOrNull { it.id == id } } }?.let { "${Travel.lineName(it)}: ${it.status.lowercase()}" }
    }.getOrNull()

    private fun rain(context: Context, d: LocalDate, s: Shifts.Shift): String? = runCatching {
        Forecast.cached(context)?.hours?.filter { !it.time.isBefore(d.atTime(s.start).minusHours(2)) && !it.time.isAfter(d.atTime(if (s.overnight) LocalTime.MAX else s.end)) }
            ?.maxByOrNull { it.rain }?.takeIf { it.rain >= 40 }?.let { "rain ${it.rain}%" }
    }.getOrNull()
}
