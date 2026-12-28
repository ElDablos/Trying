package com.eldablos.crimson.assistant

import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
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
import com.eldablos.crimson.core.Theme
import com.eldablos.crimson.core.Ui

/** The money plan: pay in, bills and savings out, how the rest could be split, and what Jarvis would do. */
class BudgetActivity : Page() {
    override fun onResume() {
        super.onResume()
        render()
    }

    private fun lb(v: Double) = Savings.pounds(v)

    private fun render() {
        val at = scroller.scrollY
        page.removeAllViews()
        val book = Budget.book(this)
        val p = Budget.plan(this)
        val free = p.free
        val him = Agent.assistantName(this)
        head("Money plan", "What each payday splits into") { finish() }
        section("Each payday").apply {
            if (free != null) {
                addView(LinearLayout(context).apply {
                    gravity = Gravity.BOTTOM
                    addView(Ui.text(context, lb(Math.floor(Math.abs(free))), 34f, if (free < 0) Ui.WARN else Ui.TEXT, Hud.LIGHT))
                    addView(Ui.text(context, if (free < 0) "  short" else "  to spend", 15f, Ui.MUTED).apply { setPadding(0, 0, 0, dp(5)) }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                    if (free > 0) addView(Ui.text(context, "${lb(Math.floor(p.weekly!!))} a week", 15f, SplitBar.SPEND, Hud.MEDIUM).apply { setPadding(0, 0, 0, dp(5)) })
                }, Ui.lp(top = dp(8)))
                addView(SplitBar(context, p), LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(10)).apply { topMargin = dp(8); bottomMargin = dp(8) })
            }
            line("Pay", p.pay?.let { lb(it) } ?: "Tell me") { pay(book, p.pay) }
            line("Bills", if (p.bills > 0) "−${lb(p.bills)}" else "None yet", SplitBar.BILLS)
            line("Savings", if (p.savings > 0) "−${lb(p.savings)}" else "None yet", SplitBar.SAVED) { startActivity(Intent(context, SavingsActivity::class.java)) }
            if (p.pay != null) addView(Ui.text(context, "Pay is from ${p.from}. Bills are shared out evenly over your paydays.", 12.5f, Ui.MUTED).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(8)))
        }
        if (p.tips.isNotEmpty()) section("$him suggests").apply {
            p.tips.forEach { t ->
                addView(Ui.text(context, t.text, 14.5f, Ui.TEXT).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(12)))
                if (t.say != null) addView(Ui.button(context, t.label!!) { startActivity(Intent(context, AssistantActivity::class.java).putExtra(AssistantActivity.EXTRA_ASK, t.say)) }, Ui.lp(top = dp(8)))
            }
        }
        if (p.shares.isNotEmpty()) section("What to spend it on", if (p.shares.any { !it.mine }) "The dim ones are suggestions. Tap to set your own." else null).apply {
            p.shares.forEach { s -> line(s.name + if (s.spent > 0) " · ${lb(Math.ceil(s.spent))} spent" else "", lb(s.amount), if (s.mine) SplitBar.SPEND else Ui.MUTED) { pot(book, s) } }
            buttons(Ui.button(context, "Add something else") { pot(book, null) })
        }
        section("Bills", if (book.bills.isEmpty()) "Rent, phone, travel, gym, subscriptions. Or just tell $him: \"my rent is £600 a month on the 1st\"." else null).apply {
            book.bills.sortedByDescending { it.amount * it.every.times }.forEach { b -> line(b.name + (b.day?.let { " · ${nth(it)}" } ?: ""), "${lb(b.amount)} ${b.every.label}") { bill(book, b) } }
            buttons(Ui.button(context, "+ Add a bill", primary = book.bills.isEmpty()) { bill(book, null) })
        }
        page.addView(Ui.text(this, "Tell $him what you spend (\"£12 on lunch\") and it comes off here. It can't see your bank, so it's only as good as what you tell it.", 12.5f, Ui.MUTED).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(14)))
        scroller.post { scroller.scrollTo(0, at) }
    }

    private fun nth(d: Int) = "$d" + if (d in 11..13) "th" else when (d % 10) { 1 -> "st"; 2 -> "nd"; 3 -> "rd"; else -> "th" }
    private fun save(b: Budget.Book) { Budget.save(this, b); render() }
    private fun plain(v: Double) = lb(v).filter { it.isDigit() || it == '.' }
    private fun box(vararg v: View) = Ui.column(this).apply { setPadding(dp(20), dp(10), dp(20), 0); v.forEach { addView(it, Ui.lp(top = dp(10))) } }
    private fun dialog(title: String, view: View) = AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle(title).setView(view).setNegativeButton("Cancel", null)
    private fun toast(s: String) = android.widget.Toast.makeText(this, s, android.widget.Toast.LENGTH_SHORT).show()
    private fun amount(f: android.widget.EditText) = f.text.toString().toDoubleOrNull()?.takeIf { it > 0 && it < 100_000 }

    /** A button that steps through how often. */
    private fun often(start: Budget.Every, set: (Budget.Every) -> Unit): android.widget.TextView {
        var e = start
        lateinit var b: android.widget.TextView
        b = Ui.button(this, "${e.label.replaceFirstChar { it.uppercase() }}  (tap to change)") { e = Budget.Every.entries[(e.ordinal + 1) % Budget.Every.entries.size]; b.text = "${e.label.replaceFirstChar { it.uppercase() }}  (tap to change)"; set(e) }
        return b
    }

    private fun pay(book: Budget.Book, now: Double?) {
        val f = field("Take-home pay each payday (£)", now?.let { plain(it) }.orEmpty(), number = true)
        dialog("Usual pay", box(f)).setPositiveButton("Save") { _, _ -> amount(f)?.let { save(book.paid(it)) } }
            .apply { if (book.pay != null) setNeutralButton("Use my payslips") { _, _ -> save(book.paid(null)) } }.show()
    }

    private fun bill(book: Budget.Book, b: Budget.Bill?) {
        val name = field("What is it? (Rent, Phone…)", b?.name.orEmpty())
        val f = field("How much? (£)", b?.let { plain(it.amount) }.orEmpty(), number = true)
        val day = field("Day of the month it goes out (optional)", b?.day?.toString().orEmpty(), number = true)
        var e = b?.every ?: Budget.Every.MONTH
        dialog(b?.name ?: "Add a bill", box(name, f, often(e) { e = it }, day)).setPositiveButton("Save") { _, _ ->
            val n = name.text.toString().trim().take(24)
            val v = amount(f)
            if (n.isEmpty() || v == null) toast("It needs a name and an amount")
            else save((if (b != null) book.without(b.name) else book).bill(Budget.Bill(n, v, e, day.text.toString().toIntOrNull()?.takeIf { it in 1..31 })))
        }.apply { if (b != null) setNeutralButton("Remove") { _, _ -> save(book.without(b.name)) } }.show()
    }

    private fun pot(book: Budget.Book, s: Budget.Share?) {
        val name = field("What for? (Clothes, Gifts…)", s?.name.orEmpty())
        val f = field("How much? (£)", s?.let { plain(it.amount) }.orEmpty(), number = true)
        var e = Budget.Every.FORTNIGHT
        dialog(s?.name ?: "Add something", box(name, f, often(e) { e = it })).setPositiveButton("Save") { _, _ ->
            val n = name.text.toString().trim().take(24)
            val v = amount(f)
            if (n.isEmpty() || v == null) toast("It needs a name and an amount")
            else save((if (s != null) book.without(s.name) else book).pot(Budget.Pot(n, Math.round(v * e.times / Pay.setup(this).periods).toDouble())))
        }.apply { if (s?.mine == true) setNeutralButton("Back to suggested") { _, _ -> save(book.without(s.name)) } }.show()
    }
}

/** Pay as one bar: bills, savings, and what's left to spend. */
class SplitBar(context: Context, private val plan: Budget.Plan) : View(context) {
    override fun onDraw(c: Canvas) {
        val whole = maxOf(plan.pay ?: 0.0, plan.bills + plan.savings).takeIf { it > 0 } ?: return
        val r = height / 2f
        c.clipPath(Path().apply { addRoundRect(RectF(0f, 0f, width.toFloat(), height.toFloat()), r, r, Path.Direction.CW) })
        val gap = resources.displayMetrics.density * 2
        var x = 0f
        listOf(plan.bills to BILLS, plan.savings to SAVED, (plan.free ?: 0.0).coerceAtLeast(0.0) to SPEND).filter { it.first > 0 }.forEach { (v, color) ->
            val w = (v / whole * width).toFloat()
            c.drawRect(x, 0f, maxOf(x + w - gap, x + 1), height.toFloat(), Paint().apply { this.color = color })
            x += w
        }
    }

    companion object {
        val BILLS get() = Theme.readable(Hud.HOT)
        val SAVED get() = HudKit.GOLD
        val SPEND get() = Ui.GOOD
    }
}
