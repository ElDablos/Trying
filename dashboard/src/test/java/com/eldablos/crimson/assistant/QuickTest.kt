package com.eldablos.crimson.assistant

import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDateTime

class QuickTest {
    private val now = LocalDateTime.of(2026, 3, 10, 14, 20)
    private fun p(s: String, at: LocalDateTime = now) = Quick.parse(s, at)?.let { it.tool + " " + it.args.keys().asSequence().sorted().joinToString(",") { k -> "$k=${it.args.get(k)}" } }?.trim()

    @Test fun clocking() {
        assertEquals("clock action=in", p("Clock me in"))
        assertEquals("clock action=out", p("clock out now please"))
        assertEquals("clock action=in", p("Jarvis, I'm clocking in"))
        assertEquals("set_clocked_times clock_in=08:08", p("I clocked in at 8:08 today"))
        assertEquals("set_clocked_times clock_out=13:30", p("clock me out at 13:30"))
        // Not clear, not yet, a question, another day: the AI's.
        listOf("clock out at 6", "clock me in at 16:00", "have I clocked in?", "clocked in?", "clock in yesterday at 8am", "clock me in and set an alarm for 6am", "I'm clocking in late").forEach { assertNull(it, p(it)) }
    }

    @Test fun alarms() {
        assertEquals("set_alarm time=06:30", p("Set an alarm for 6:30am"))
        assertEquals("set_alarm time=18:15", p("alarm at 18:15"))
        assertEquals("set_alarm count=3,every_minutes=5,time=06:00", p("Set three alarms from 6am every 5 minutes"))
        assertEquals("set_alarm label=Wake up,time=07:00", p("wake me up at 7"))
        assertEquals("set_alarm date=2026-03-11,label=Wake up,time=07:00", p("wake me up at 7 tomorrow", now.withHour(1)))
        listOf("set an alarm for 7:30", "alarm for 10:30", "set an alarm for my shift", "set an alarm for 6am tomorrow", "three alarms at 7 every 5 minutes", "wake me up before work", "cancel my alarm").forEach { assertNull(it, p(it)) }
    }

    @Test fun timersAndReminders() {
        assertEquals("set_timer minutes=10", p("set a 10 minute timer"))
        assertEquals("set_timer minutes=30", p("timer for half an hour"))
        assertEquals("add_reminder at=2026-03-10T14:50,text=Call Sam", p("Remind me in 30 minutes to call Sam"))
        assertEquals("add_reminder at=2026-03-10T15:20,text=Check the oven", p("remind me to check the oven in an hour"))
        assertNull(p("remind me to call Sam tomorrow"))
        assertNull(p("20 minutes"))
    }

    @Test fun openingAndAsking() {
        assertEquals("open_app name=spotify", p("Open Spotify"))
        assertEquals("get_pay", p("What's my next payslip?"))
        listOf("open my payslip file", "open spotify and play music", "why was my payslip low", "hello").forEach { assertNull(it, p(it)) }
    }

    @Test fun suggestions() {
        assertEquals("Clock me in", Suggest.match("clo", emptyList()).first())
        // What you've asked before comes first, once.
        val s = Suggest.match("wh", listOf("What time do I start Friday?", "what time do i start friday"))
        assertEquals("What time do I start Friday?", s.first())
        assertEquals(1, s.count { it.contains("friday", true) })
        assertTrue(Suggest.match("tube", emptyList()).any { "tube" in it })
        assertTrue(Suggest.match("z", emptyList()).isEmpty())
        assertTrue(Suggest.match("clock me in", emptyList()).none { it == "Clock me in" })
    }

    @Test fun holidays() {
        val now = java.time.LocalDateTime.of(2026, 12, 28, 1, 31)
        fun h(s: String) = Quick.parse(s, now)?.takeIf { it.tool == "set_holiday" }?.args?.let { listOf(it.optString("from"), it.optString("to")) }
        assertEquals(listOf("2026-12-28", "2027-01-10"), h("I am on holiday from 28 December to 10 January"))
        assertEquals(listOf("2026-12-20", "2027-01-03"), h("I'm on holiday from the 20th of Dec until Sunday 3rd January."))
        assertEquals(listOf("", "2027-01-01"), h("I'm on holiday till Friday"))
        assertEquals(listOf("2026-12-29", "2027-01-05"), h("on annual leave from tomorrow to 5/1"))
        assertEquals(listOf("2026-12-28", "2027-01-03"), h("holiday from today till the 3rd"))
        assertTrue(Quick.parse("I'm back from my holiday", now)!!.args.getBoolean("end"))
        // Left to the AI.
        listOf("I'm on holiday until I feel better", "am I on holiday until Friday?", "I'm on holiday next week", "holiday from 28 to 10 jan").forEach { assertNull(it, h(it)) }
    }
}
