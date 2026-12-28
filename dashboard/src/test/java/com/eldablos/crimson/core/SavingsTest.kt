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
        assertEquals(0.0, a.plus(40.0).plus(-100.0).saved, 0.0); assertEquals(4, a.plus(40.0).percent)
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
