package com.eldablos.crimson.assistant

import android.app.AlertDialog
import android.app.DatePickerDialog
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.os.Bundle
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
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

/** The money plan, a page for each payday: pay in, the bills it covers and savings out, how the rest could be split, and what Jarvis would do. */
class BudgetActivity : Page() {
    /** The payday on show, by its pay period's last day; null is the first. */
    private var at: LocalDate? = null
    private val day = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        at = savedInstanceState?.getString("at")?.let { LocalDate.parse(it) }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        at?.let { outState.putString("at", it.toString()) }
    }

    override fun onResume() {
        super.onResume()
        render()
    }

    private fun lb(v: Double) = Savings.pounds(v)

    /** Shows the payday for [end], from the top. */
    fun show(end: LocalDate) { at = end; render(); scroller.post { scroller.scrollTo(0, 0) } }

    private fun render() {
        val y = scroller.scrollY
        page.removeAllViews()
        val book = Budget.book(this)
        val all = Budget.outlook(this)
        val n = all.indexOfFirst { it.end == at }.coerceAtLeast(0)
        val p = all[n]
        val free = p.free
        val him = Agent.assistantName(this)
        head("Money plan", if (p.now) "The money you're on now" else if (n == 0) "Your next payday" else "A payday to come") { finish() }
        // ‹ Thu 31 Dec ›
        page.addView(LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL
            fun arrow(s: String, what: String, to: Int) = Ui.button(context, s) { show(all[to].end) }.apply { textSize = 28f; includeFontPadding = false; setPadding(0, 0, 0, dp(4)); contentDescription = what; if (to !in all.indices) { isEnabled = false; alpha = .25f } }
            addView(arrow("‹", "Earlier payday", n - 1), LinearLayout.LayoutParams(dp(56), ViewGroup.LayoutParams.WRAP_CONTENT))
            addView(Ui.column(context).apply {
                addView(Ui.text(context, p.payday.format(day), 19f, Ui.TEXT, Hud.MEDIUM).apply { gravity = Gravity.CENTER }, Ui.lp())
                addView(Ui.text(context, "lasts until ${p.until.format(day)}", 12.5f, Ui.MUTED).apply { gravity = Gravity.CENTER }, Ui.lp(top = dp(3)))
            }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            addView(arrow("›", "Later payday", n + 1), LinearLayout.LayoutParams(dp(56), ViewGroup.LayoutParams.WRAP_CONTENT))
        }, Ui.lp(top = dp(12)))

        section(if (p.now) "This payday" else "On payday").apply {
            if (free != null) {
                val left = p.left!!
                val days = ChronoUnit.DAYS.between(maxOf(LocalDate.now(), p.payday), p.until).coerceAtLeast(1)
                addView(LinearLayout(context).apply {
                    gravity = Gravity.BOTTOM
                    addView(Ui.text(context, lb(Math.floor(Math.abs(left))), 34f, if (left < 0) Ui.WARN else Ui.TEXT, Hud.LIGHT))
                    addView(Ui.text(context, if (left < 0) (if (free < 0) "  short" else "  over") else if (p.spent > 0) "  left of ${lb(Math.floor(free))}" else "  to spend", 15f, Ui.MUTED).apply { setPadding(0, 0, 0, dp(5)) }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                    if (left > 0) addView(Ui.text(context, if (p.spent > 0) "${lb(Math.floor(left / days))} a day" else "${lb(Math.floor(p.weekly!!))} a week", 15f, SplitBar.SPEND, Hud.MEDIUM).apply { setPadding(0, 0, 0, dp(5)) })
                }, Ui.lp(top = dp(8)))
                addView(SplitBar(context, p), LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(10)).apply { topMargin = dp(8); bottomMargin = dp(8) })
            }
            line("Pay", p.pay?.let { lb(it) } ?: "Tell me") { pay(book, p) }
            p.lines.forEach { l -> line(l.bill.name + if (l.paid) " ✓" else "", if (l.amount > 0) "−${lb(Math.ceil(l.amount - 1e-6))}" else "not this one", if (l.amount > 0) SplitBar.BILLS else Ui.FAINT) { choose(book, p, l) } }
            if (p.lines.isEmpty()) line("Bills", if (book.bills.isEmpty()) "None yet" else "None from this one", Ui.MUTED)
            line("Savings", if (p.savings > 0) "−${lb(p.savings)}" else "None", SplitBar.SAVED) { startActivity(Intent(context, SavingsActivity::class.java)) }
            if (p.pay != null) addView(Ui.text(context, "Pay is from ${p.from}. Tap a bill to leave it out of this payday or mark it paid.", 12.5f, Ui.MUTED).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(8)))
        }
        if (p.tips.isNotEmpty()) section("$him suggests").apply {
            p.tips.forEach { t ->
                addView(Ui.text(context, t.text, 14.5f, Ui.TEXT).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(12)))
                if (t.say != null) addView(Ui.button(context, t.label!!) { startActivity(Intent(context, AssistantActivity::class.java).putExtra(AssistantActivity.EXTRA_ASK, t.say)) }, Ui.lp(top = dp(8)))
            }
        }
        if (p.shares.isNotEmpty()) section("What to spend it on", if (p.shares.any { !it.mine }) "The dim ones are suggestions. Tap to set your own." else null).apply {
            p.shares.forEach { s -> line(s.name + if (s.spent > 0) " · ${lb(Math.ceil(s.spent))} spent" else "", lb(s.amount), if (s.mine) SplitBar.SPEND else Ui.MUTED) { pot(book, p, s) } }
            buttons(Ui.button(context, "Add something else") { pot(book, p, null) })
        }
        if (free != null) section("Paydays coming up", "What's left to spend from each. Tap one to plan it.").apply {
            all.forEach { q ->
                val off = q.lines.filter { it.amount == 0.0 }.joinToString(", ") { it.bill.name.lowercase() }
                line((if (q === p) "✓ " else "") + q.payday.format(day) + if (off.isNotEmpty()) " · no $off" else "", q.free?.let { if (it < 0) "${lb(Math.ceil(-it))} short" else lb(Math.floor(it)) } ?: "?", if ((q.free ?: 0.0) < 0) Ui.WARN else if (off.isNotEmpty()) HudKit.GOLD else SplitBar.SPEND) { show(q.end) }
            }
        }
        section("Bills", if (book.bills.isEmpty()) "Rent, phone, travel, gym, subscriptions. Or just tell $him: \"my rent is £600 a month on the 1st\"." else null).apply {
            book.bills.sortedByDescending { it.amount * it.every.times.coerceAtLeast(1) }.forEach { b -> line(b.name + about(b), "${lb(b.amount)} ${b.every.label}") { bill(book, b) } }
            buttons(Ui.button(context, "+ Add a bill", primary = book.bills.isEmpty()) { bill(book, null) })
        }
        page.addView(Ui.text(this, "Tell $him what you spend (\"£12 on lunch\") and it comes off here. It can't see your bank, so it's only as good as what you tell it.", 12.5f, Ui.MUTED).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(14)))
        scroller.post { scroller.scrollTo(0, y) }
    }

    /** What's particular about [b], after its name. */
    private fun about(b: Budget.Bill): String {
        val short = DateTimeFormatter.ofPattern("d MMM", Locale.UK)
        return listOfNotNull(b.on?.let { "due ${it.format(short)}" }, b.day?.takeIf { b.every == Budget.Every.MONTH }?.let { nth(it) },
            when (b.parts) { 1 -> if (b.last) "last payday" else "first payday"; 2 -> "2 paydays a month"; else -> null },
            b.later?.takeIf { it.first.isAfter(LocalDate.now()) }?.let { "${lb(it.second)} from ${it.first.format(short)}" }, b.start?.takeIf { it.isAfter(LocalDate.now()) }?.let { "from ${it.format(short)}" }, b.end?.let { "until ${it.format(short)}" }).joinToString(" · ").let { if (it.isEmpty()) "" else "\n$it" }
    }

    private fun nth(d: Int) = "$d" + if (d in 11..13) "th" else when (d % 10) { 1 -> "st"; 2 -> "nd"; 3 -> "rd"; else -> "th" }
    private fun save(b: Budget.Book) { Budget.save(this, b); render() }
    private fun plain(v: Double) = lb(v).filter { it.isDigit() || it == '.' }
    private fun box(vararg v: View) = Ui.column(this).apply { setPadding(dp(20), dp(10), dp(20), 0); v.forEach { addView(it, Ui.lp(top = dp(10))) } }
    private fun dialog(title: String) = AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle(title).setNegativeButton("Cancel", null)
    private fun toast(s: String) = android.widget.Toast.makeText(this, s, android.widget.Toast.LENGTH_SHORT).show()
    private fun amount(f: android.widget.EditText) = f.text.toString().toDoubleOrNull()?.takeIf { it > 0 && it < 100_000 }

    /** A button that steps through [options]. */
    private fun <T> steps(options: List<Pair<String, T>>, start: T, set: (T) -> Unit): android.widget.TextView {
        var i = options.indexOfFirst { it.second == start }.coerceAtLeast(0)
        lateinit var b: android.widget.TextView
        fun label() = "${options[i].first}  (tap to change)"
        b = Ui.button(this, label()) { i = (i + 1) % options.size; b.text = label(); set(options[i].second) }
        return b
    }
    private fun often(once: Boolean) = Budget.Every.entries.filter { once || it != Budget.Every.ONCE }.map { it.label.replaceFirstChar { c -> c.uppercase() } to it }

    /** A bill on this payday: in or out of it, or paid. */
    private fun choose(book: Budget.Book, p: Budget.Plan, l: Budget.Line) {
        val b = l.bill
        val what = listOfNotNull(
            if (l.amount > 0) "Leave it out of ${p.payday.format(day)}" to { save(book.bill(b.copy(forced = b.forced + (p.end to false)))) }
            else "Pay it from ${p.payday.format(day)}" to { save(book.bill(b.copy(forced = if (b.forced[p.end] == false) b.forced - p.end else b.forced + (p.end to true)))) },
            if (p.end in b.paid) "Not paid yet" to { save(book.bill(b.copy(paid = b.paid - p.end))) } else ("It's paid" to { save(book.bill(b.copy(paid = b.paid + p.end))) }).takeIf { l.amount > 0 },
            "Change the bill" to { bill(book, b) })
        dialog(b.name).setItems(what.map { it.first }.toTypedArray()) { _, i -> what[i].second() }.show()
    }

    private fun pay(book: Budget.Book, p: Budget.Plan) {
        val f = field("Take-home pay (£)", p.pay?.let { plain(it) }.orEmpty(), number = true)
        lateinit var d: AlertDialog
        val views = arrayListOf<View>(f)
        if (book.pay != null || p.end in book.pays) views += Ui.button(this, if (p.end in book.pays) "Back to the usual pay" else "Use my payslips instead") { save(if (p.end in book.pays) book.copy(pays = book.pays - p.end) else book.paid(null)); d.dismiss() }
        d = dialog("Pay").setView(box(*views.toTypedArray())).setPositiveButton("Every payday") { _, _ -> amount(f)?.let { save(book.paid(it)) } }
            .setNeutralButton("Just ${p.payday.format(DateTimeFormatter.ofPattern("d MMM", Locale.UK))}") { _, _ -> amount(f)?.let { save(book.copy(pays = book.pays + (p.end to it))) } }.show()
    }

    private fun bill(book: Budget.Book, b: Budget.Bill?) {
        val name = field("What is it? (Rent, Phone…)", b?.name.orEmpty())
        val f = field("How much? (£)", b?.let { plain(it.amount) }.orEmpty(), number = true)
        val dom = field("Day of the month it goes out (optional)", b?.day?.toString().orEmpty(), number = true)
        var e = b?.every ?: Budget.Every.MONTH
        var how = (b?.parts ?: 0) to (b?.last ?: false)
        var on = b?.on
        val which = steps(listOf("Spread over every payday" to (0 to false), "Half from 2 paydays a month" to (2 to false), "All from the first payday" to (1 to false), "All from the last payday" to (1 to true)), how) { how = it }
        lateinit var date: android.widget.TextView
        date = Ui.button(this, on?.let { "Due ${it.format(day)}" } ?: "When is it due?") {
            val d = on ?: LocalDate.now().plusDays(7)
            DatePickerDialog(this, { _, y, m, x -> on = LocalDate.of(y, m + 1, x); date.text = "Due ${on!!.format(day)}" }, d.year, d.monthValue - 1, d.dayOfMonth).show()
        }
        fun fit() { val m = e == Budget.Every.MONTH; which.visibility = if (m) View.VISIBLE else View.GONE; dom.visibility = which.visibility; date.visibility = if (e == Budget.Every.ONCE) View.VISIBLE else View.GONE }
        fit()
        dialog(b?.name ?: "Add a bill").setView(android.widget.ScrollView(this).apply { addView(box(name, f, steps(often(true), e) { e = it; fit() }, which, dom, date)) }).setPositiveButton("Save") { _, _ ->
            val n = name.text.toString().trim().take(24)
            val v = amount(f)
            if (n.isEmpty() || v == null) toast("It needs a name and an amount")
            else if (e == Budget.Every.ONCE && on == null) toast("It needs the day it's due")
            else {
                val m = e == Budget.Every.MONTH
                val new = (b ?: Budget.Bill(n, v, e)).let { x -> x.copy(name = n, amount = v, every = e, day = dom.text.toString().toIntOrNull()?.takeIf { m && it in 1..31 }, parts = if (m) how.first else 0, last = m && how.second,
                    on = on.takeIf { e == Budget.Every.ONCE }, since = if (e == Budget.Every.ONCE) x.since ?: LocalDate.now() else null, later = x.later.takeIf { v == x.amount }) }
                save(if (b != null) book.copy(bills = book.bills.filterNot { it !== b && it.name.equals(n, true) }.map { if (it === b) new else it }) else book.bill(new))
            }
        }.apply { if (b != null) setNeutralButton("Remove") { _, _ -> save(book.without(b.name)) } }.show()
    }

    private fun pot(book: Budget.Book, p: Budget.Plan, s: Budget.Share?) {
        val name = field("What for? (Clothes, Gifts…)", s?.name.orEmpty())
        val f = field("How much? (£)", s?.let { plain(it.amount) }.orEmpty(), number = true)
        var e = Budget.Every.FORTNIGHT
        lateinit var d: AlertDialog
        val views = arrayListOf<View>(name, f, steps(often(false), e) { e = it })
        if (s?.mine == true) views += Ui.button(this, "Back to suggested") { save(book.copy(pots = book.pots.filterNot { it.name.equals(s.name, true) })); d.dismiss() }
        fun put(once: Boolean) {
            val n = name.text.toString().trim().take(24)
            val v = amount(f) ?: return toast("It needs a name and an amount")
            if (n.isEmpty()) return toast("It needs a name and an amount")
            val old = book.pots.firstOrNull { it.name.equals(s?.name ?: n, true) }
            val each = Math.round(v * e.times / Pay.setup(this).periods).toDouble()
            val new = if (once) Budget.Pot(n, old?.amount, old?.once.orEmpty() + (p.end to each)) else Budget.Pot(n, each, old?.once.orEmpty() - p.end)
            save(book.copy(pots = book.pots.filterNot { it === old || it.name.equals(n, true) } + new))
        }
        d = dialog(s?.name ?: "Add something").setView(box(*views.toTypedArray())).setPositiveButton("Every payday") { _, _ -> put(false) }
            .setNeutralButton("Just ${p.payday.format(DateTimeFormatter.ofPattern("d MMM", Locale.UK))}") { _, _ -> put(true) }.show()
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
