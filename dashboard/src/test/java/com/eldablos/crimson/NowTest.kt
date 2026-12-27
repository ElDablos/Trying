package com.eldablos.crimson

import com.eldablos.crimson.money.Now
import com.eldablos.crimson.money.Now.Kind
import com.eldablos.crimson.core.Holiday
import com.eldablos.crimson.core.Checkup
import com.eldablos.crimson.core.Shifts
import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime

class NowTest {
    private val day = LocalDate.of(2026, 3, 10)
    private fun s(a: Int, b: Int) = Shifts.Shift(LocalTime.of(a, 0), LocalTime.of(b, 0), "SHIFT")
    private val rota = mapOf(day to s(9, 17), day.plusDays(1) to s(18, 2))
    private fun at(h: Int, m: Int = 0, d: LocalDate = day, clocked: LocalDateTime? = null, worked: Set<LocalDate> = emptySet(), pay: LocalDate = day.plusDays(9)) =
        Now.moment(rota, worked, clocked, 45, pay, d.atTime(h, m))

    @Test fun theDayInOrder() {
        assertEquals(Kind.NEXT, at(3).kind)
        assertEquals(Kind.LEAVE, at(7).kind)
        assertEquals(day.atTime(8, 15), at(7).until)
        assertEquals(Kind.STARTS, at(8, 15).kind)
        assertEquals(Kind.WORKING, at(9).kind)
        // Clocked out early: that shift's done, and the evening is about tomorrow.
        assertEquals(Kind.NEXT, at(16, worked = setOf(day)).kind)
        assertEquals(Kind.TOMORROW, at(17).kind)
    }

    @Test fun clockedInWins() {
        val m = at(18, clocked = day.atTime(8, 50))
        assertEquals(Kind.WORKING, m.kind)
        assertNull(m.until)
        // Forgotten since yesterday: not still at work.
        assertNotEquals(Kind.WORKING, at(17, clocked = day.minusDays(1).atTime(9, 0)).kind)
    }

    @Test fun overnightPaydayAndNothing() {
        assertEquals(day.plusDays(2).atTime(2, 0), at(1, d = day.plusDays(2)).until)
        assertEquals(Kind.PAYDAY, at(12, d = day.plusDays(5), pay = day.plusDays(5)).kind)
        assertEquals(Kind.FREE, at(12, d = day.plusDays(5)).kind)
    }

    @Test fun holiday() {
        val a = Holiday.Span(day, day.plusDays(9))
        assertEquals(10, a.days); assertTrue(day.plusDays(9) in a); assertFalse(a.back in a)
        assertEquals("$day=${day.plusDays(9)}", Holiday.format(Holiday.parse(Holiday.format(listOf(a)) + ";junk")))
        // New dates correct the old ones; coming back early keeps the days already taken.
        assertEquals(listOf(day.plusDays(4)), Holiday.with(listOf(a), Holiday.Span(day, day.plusDays(4))).map { it.to })
        assertEquals(listOf(day.plusDays(2)), Holiday.without(listOf(a), day.plusDays(3), a.to).map { it.to })
        assertEquals(2, Holiday.without(listOf(a), day.plusDays(3), day.plusDays(4)).size)
        assertEquals(Kind.HOLIDAY, Now.moment(emptyMap(), emptySet(), null, 45, day.plusDays(9), day.atTime(9, 0), a.back).kind)
        assertEquals(Kind.PAYDAY, Now.moment(emptyMap(), emptySet(), null, 45, day, day.atTime(9, 0), a.back).kind)
    }

    @Test fun checkup() {
        val now = 1_800_000_000_000L
        val d = 86_400_000L
        fun app(n: String, used: Long, installed: Long = now - 300 * d, system: Boolean = false, mb: Long = 100) = Checkup.App(n, n, mb * 1_000_000, used, 0, installed, system)
        val apps = listOf(app("Old", now - 90 * d), app("Never", 0, mb = 900), app("New", 0, installed = now - 3 * d), app("Daily", now - d), app("Samsung", 0, system = true))
        assertEquals(listOf("Never", "Old"), Checkup.unused(apps, now).map { it.label })
        val r = Checkup.Report(80, false, 30f, "good", 5_000_000_000, 256_000_000_000, 1, 1, d, apps, true, true, emptyList(), "2.7")
        assertEquals(1, Checkup.advice(r, now).size)
        assertTrue(Checkup.text(r, now).contains("Never (900 MB)"))
    }
}
