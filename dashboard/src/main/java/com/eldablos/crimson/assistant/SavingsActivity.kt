package com.eldablos.crimson.assistant

import android.app.AlertDialog
import android.app.DatePickerDialog
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import com.eldablos.crimson.core.Budget
import com.eldablos.crimson.core.Hud
import com.eldablos.crimson.core.HudKit
import com.eldablos.crimson.core.Pay
import com.eldablos.crimson.core.Savings
import com.eldablos.crimson.core.Ui
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Your savings goals: how far along each one is, what the next payday's share is, and what you've put aside. */
class SavingsActivity : Page() {
    private val day = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)
    private val full = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.UK)

    override fun onResume() {
        super.onResume()
        render()
    }

    private fun render() {
        val at = scroller.scrollY
        page.removeAllViews()
        val today = LocalDate.now()
        val setup = Pay.setup(this)
        val goals = Savings.all(this)
        val plan = Budget.outlook(this)
        head("Savings goals", if (goals.isEmpty()) "None yet" else "${Savings.pounds(goals.sumOf { it.saved })} saved of ${Savings.pounds(goals.sumOf { it.amount })}") { finish() }
        page.addView(Ui.row(this, Ui.button(this, "+ New goal", primary = goals.isEmpty()) { edit(-1, null) }, Ui.button(this, "Move payday") { movePayday(this) { render() } }), Ui.lp(top = dp(12)))
        goals.forEachIndexed { i, g ->
            val next = Savings.next(g, today, setup)
            section(g.title).apply {
                addView(LinearLayout(context).apply {
                    gravity = Gravity.BOTTOM
                    addView(Ui.text(context, Savings.pounds(g.saved), 34f, Ui.TEXT, Hud.LIGHT))
                    addView(Ui.text(context, "  of ${Savings.pounds(g.amount)}", 15f, Ui.MUTED).apply { setPadding(0, 0, 0, dp(5)) }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                    addView(Ui.text(context, "${g.percent}%", 17f, HudKit.GOLD, Hud.MEDIUM).apply { setPadding(0, 0, 0, dp(5)) })
                }, Ui.lp(top = dp(8)))
                addView(GoalBar(context, g), LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(8)).apply { topMargin = dp(8); bottomMargin = dp(8) })
                when {
                    g.done -> line("All saved", "✓", Ui.GOOD)
                    next == null -> line("No paydays left before ${g.by.format(day)}", "Give it more time", Ui.WARN) { edit(i, g) }
                    else -> {
                        line(if (next.payday == today) "Put aside today" else "Put aside ${next.payday.format(day)}", Savings.pounds(next.put), HudKit.GOLD)
                        line("Paydays left", "${next.paydays}")
                        line("Still to save", Savings.pounds(g.left))
                    }
                }
                line("Finish by", g.by.format(full))
                // Behind: the ways back, a tap each; the one that fits is in gold.
                Savings.catchUp(g, today, setup, Budget.room(plan, g, today, setup))?.let { c ->
                    addView(Ui.text(context, "${Savings.pounds(Math.ceil(c.behind))} behind. Usually it's ${Savings.pounds(c.usual)} a payday: pick how to get back there.", 13.5f, HudKit.GOLD).apply { setLineSpacing(0f, 1.2f) }, Ui.lp(top = dp(12)))
                    val now = g.catchBy?.takeIf { !it.isBefore(today) }
                    c.ways.forEach { w ->
                        val on = now == w.until
                        line((if (on) "✓ " else "") + (if (w.paydays == 1) "Next payday only" else "Over ${w.paydays} paydays") + (if (w === c.best && now == null) " · suggested" else ""), "+${Savings.pounds(w.extra)}${if (w.paydays == 1) "" else " each"}", if (on || w === c.best && now == null) HudKit.GOLD else Ui.TEXT) { change(i, g.catching(w.until)) }
                    }
                    line((if (now == null) "✓ " else "") + "Spread to the end", "${Savings.pounds(c.even)} each", if (now == null) Ui.TEXT else Ui.MUTED) { change(i, g.catching(null)) }
                    addView(Ui.text(context, "Or about ${Savings.pounds(c.weekly)} a week on the side: use Add money when you do.", 12.5f, Ui.MUTED), Ui.lp(top = dp(6)))
                }
                // Every payday that's been, and anything on other days, newest first. Tap one to put it right.
                val paid = Savings.gone(g, today, setup)
                (g.answers.keys + Savings.missed(g, today, setup)).distinct().sortedDescending().take(8).forEach { d ->
                    val put = g.answers[d] ?: 0.0
                    line((if (d in paid || d.isAfter(today)) "Payday " else "Added ") + d.format(day), if (put != 0.0) (if (put > 0) "+" else "−") + Savings.pounds(Math.abs(put)) else if (d.isAfter(today)) "skipping" else "missed", if (put > 0) Ui.GOOD else Ui.FAINT) { entry(i, g, d) }
                }
                if (g.extra != 0.0) line("Other changes", (if (g.extra > 0) "+" else "−") + Savings.pounds(Math.abs(g.extra)), if (g.extra > 0) Ui.GOOD else Ui.MUTED)
                if (next != null && next.payday == today) addView(Ui.row(context, Ui.button(context, "I've put ${Savings.pounds(next.put)} aside", primary = true) { change(i, g.answered(today, next.put)) },
                    Ui.button(context, "Skip today") { change(i, g.answered(today, 0.0)) }), Ui.lp(top = dp(10)))
                buttons(Ui.button(context, "Add money") { money(i, g) }, Ui.button(context, "Change") { edit(i, g) }, Ui.button(context, "Remove") {
                    AlertDialog.Builder(context, android.R.style.Theme_DeviceDefault_Dialog_Alert).setMessage("Remove \"${g.title}\"? Its progress goes too.")
                        .setPositiveButton("Remove") { _, _ -> change(i, null) }.setNegativeButton("Keep", null).show()
                })
            }
        }
        if (goals.isEmpty()) section("Start one", "Say it in chat (\"I want to save £500 by 12 March\"), or add it here. ${Agent.assistantName(this)} shares it out over your paydays and reminds you on each one.")
        page.addView(Ui.text(this, "This keeps count for you. It can't see your bank or move money.", 12.5f, Ui.MUTED).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(14)))
        scroller.post { scroller.scrollTo(0, at) }
    }

    /** Puts [to] in place of goal [i] (null removes it; -1 adds). */
    private fun change(i: Int, to: Savings.Goal?) {
        val list = Savings.all(this).toMutableList()
        if (i < 0) to?.let { list += it } else if (i < list.size) { if (to == null) list.removeAt(i) else list[i] = to }
        Savings.save(this, list)
        PayDay.settle(this)
        render()
    }

    private fun box(vararg v: View) = Ui.column(this).apply { setPadding(dp(20), dp(10), dp(20), 0); v.forEach { addView(it, Ui.lp(top = dp(10))) } }

    private fun money(i: Int, g: Savings.Goal) {
        val f = field("How much? (£)", number = true)
        fun put(sign: Int) { f.text.toString().toDoubleOrNull()?.takeIf { it > 0 && it < 1_000_000 }?.let { change(i, g.put(it * sign, LocalDate.now())) } }
        AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle(g.title).setView(box(f))
            .setPositiveButton("Add") { _, _ -> put(1) }.setNeutralButton("Take out") { _, _ -> put(-1) }.setNegativeButton("Cancel", null).show()
    }

    /** What went in on [d], put right: a payday left empty or at 0 is one you missed. */
    private fun entry(i: Int, g: Savings.Goal, d: LocalDate) {
        val f = field("How much went in? (£)", g.answers[d]?.takeIf { it > 0 }?.let { Savings.pounds(it).filter { c -> c.isDigit() || c == '.' } }.orEmpty(), number = true)
        AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle(d.format(day)).setView(box(f))
            .setPositiveButton("Save") { _, _ -> (f.text.toString().ifBlank { "0" }.toDoubleOrNull())?.takeIf { it >= 0 && it < 1_000_000 }?.let { v ->
                change(i, if (v == 0.0 && d !in Savings.gone(g, LocalDate.now(), Pay.setup(this))) g.without(d) else g.answered(d, v))
            } }.setNegativeButton("Cancel", null).show()
    }

    private fun edit(i: Int, g: Savings.Goal?) {
        val name = field("What it's for (optional)", g?.name.orEmpty())
        val amount = field("How much? (£)", g?.amount?.let { if (it % 1.0 == 0.0) "%.0f".format(Locale.ROOT, it) else "%.2f".format(Locale.ROOT, it) }.orEmpty(), number = true)
        var by = g?.by
        lateinit var date: android.widget.TextView
        date = Ui.button(this, by?.let { "By ${it.format(full)}" } ?: "Pick a date") {
            val d = by ?: LocalDate.now().plusMonths(3)
            DatePickerDialog(this, { _, y, m, dd -> by = LocalDate.of(y, m + 1, dd); date.text = "By ${by!!.format(full)}" }, d.year, d.monthValue - 1, d.dayOfMonth)
                .apply { datePicker.minDate = System.currentTimeMillis() + 86_400_000L }.show()
        }
        AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle(if (g == null) "New goal" else "Change goal").setView(box(name, amount, date))
            .setPositiveButton("Save") { _, _ ->
                val a = amount.text.toString().toDoubleOrNull()?.takeIf { it > 0 && it < 1_000_000 }
                val d = by
                when {
                    a == null || d == null -> toast("It needs an amount and a date")
                    Savings.paydays(LocalDate.now(), d, Pay.setup(this)).isEmpty() -> toast("There's no payday before that date")
                    else -> change(i, name.text.toString().trim().take(24).let { n -> g?.aiming(a, d, n, LocalDate.now()) ?: Savings.Goal(a, d, n, since = LocalDate.now()) })
                }
            }.setNegativeButton("Cancel", null).show()
    }

    private fun toast(s: String) = android.widget.Toast.makeText(this, s, android.widget.Toast.LENGTH_SHORT).show()
}

/** Picks another day for the next payday, just that one, or puts it back. */
fun movePayday(activity: android.app.Activity, done: () -> Unit) {
    val setup = Pay.setup(activity)
    val end = Pay.nextPaid(LocalDate.now(), setup).second
    val now = Pay.payday(end, setup)
    val usual = Pay.usualPayday(end)
    val f = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)
    fun set(d: LocalDate) { Pay.movePayday(activity, end, d); PayDay.settle(activity); done() }
    fun ms(d: LocalDate) = d.atStartOfDay(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli()
    DatePickerDialog(activity, { _, y, m, d -> set(LocalDate.of(y, m + 1, d)) }, now.year, now.monthValue - 1, now.dayOfMonth).apply {
        datePicker.minDate = ms(maxOf(LocalDate.now(), usual.minusDays(7)))
        datePicker.maxDate = ms(usual.plusDays(7))
        setMessage("Payday is ${now.format(f)}. Pick another day for this one only.")
        if (now != usual) setButton(DatePickerDialog.BUTTON_NEUTRAL, "Back to ${usual.format(f)}") { _, _ -> set(usual) }
    }.show()
}

/** How far along a goal is, in gold. */
class GoalBar(context: Context, private val goal: Savings.Goal) : View(context) {
    init { contentDescription = "${goal.percent}% saved" }

    override fun onDraw(c: Canvas) {
        val r = height / 2f
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = HudKit.a(HudKit.GOLD, .2f) }
        c.drawRoundRect(RectF(0f, 0f, width.toFloat(), height.toFloat()), r, r, p)
        val far = (goal.saved / goal.amount).toFloat().coerceIn(0f, 1f)
        if (far > 0) c.drawRoundRect(RectF(0f, 0f, maxOf(width * far, height.toFloat()), height.toFloat()), r, r, p.apply { color = HudKit.GOLD })
    }
}
