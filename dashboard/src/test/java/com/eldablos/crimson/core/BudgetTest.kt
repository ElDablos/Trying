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

    private val endDec = LocalDate.of(2026, 12, 27)
    private val early = Pay.Setup(13.0, 2.0, "1257L", 5.0, true, 26, LocalDate.of(2026, 10, 5), moved = mapOf(endDec to LocalDate.of(2026, 12, 31)))
    private fun plans(b: Budget.Book, pay: Double?, g: List<Savings.Goal> = emptyList(), on: LocalDate = today, s: Pay.Setup = setup, items: List<Spending.Item> = emptyList(), usual: (String) -> Double? = { null }) = Budget.outlook(b, { (b.pays[it] ?: pay) to "x" }, g, on, s, 7, items, usual)
    private fun List<Budget.Plan>.takes(name: String) = joinToString(" ") { p -> (p.lines.firstOrNull { it.bill.name == name }?.amount ?: 0.0).let { Math.round(it) }.toString() }

    @Test fun addsUp() {
        val p = plans(book, 1000.0, listOf(goal)).first()
        assertEquals(312.0, p.bills, 0.0); assertEquals(143.0, p.savings, 0.0); assertEquals(545.0, p.free!!, 0.0); assertEquals(272.5, p.weekly!!, 0.01)
        assertEquals("Food 245, Going out 135, Everything else 80, Keep back 85", p.shares.joinToString { "${it.name} ${it.amount.toInt()}" })
        // Your own first, and the rest still adds up; "Groceries" stands in for Food. Too much set: nothing's suggested.
        val mine = Budget.shares(545.0, listOf(Budget.Pot("Groceries", 120.0)))
        assertTrue(mine[0].mine && mine.none { it.name == "Food" }); assertEquals(545.0, mine.sumOf { it.amount }, 1.0)
        assertEquals(1, Budget.shares(100.0, listOf(Budget.Pot("Food", 120.0))).size)
        assertNull(plans(book, null).first().free)
    }

    /** Paid on 31 Dec (early), 15 and 29 Jan: rent comes out of the two in January. */
    @Test fun rentFromTwoPaydays() {
        val halves = Budget.Bill("Rent", 600.0, Budget.Every.MONTH, parts = 2)
        // Dec had the 4th and 18th, so the 31st is the third: free of it by itself. Then Jan's two, and on; July's third is free too.
        val all = Budget.outlook(Budget.Book(listOf(halves)), { 900.0 to "x" }, emptyList(), today, early, 17)
        assertEquals("2026-12-31 2027-01-15 2027-01-29 2027-02-12", all.take(4).joinToString(" ") { it.payday.toString() })
        assertEquals("0 300 300 300 300 300 300 300 300 300 300 300 300 300 300 0 300", all.takes("Rent")); assertEquals(LocalDate.of(2027, 7, 30), all[15].payday)
        assertEquals(900.0, all[0].free!!, 0.0); assertTrue(all[0].tips.any { "No rent" in it.text && "£300 more" in it.text })
        // Not moved: 1, 15 and 29 Jan, so it'd be the first two; "not from the 1st" makes it the other two, still halves.
        assertEquals("300 300 0", plans(Budget.Book(listOf(halves)), 900.0).take(3).takes("Rent"))
        assertEquals("0 300 300", plans(Budget.Book(listOf(halves.copy(forced = mapOf(endDec to false)))), 900.0).take(3).takes("Rent"))
        assertEquals("0 300 300", plans(Budget.Book(listOf(halves.copy(forced = mapOf(endDec.plusDays(14) to true, endDec.plusDays(28) to true)))), 900.0).take(3).takes("Rent"))
        // Only one of a month's two left: it takes the whole rent. All from one payday, first or last.
        assertEquals("0 300 300 0 600", plans(Budget.Book(listOf(halves.copy(forced = mapOf(endDec to false, endDec.plusDays(42) to false)))), 900.0).take(5).takes("Rent"))
        assertEquals("600 0 0 600 0", plans(Budget.Book(listOf(halves.copy(parts = 1))), 900.0).take(5).takes("Rent")); assertEquals("0 0 600 0 600", plans(Budget.Book(listOf(halves.copy(parts = 1, last = true))), 900.0).take(5).takes("Rent"))
    }

    @Test fun otherBills() {
        fun t(b: Budget.Bill, n: Int = 4) = plans(Budget.Book(listOf(b)), 900.0).take(n).takes(b.name)
        assertEquals("70 70 70 70", t(Budget.Bill("Travel", 35.0, Budget.Every.WEEK))); assertEquals("70 0 70 70", t(Budget.Bill("Travel", 35.0, Budget.Every.WEEK, forced = mapOf(endDec.plusDays(14) to false))))
        // A monthly one left out is made up next time; a yearly one's spread over the year.
        assertEquals("0 24 12 12", t(Budget.Bill("Phone", 26.0, Budget.Every.MONTH, forced = mapOf(endDec to false)))); assertEquals("10 10 10 10", t(Budget.Bill("Insurance", 260.0, Budget.Every.YEAR)))
        // One-offs: shared up to the day; before the next payday it's out of the money you've got, so only a warning.
        assertEquals("60 60 0 0", t(Budget.Bill("Dentist", 120.0, Budget.Every.ONCE, on = LocalDate.of(2027, 1, 20), since = today)))
        val soon = plans(Budget.Book(listOf(Budget.Bill("MOT", 50.0, Budget.Every.ONCE, on = LocalDate.of(2026, 12, 30), since = today))), 900.0)
        assertEquals("0 0 0 0", soon.take(4).takes("MOT")); assertTrue(soon[0].tips.any { "before payday: MOT £50" in it.text })
        // Starting, stopping and going up.
        assertEquals("0 12 12 12", t(Budget.Bill("Gym", 26.0, Budget.Every.MONTH, start = LocalDate.of(2027, 1, 20)))); assertEquals("12 12 0 0", t(Budget.Bill("Gym", 26.0, Budget.Every.MONTH, end = LocalDate.of(2027, 1, 20))))
        assertEquals("12 12 12 24", t(Budget.Bill("Gym", 26.0, Budget.Every.MONTH, later = LocalDate.of(2027, 2, 1) to 52.0)))
    }

    @Test fun oneByOne() {
        val b = book.copy(pays = mapOf(endDec.plusDays(14) to 300.0), pots = listOf(Budget.Pot("Food", 120.0), Budget.Pot("Going out", null, mapOf(endDec to 200.0))))
        val all = plans(b, 1000.0, listOf(goal))
        assertEquals("1000 300 1000", all.take(3).joinToString(" ") { "${it.pay!!.toInt()}" })
        assertEquals(200.0, all[0].shares.first { it.name == "Going out" }.amount, 0.0); assertFalse(all[1].shares.any { it.name == "Going out" && it.mine })
        // Savings carry on being shared out payday by payday, and an extra one lowers the rest.
        assertEquals("143 143 143 143 143 143 142", all.joinToString(" ") { "${it.savings.toInt()}" })
        assertEquals("243 127 126 126 126 126 126", plans(book, 1000.0, listOf(goal.boosted(fri, 100.0))).joinToString(" ") { "${it.savings.toInt()}" })
        // The short one's seen coming, with how much to keep back.
        assertEquals(-155.0, all[1].free!!, 0.0); assertTrue(all[0].tips.any { "Fri 15 Jan is £155 short" in it.text && "Keep £155 back" in it.text }); assertTrue(all[1].tips[0].text, "back from Fri 1 Jan" in all[1].tips[0].text)
    }

    @Test fun livingOnIt() {
        val on = LocalDate.of(2027, 1, 5)
        fun at(d: LocalDate, v: Double, w: String) = Spending.Item(d.atTime(13, 0).atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli(), v, w, Spending.categoryOf(w))
        // Four days in: still that payday's plan, with what's gone off it. Before the plan began, it opens on the next one.
        val p = plans(book, 1000.0, listOf(goal.answered(fri, 143.0)), on, items = listOf(at(fri, 100.0, "groceries"), at(on, 45.0, "cinema"), at(today, 80.0, "lunch"))).first()
        assertEquals(fri, p.payday); assertTrue(p.now); assertEquals(143.0, p.savings, 0.0); assertEquals(145.0, p.spent, 0.0); assertEquals(400.0, p.left!!, 0.0)
        assertEquals(100.0, p.shares.first { it.name == "Food" }.spent, 0.0); assertEquals(LocalDate.of(2027, 1, 15), plans(book.copy(since = on), 1000.0, on = on).first().payday)
        // Not said whether the savings went in: asked, and kept aside meanwhile. Missed: it's there to spend.
        val q = plans(book, 1000.0, listOf(goal), on).first()
        assertEquals(143.0, q.savings, 0.0); assertTrue(q.tips.any { it.say == "I've put it aside" }); assertEquals(0.0, plans(book, 1000.0, listOf(goal.answered(fri, 0.0)), on).first().savings, 0.0)
        // On payday itself, and the day after a payday that came early.
        assertEquals(fri, plans(book, 1000.0, on = fri).first().payday); assertEquals("2026-12-31 2027-01-15", plans(book, 1000.0, on = fri, s = early).take(2).joinToString(" ") { it.payday.toString() })
        assertTrue(plans(book, 300.0, on = on, items = listOf(at(fri, 400.0, "groceries"))).first().tips.isNotEmpty())
    }

    @Test fun suggests() {
        fun tips(pay: Double?, b: Budget.Book = book, g: List<Savings.Goal> = listOf(goal), usual: (String) -> Double? = { null }) = plans(b, pay, g, usual = usual).first().tips
        // Short: by how much, and the later date that fixes it really does.
        val short = tips(400.0)
        assertTrue(short[0].text, "£55 more" in short[0].text); assertNotNull(short[1].say)
        val d = LocalDate.parse(Quick.parse(short[1].say!!, today.atTime(12, 0))!!.args.getString("by"))
        assertTrue(plans(book, 400.0, listOf(goal.aiming(goal.amount, d, "", today))).first().free!! >= 0)
        // Rent lands between this payday and the next: its even share isn't enough on its own. Not once it's paid, or when it follows your paydays.
        assertTrue(tips(1000.0).any { "Rent (£650, 1 Jan)" in it.text && "Keep back £350 more" in it.text }); assertTrue(tips(1000.0, Budget.Book(listOf(rent.copy(day = 30)))).any { "before payday: Rent" in it.text })
        listOf(rent.copy(paid = setOf(endDec)), rent.copy(parts = 2)).forEach { r -> assertFalse(tips(1000.0, Budget.Book(listOf(r))).any { "Keep back £" in it.text }) }
        assertTrue(tips(null).any { "take home" in it.text }); assertTrue(tips(1000.0, Budget.Book()).any { "Add your bills" in it.text })
        assertTrue(tips(1000.0, usual = { if (it == "Going out") 200.0 else null }).any { "usually spend about £200" in it.text })
        assertTrue(tips(1000.0, g = emptyList()).any { "You could save" in it.text })
        val faster = tips(1000.0).first { "more a payday" in it.text }
        assertTrue(LocalDate.parse(Quick.parse(faster.say!!, today.atTime(12, 0))!!.args.getString("by")).isBefore(goal.by))
        // A payday with no rent: what to do with the extra, and saying so does it.
        val free = Budget.outlook(Budget.Book(listOf(rent.copy(day = null, parts = 2))), { 900.0 to "x" }, listOf(goal), today, early).first().tips.first { "No rent" in it.text }
        val c = Quick.parse(free.say!!, today.atTime(12, 0))!!
        assertEquals("savings_goal 160.0 2026-12-31", "${c.tool} ${c.args.get("extra")} ${c.args.get("on")}")
        assertTrue(tips(1000.0).size <= 5)
    }

    @Test fun billDays() {
        val feb = Budget.due(listOf(Budget.Bill("Rent", 1.0, Budget.Every.MONTH, 31)), LocalDate.of(2027, 2, 1), LocalDate.of(2027, 4, 1)).map { it.first.toString() }
        assertEquals(listOf("2027-02-28", "2027-03-31"), feb)
        val full = Budget.Book(listOf(rent.copy(parts = 2, last = true, start = today, end = fri, later = fri to 700.0, forced = mapOf(fri to false), paid = setOf(today)), Budget.Bill("MOT", 50.0, Budget.Every.ONCE, on = fri, since = today)), listOf(Budget.Pot("Fun", null, mapOf(fri to 20.0))), null, mapOf(fri to 5.0), today)
        assertEquals(full, Budget.parse(Budget.format(full)))
        // As 2.9 kept it.
        assertEquals(book, Budget.parse("""{"pay":null,"bills":[{"n":"Rent","a":650,"e":"MONTH","d":1},{"n":"Phone","a":26,"e":"MONTH","d":0}],"pots":[]}"""))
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
            val v = c.args.get(k); if (v is org.json.JSONArray) k + "=" + v.getJSONObject(0).let { o -> (if (k == "one_payday") listOf("name", "payday", "what", "amount") else if (o.has("paydays_a_month")) listOf("name", "-", "paydays_a_month") else listOf("name", "amount", "every", "day")).mapNotNull { if (it == "-") "" else o.opt(it)?.toString() }.joinToString("/") } else "$k=$v" } }?.trim()
        mapOf("My rent is £600 a month on the 1st" to "money_plan bills=rent/600.0/month/1", "phone bill is £20 a month" to "money_plan bills=phone/20.0/month", "spotify £11.99 monthly" to "money_plan bills=spotify/11.99/month",
            "I pay £600 a month for rent" to "money_plan bills=rent/600.0/month", "I want to spend £60 a week on food" to "money_plan spending=food/60.0/week", "I spend £40 a week on going out" to "money_plan spending=going out/40.0/week",
            "I get about £900 a payday" to "money_plan pay=900.0", "How much can I spend?" to "money_plan", "how much can I spend on food?" to "money_plan", "help me plan my money" to "money_plan", "show my budget" to "money_plan",
            "I'm not paying rent this payday" to "money_plan one_payday=rent/this/skip", "I will not pay rent with my 31st dec payday" to "money_plan one_payday=rent/2026-12-31/skip", "I won't pay rent from the 31 December payday" to "money_plan one_payday=rent/2026-12-31/skip", "not paying the gym next payday" to "money_plan one_payday=gym/next/skip",
            "I pay rent in two halves" to "money_plan bills=rent//2", "rent comes out of two paydays a month" to "money_plan bills=rent//2", "rent comes out of my last payday of the month" to "money_plan bills=rent//1", "I've paid my rent" to "money_plan one_payday=rent/this/paid",
            "Rent comes out of my 15th and 29th January paydays" to "money_plan one_payday=rent/2027-01-15/use", "I'm getting £700 this payday" to "money_plan one_payday=pay/this/amount/700.0", "I'm getting £200 extra next payday" to "money_plan one_payday=pay/next/extra/200.0",
            "Put £150 extra into my savings on 31 December 2026" to "savings_goal extra=150.0 on=2026-12-31", "put £50 extra into japan next payday" to "savings_goal extra=50.0 for=japan", "Catch up over 2 paydays" to "savings_goal catch_up=2", "catch up next payday" to "savings_goal catch_up=1", "Catch up on japan over 3 paydays" to "savings_goal catch_up=3 for=japan", "Spread my savings out" to "savings_goal catch_up=0",
            "How do I catch up?" to "savings_goal", "how much extra should I put away?" to "savings_goal", "Finish my savings by 9 April 2027" to "savings_goal by=2027-04-09").forEach { (s, want) -> assertEquals(s, want, p(s)) }
        listOf("I get paid £900 a month", "my pay is £900 a month", "I want to save £50 a month", "I earn £18 a week", "I spent £12 on lunch", "I'm not working next payday", "I'm not paying for lunch", "I've paid Sam", "I paid £20 for lunch", "is my rent £600 a month?").forEach { s -> assertFalse("$s -> ${p(s)}", p(s).orEmpty().startsWith("money_plan")) }
    }
}
