package com.eldablos.crimson.core

import com.eldablos.crimson.assistant.Quick
import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime

class BudgetTest {
    private val setup = Pay.Setup(13.0, 2.0, "1257L", 5.0, true, 26, LocalDate.of(2026, 10, 5))
    private val today = LocalDate.of(2026, 12, 29)
    private val fri = LocalDate.of(2027, 1, 1)
    private val rent = Budget.Bill("Rent", 650.0, Budget.Every.MONTH, 1)
    private val book = Budget.Book(listOf(rent, Budget.Bill("Phone", 26.0, Budget.Every.MONTH)))
    private val goal = Savings.Goal(1000.0, LocalDate.of(2027, 3, 31), since = today)

    @Test fun addsUp() {
        val p = Budget.build(book, 1000.0, "x", listOf(goal), today, setup)
        assertEquals(312.0, p.bills, 0.0); assertEquals(143.0, p.savings, 0.0); assertEquals(545.0, p.free!!, 0.0); assertEquals(272.5, p.weekly!!, 0.01)
        assertEquals("Food 245, Going out 135, Everything else 80, Keep back 85", p.shares.joinToString { "${it.name} ${it.amount.toInt()}" })
        // Your own first, and the rest still adds up; "Groceries" stands in for Food. Too much set: nothing's suggested.
        val mine = Budget.shares(545.0, listOf(Budget.Pot("Groceries", 120.0)))
        assertTrue(mine[0].mine && mine.none { it.name == "Food" }); assertEquals(545.0, mine.sumOf { it.amount }, 1.0)
        assertEquals(1, Budget.shares(100.0, listOf(Budget.Pot("Food", 120.0))).size)
        assertNull(Budget.build(book, null, "x", emptyList(), today, setup).free)
    }

    @Test fun suggests() {
        fun tips(pay: Double?, b: Budget.Book = book, g: List<Savings.Goal> = listOf(goal), spent: (String) -> Double = { 0.0 }, usual: (String) -> Double? = { null }) = Budget.build(b, pay, "x", g, today, setup, spent, usual).tips
        // Short: by how much, and the later date that fixes it really does.
        val short = tips(400.0)
        assertTrue(short[0].text, "£55 more" in short[0].text); assertNotNull(short[1].say)
        val d = LocalDate.parse(Quick.parse(short[1].say!!, today.atTime(12, 0))!!.args.getString("by"))
        assertTrue(Budget.build(book, 400.0, "x", listOf(goal.aiming(goal.amount, d, "", today)), today, setup).free!! >= 0)
        // Rent lands between this payday and the next: the even share isn't enough on its own.
        assertTrue(tips(1000.0).any { "Rent (£650)" in it.text }); assertTrue(tips(1000.0, Budget.Book(listOf(Budget.Bill("Rent", 650.0, Budget.Every.MONTH, 30)))).any { "before payday: Rent" in it.text })
        assertTrue(tips(null).any { "take home" in it.text }); assertTrue(tips(1000.0, Budget.Book()).any { "Add your bills" in it.text })
        assertTrue(tips(1000.0, spent = { if (it == "Food") 300.0 else 0.0 }).any { it.text.startsWith("Food: £300 spent") }); assertTrue(tips(1000.0, usual = { if (it == "Going out") 200.0 else null }).any { "usually spend about £200" in it.text })
        assertTrue(tips(1000.0, g = emptyList()).any { "You could save" in it.text })
        val faster = tips(1000.0).first { "more a payday" in it.text }
        assertTrue(LocalDate.parse(Quick.parse(faster.say!!, today.atTime(12, 0))!!.args.getString("by")).isBefore(goal.by))
        assertTrue(tips(1000.0).size <= 5)
    }

    @Test fun billDays() {
        val feb = Budget.due(listOf(Budget.Bill("Rent", 1.0, Budget.Every.MONTH, 31)), LocalDate.of(2027, 2, 1), LocalDate.of(2027, 4, 1)).map { it.first.toString() }
        assertEquals(listOf("2027-02-28", "2027-03-31"), feb)
        val b = Budget.parse(Budget.format(book.pot(Budget.Pot("Food", 120.0)).paid(900.0)))
        assertEquals("Rent 650.0 MONTH 1|Phone 26.0 MONTH null|Food 120.0|900.0", b.bills.joinToString("|") { "${it.name} ${it.amount} ${it.every} ${it.day}" } + "|" + b.pots.joinToString { "${it.name} ${it.amount}" } + "|" + b.pay)
        assertTrue(Budget.parse("rubbish").empty); assertEquals(2, book.bill(Budget.Bill("rent", 700.0, Budget.Every.MONTH)).bills.size)
    }

    @Test fun backOnTrack() {
        val later = fri.plusDays(3)
        assertNull(Savings.catchUp(goal, today, setup)); assertNull(Savings.catchUp(goal.answered(fri, 143.0), later, setup))
        val g = goal.answered(fri, 0.0)
        val c = Savings.catchUp(g, later, setup)!!
        assertEquals("143 143 167", "${c.usual.toInt()} ${c.behind.toInt()} ${c.even.toInt()}"); assertEquals(listOf(143, 72, 48), c.ways.map { it.extra.toInt() })
        assertEquals(2, c.best!!.paydays); assertEquals(1, Savings.catchUp(g, later, setup, 800.0)!!.best!!.paydays); assertNull(Savings.catchUp(g, later, setup, 100.0)!!.best)
        // Chosen: 215 twice, then 143 again, and it gets there exactly.
        var x = g.catching(c.best!!.until)
        val puts = ArrayList<Int>(); var on = later
        while (true) { val n = Savings.next(x, on, setup) ?: break; puts += n.put.toInt(); x = x.answered(n.payday, n.put); on = n.payday.plusDays(1) }
        assertEquals("215, 214, 143, 143, 143, 142", puts.joinToString()); assertEquals(1000.0, x.saved, 0.0)
        // Paid back in between: nothing to catch up on, so it's just the usual share. A new date starts afresh.
        assertEquals(143.0, Savings.next(g.catching(c.best!!.until).put(143.0, later), later, setup)!!.put, 0.0)
        assertNull(Savings.catchUp(g.aiming(1000.0, LocalDate.of(2027, 5, 31), "", later), later, setup))
        val k = Savings.parse(Savings.format(g.catching(fri.plusDays(28))))!!
        assertEquals(fri.plusDays(28), k.catchBy); assertEquals(today, k.from)
        // Missing it again while catching up makes the rest bigger, not lost.
        assertTrue(Savings.next(g.catching(c.best!!.until).answered(fri.plusDays(14), 0.0), fri.plusDays(15), setup)!!.put >= 143 + 286)
    }

    @Test fun planTalk() {
        val now = LocalDateTime.of(2026, 12, 29, 12, 0)
        fun p(s: String) = (com.eldablos.crimson.assistant.ShiftTalk.parse(s, emptyMap(), now) ?: Quick.parse(s, now))?.let { c -> c.tool + " " + c.args.keys().asSequence().sorted().joinToString(" ") { k ->
            val v = c.args.get(k); if (v is org.json.JSONArray) k + "=" + v.getJSONObject(0).let { o -> listOf("name", "amount", "every", "day").mapNotNull { o.opt(it)?.toString() }.joinToString("/") } else "$k=$v" } }?.trim()
        mapOf("My rent is £600 a month on the 1st" to "money_plan bills=rent/600.0/month/1", "phone bill is £20 a month" to "money_plan bills=phone/20.0/month", "spotify £11.99 monthly" to "money_plan bills=spotify/11.99/month",
            "I pay £600 a month for rent" to "money_plan bills=rent/600.0/month", "I want to spend £60 a week on food" to "money_plan spending=food/60.0/week", "I spend £40 a week on going out" to "money_plan spending=going out/40.0/week",
            "I get about £900 a payday" to "money_plan pay=900.0", "How much can I spend?" to "money_plan", "how much can I spend on food?" to "money_plan", "help me plan my money" to "money_plan", "show my budget" to "money_plan",
            "Catch up over 2 paydays" to "savings_goal catch_up=2", "catch up next payday" to "savings_goal catch_up=1", "Catch up on japan over 3 paydays" to "savings_goal catch_up=3 for=japan", "Spread my savings out" to "savings_goal catch_up=0",
            "How do I catch up?" to "savings_goal", "how much extra should I put away?" to "savings_goal", "Finish my savings by 9 April 2027" to "savings_goal by=2027-04-09").forEach { (s, want) -> assertEquals(s, want, p(s)) }
        listOf("I get paid £900 a month", "my pay is £900 a month", "I want to save £50 a month", "I earn £18 a week", "I spent £12 on lunch", "is my rent £600 a month?").forEach { s -> assertFalse("$s -> ${p(s)}", p(s).orEmpty().startsWith("money_plan")) }
    }
}
