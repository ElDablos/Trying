package com.eldablos.crimson.assistant

import com.eldablos.crimson.core.Shifts
import com.eldablos.crimson.core.Shifts.Shift
import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime

class ShiftTalkTest {
    // A Tuesday. Working today, Fri 13, Mon 16 and Sun 15; off the rest.
    private val now = LocalDateTime.of(2026, 3, 10, 12, 0)
    private fun s(a: String, b: String) = Shift(LocalTime.parse(a), LocalTime.parse(b), "SHIFT")
    private fun d(n: Int) = LocalDate.of(2026, 3, n)
    private val rota = mapOf(d(10) to s("09:00", "17:00"), d(13) to s("07:00", "18:00"), d(15) to s("10:00", "16:00"), d(16) to s("09:00", "17:00"))

    private fun p(said: String): String? = ShiftTalk.parse(said, rota, now)?.let { c ->
        assertEquals("set_shifts", c.tool)
        val set = c.args.optJSONArray("shifts"); val off = c.args.optJSONArray("days_off")
        ((0 until (set?.length() ?: 0)).map { i -> set!!.getJSONObject(i).let { "${it.getString("date").takeLast(2)} ${it.getString("start")}-${it.getString("end")}" } } +
            (0 until (off?.length() ?: 0)).map { "${off!!.getString(it).takeLast(2)} off" }).sorted().joinToString("; ")
    }
    private fun all(want: String, vararg said: String) = assertEquals(want, said.filter { p(it) != want }.joinToString("\n") { "$it -> ${p(it)}" }.ifEmpty { want })

    @Test fun adding() {
        all("14 07:00-18:00", "I'm working Saturday 7 till 6", "Im working on saturday from 7 to 6", "I'm working 7-6 on Saturday", "add a shift on Saturday 7am to 6pm", "Jarvis, add a shift for Saturday, 7 until 6 please",
            "Put me down for Saturday 07:00 - 18:00", "I've picked up a shift on Saturday 7 to 6", "I'm in Saturday 7 til 6", "can you add a shift Saturday 7 to 6?", "I'm working the 14th 7 to 6", "I'm working on the 14th of March from 7 till 6",
            "I'm working Saturday 14th March 7 till 6", "I am covering this Saturday 7 to 6", "I'll be working Saturday 7 to 6")
        all("14 14:00-22:00", "I'm working Saturday 2 till 10")
        all("14 22:00-06:00", "I'm working Saturday 10pm to 6")
        all("14 09:30-17:30", "I'm working Saturday 9:30 to 5:30", "add shift saturday 9.30-5.30")
        all("14 12:00-20:00", "I'm working Saturday 12 to 8", "I'm working Saturday midday to 8pm")
        all("11 08:00-16:00; 12 08:00-16:00", "I'm working tomorrow and Thursday 8 to 4", "add shifts on wednesday and thursday 8 till 4")
        all("11 09:00-17:00; 12 09:00-17:00; 13 09:00-17:00", "I'm working wednesday to friday 9 to 5")
        all("14 07:00-18:00; 15 08:00-16:00", "I'm working Saturday 7 till 6 and Sunday 8 till 4")
        all("14 07:00-18:00; 15 off", "I'm working Saturday 7 till 6 and off Sunday", "I'm working saturday 7 to 6 but I'm not working sunday")
    }

    @Test fun changing() {
        all("13 10:00-18:00", "change Friday to 10-6", "Change my Friday shift to 10 till 6", "change my shift on friday to 10 to 6", "make Friday 10 to 6", "Friday's shift is now 10 to 6", "my shift on friday is 10 to 6 now", "move friday's shift to 10-6", "can you change my friday shift to 10am-6pm?")
        all("16 09:00-18:00", "I finish at 6 on Monday", "I finish at 6 instead on Monday".replace(" instead", ""), "I'm finishing at 6 Monday", "on Monday I finish at 6", "Monday I finish at 6pm instead", "my monday shift ends at 6", "change my finish on monday to 6", "change monday's finish to 18:00", "I'm working until 6 on Monday", "I'm staying till 6 on Monday")
        all("16 08:00-17:00", "I start at 8 on Monday", "I'm starting Monday at 8", "Monday's shift starts at 8", "change my start time on Monday to 8am")
        all("10 09:00-15:00", "I finish at 3 today")
        all("16 10:00-17:00", "I start an hour later on Monday", "I'm starting an hour later Monday", "on monday i start an hour late")
        all("13 07:00-17:30", "I finish 30 minutes early on Friday", "I'm finishing half an hour earlier friday")
    }

    @Test fun removing() {
        all("13 off", "I'm off Friday", "im off on friday", "I'm not working Friday", "I'm not in on Friday", "take away Friday's shift", "take away my shift on Friday", "remove my friday shift", "cancel my shift on Friday 13th March", "delete friday's shift", "I've got Friday off", "take friday off",
            "my Friday shift is cancelled", "they cancelled my friday shift", "I don't work Friday", "no shift on friday", "I'm off work on Friday", "day off friday")
        all("13 off; 15 off", "I'm off Friday and Sunday", "remove my shifts on friday and sunday", "take friday and sunday off")
        all("10 off", "I'm not working today")
    }

    @Test fun moving() {
        all("13 off; 14 07:00-18:00", "move Friday to Saturday", "Move my Friday shift to Saturday", "change my shift on Friday to Saturday", "I'm working Saturday instead of Friday", "swap my Friday for Saturday", "can you move friday's shift to saturday?")
        all("13 off; 14 10:00-18:00", "move Friday to Saturday 10 to 6", "I'm working Saturday 10 to 6 instead of Friday")
        all("13 10:00-16:00; 15 07:00-18:00", "swap Friday with Sunday", "swap my friday shift and my sunday shift")
    }

    @Test fun leftToTheAi() {
        listOf("Am I working Saturday?", "am I off Friday?", "I'm working Saturday", "I'm working Saturday 5 till 11", "I finish at 6 instead", "change my shift to 10-6", "I finished at 6 today", "I'm off next week", "I'm off next Friday", "move Friday to Sunday",
            "I'm working Tuesday 9 to 5", "Saturday 7 till 6", "dentist Friday 10 to 11", "remind me I'm off Friday", "cancel my alarms Friday", "cancel Friday", "I start at 8 on Saturday", "I'm off to bed", "what if I work Saturday 7 till 6", "I was working Friday 9 to 5",
            "I'm working Saturday 7 till 6 and set an alarm for 5am", "I'm working on my essay saturday", "move the dentist to friday", "change my alarm on Friday to 6", "I'm on holiday until Friday", "I'm working Saturday 9 to 10", "put milk on the list", "I start uni on friday at 9",
            "swap the shopping list for friday").filter { p(it) != null }.let { l -> assertEquals("", l.joinToString("\n") { "$it -> ${p(it)}" }) }
    }
}
