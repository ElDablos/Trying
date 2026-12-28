package com.eldablos.crimson.core

import com.eldablos.crimson.assistant.NoryShots
import com.eldablos.crimson.assistant.Quick
import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime

class SavingsTest {
    private val setup = Pay.Setup(13.0, 2.0, "1257L", 5.0, true, 26, LocalDate.of(2026, 10, 5))
    private val today = LocalDate.of(2026, 12, 28)
    private val by = LocalDate.of(2027, 3, 12)

    @Test fun sharesItOut() {
        val days = Savings.paydays(today, by, setup)
        assertTrue(days.all { it.dayOfWeek.value == 5 && !it.isBefore(today) && !it.isAfter(by) })
        days.zipWithNext { a, b -> assertEquals(a.plusDays(14), b) }
        var g = Savings.Goal(500.0, by)
        var n = Savings.next(g, today, setup)!!
        assertEquals(days.size, n.paydays)
        assertEquals(kotlin.math.ceil(500.0 / days.size), n.put, 0.0)
        // One skipped: the rest go up. Everything put aside: it lands on the goal exactly, never over.
        g = g.answered(n.payday, 0.0)
        assertTrue(Savings.next(g, today, setup)!!.put > n.put)
        while (true) { n = Savings.next(g, today, setup) ?: break; g = g.answered(n.payday, n.put) }
        assertEquals(500.0, g.saved, 0.0); assertTrue(g.done)
        // A payday gone by without an answer is spread too.
        assertEquals(days.size - 1, Savings.next(Savings.Goal(500.0, by), days[0].plusDays(1), setup)!!.paydays)
        assertNull(Savings.next(Savings.Goal(500.0, by), by.plusDays(1), setup))
    }

    @Test fun several() {
        val a = Savings.Goal(1000.0, LocalDate.of(2027, 3, 31)); val b = Savings.Goal(300.0, by, "Japan")
        assertEquals(1, Savings.find(listOf(a, b), "japan ")); assertEquals(0, Savings.find(listOf(a, b), "")); assertEquals(-1, Savings.find(listOf(a, b), "car"))
        val due = Savings.due(listOf(a, b), today, setup)!!
        assertEquals(2, due.parts.size); assertEquals(due.parts.sumOf { it.second.put }, due.put, 0.0)
        // One answered already: only the other's share is left for that payday.
        assertEquals(listOf(b), Savings.due(listOf(a.answered(due.payday, 143.0), b), today, setup)!!.parts.map { it.first })
        assertNull(Savings.due(emptyList(), today, setup))
        // Money out never takes it below nothing.
        assertEquals(0.0, a.put(40.0, today).put(-100.0, today).saved, 0.0); assertEquals(4, a.put(40.0, today).percent)
    }

    @Test fun lifeHappens() {
        val fri = LocalDate.of(2027, 1, 1); val end = LocalDate.of(2026, 12, 27)
        val g = Savings.Goal(1000.0, LocalDate.of(2027, 3, 31), since = today)
        assertEquals(143.0, Savings.next(g, today, setup)!!.put, 0.0)
        // Nothing on 1 Jan, whether said or not: the rest goes up, the same either way. Paydays before the goal aren't missed.
        val later = fri.plusDays(3)
        assertEquals(listOf(fri), Savings.missed(g, later, setup)); assertEquals(emptyList<LocalDate>(), Savings.missed(g, today, setup))
        assertEquals(167.0, Savings.next(g, later, setup)!!.put, 0.0); assertEquals(167.0, Savings.next(g.answered(fri, 0.0), later, setup)!!.put, 0.0)
        assertEquals(143.0, Savings.shareOn(g, fri, setup), 0.0)
        // Moved in late: back to where it was. Put in twice on one day adds up; a payday part paid is answered.
        val late = g.answered(fri, 0.0).put(143.0, later)
        assertEquals(143.0, Savings.next(late, later, setup)!!.put, 0.0); assertEquals(163.0, late.put(20.0, later).saved, 0.0)
        assertEquals(fri.plusDays(14), Savings.next(g.put(40.0, fri), fri, setup)!!.payday)
        // Taking some out on payday doesn't answer it; the count can be put right.
        assertEquals(fri, Savings.next(late.without(fri).put(-43.0, fri), fri, setup)!!.payday)
        assertEquals(200.0, late.holding(200.0).saved, 0.0)
        // Keeping the old share takes a payday more.
        assertEquals(LocalDate.of(2027, 4, 9), Savings.dateFor(g, 143.0, later, setup))
        // A payday moved a day early: just that one.
        val s = Pay.Setup(13.0, 2.0, "1257L", 5.0, true, 26, LocalDate.of(2026, 10, 5), moved = mapOf(end to LocalDate.of(2026, 12, 31)))
        assertEquals(listOf(LocalDate.of(2026, 12, 31), fri.plusDays(14)), Savings.paydays(today, fri.plusDays(20), s))
        assertEquals(LocalDate.of(2027, 1, 10), Pay.nextPaid(fri, s).second)
        // Paid Thu 31 Dec; from then on it's Fridays again by itself: 15 Jan, 29 Jan, 12 Feb.
        assertEquals(listOf("2026-12-31", "2027-01-15", "2027-01-29", "2027-02-12"), Savings.paydays(today, LocalDate.of(2027, 2, 20), s).map { it.toString() })
        assertEquals(LocalDate.of(2026, 12, 31), Pay.payday(Pay.nextPaid(LocalDate.of(2026, 12, 31), s).second, s)); assertEquals(LocalDate.of(2027, 1, 15), Pay.payday(Pay.nextPaid(fri, s).second, s))
        assertEquals(end, Pay.periodPaidNear(LocalDate.of(2026, 12, 31), setup)); assertEquals(end, Pay.periodPaidNear(LocalDate.of(2027, 1, 4), setup))
        assertEquals(50.0, g.put(50.0, fri).rekeyed(fri, today).answers[today]!!, 0.0)
        assertEquals(g.since, Savings.parse(Savings.format(g))!!.since)
    }

    @Test fun moneyTalk() {
        val now = LocalDateTime.of(2026, 12, 29, 12, 0)
        fun p(s: String) = (com.eldablos.crimson.assistant.ShiftTalk.parse(s, emptyMap(), now) ?: Quick.parse(s, now))?.let { c -> c.tool + " " + c.args.keys().asSequence().sorted().joinToString(" ") { "$it=${c.args.get(it)}" } }?.trim()
        mapOf("I put £40 aside" to "savings_goal add=40.0 on=2026-12-29", "I moved £50 into my savings pot yesterday" to "savings_goal add=50.0 on=2026-12-28",
            "I've just moved 50 to the savings pot" to "savings_goal add=50.0 on=2026-12-29", "saved £20 on Friday" to "savings_goal add=20.0 on=2026-12-25", "put £30 towards the Japan pot" to "savings_goal add=30.0 for=japan on=2026-12-29",
            "I took £20 out of my savings" to "savings_goal add=-20.0 on=2026-12-29", "I didn't put any money aside this week" to "savings_goal missed=last", "I missed my savings last payday" to "savings_goal missed=last",
            "I can't save anything this payday" to "savings_goal missed=next", "skip my savings next payday" to "savings_goal missed=next", "I forgot to put money aside" to "savings_goal missed=last", "recalculate my savings" to "savings_goal",
            "I've put it aside" to "savings_goal on=2026-12-29 share=true", "I've got £200 saved so far" to "savings_goal saved=200.0",
            "We're getting paid a day early this year because of the new year" to "move_payday days=-1", "My company will pay us a day early because of the new year" to "move_payday days=-1", "we get paid a day early this time, just a one off" to "move_payday days=-1",
            "payday is on Thursday, it's a one off" to "move_payday to=2026-12-31", "I'm getting paid a day early" to "move_payday days=-1", "payday is a day late" to "move_payday days=1",
            "This year we get paid a day early because of new year" to "move_payday days=-1", "payday is Thursday this time" to "move_payday to=2026-12-31", "move my payday to Thursday" to "move_payday to=2026-12-31",
            "move my payday to 31 December" to "move_payday to=2026-12-31", "we get paid on Thursday instead" to "move_payday to=2026-12-31", "payday is back to normal" to "move_payday usual=true").forEach { (s, want) -> assertEquals(s, want, p(s)) }
        // Not about savings or payday: left alone.
        listOf("I missed my shift", "I paid £20 for lunch", "I put £40 in", "I forgot to save the file", "I didn't get paid", "am I getting paid a day early?", "I haven't been paid", "I moved £50 to Sam", "we get paid on Thursdays", "I skipped lunch", "when is payday")
            .forEach { s -> assertFalse("$s -> ${p(s)}", p(s).orEmpty().let { it.startsWith("savings_goal") || it.startsWith("move_payday") }) }
    }

    @Test fun keptAsWritten() {
        val g = Savings.parse(Savings.format(Savings.Goal(500.0, by, "Japan | trip", mapOf(today to 83.0), 12.5)))!!
        assertEquals("500.0 2027-03-12 Japan / trip 95.5", "${g.amount} ${g.by} ${g.name} ${g.saved}")
        assertNull(Savings.parse("rubbish")); assertNull(Savings.parse(null))
    }

    @Test fun asked() {
        fun p(s: String) = Quick.parse(s, LocalDateTime.of(2026, 12, 28, 12, 0))?.takeIf { it.tool == "savings_goal" }?.args?.let { "${it.opt("amount")} ${it.opt("by")} ${it.opt("for")} ${it.opt("clear")}" }
        assertEquals("500 2027-03-12 null null", p("I want to save £500 by 12 March"))
        assertEquals("1200 2027-06-01 holiday null", p("save 1,200 for my holiday by the 1st of June"))
        assertEquals("null null null null", p("How's my savings goal going?"))
        assertEquals("null null null true", p("cancel my savings goal"))
        listOf("save £500 by summer", "save this file by friday", "I want to save money").forEach { assertNull(it, p(it)) }
    }

    @Test fun payslipDownloads() {
        listOf("payslip-Fortnightly (2).pdf", "payslip-Fortnightly.pdf", "Payslip.PDF", "payslip.pdf", "payslip (1).pdf", "payslip-Monthly.pdf", "Payslip December 2026.pdf", "Fortnightly payslip.pdf", "MyPayslip_14-27 Dec.pdf", "pay slip.pdf").forEach { assertTrue(it, NoryShots.isPayslip(it)) }
        listOf("payslip.jpg", "VYCcU_www.autobusubilietai.lt_bilietas.pdf", "Crimson-2.7.apk").forEach { assertFalse(it, NoryShots.isPayslip(it)) }
    }

    @Test fun noryScreenshots() {
        listOf("Screenshot_20261228_101500_Nory.jpg", "Screenshot_20261228_101500_Nory Team.jpg", "Screenshot_20261228-101500_nory.png").forEach { assertTrue(it, NoryShots.isNory(it)) }
        listOf("Screenshot_20261228_101500_WhatsApp.jpg", "Nory logo.png", "IMG_2026_Nory.jpg", "Screenshot_20261228_101500_Memory.jpg", "Screenshot.png").forEach { assertFalse(it, NoryShots.isNory(it)) }
    }
}
