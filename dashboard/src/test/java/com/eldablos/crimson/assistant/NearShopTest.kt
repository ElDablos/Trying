package com.eldablos.crimson.assistant

import com.eldablos.crimson.Place
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId

class NearShopTest {
    private val t = LocalDateTime.of(2027, 1, 5, 12, 0)
    /** Metres east of a point in Porto. */
    private fun m(e: Int) = Place("", 41.15, -8.61 + e / 83_800.0)
    private fun rem(at: LocalDateTime, near: String? = NearShop.ANY, repeat: String = "none") = Reminders.Reminder(1, "Food shopping", at.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(), repeat, null, near)

    @Test fun whatShop() {
        for (s in listOf("any", "a shop", "the nearest supermarket", "food shop", "any food shop", "")) assertEquals(s, NearShop.ANY, NearShop.wanted(s))
        assertEquals("lidl", NearShop.wanted("a Lidl store"))
        assertEquals("Lidl", NearShop.called("lidl"))
        assertEquals("m&s", NearShop.wanted("M&S"))
        val q = NearShop.query("m&s\"];x", Place("", 41.1579, -8.6291))
        assertTrue(q, q.contains("41.16,-8.63") && q.contains("[name~\"m.s...x\",i]"))
    }

    @Test fun fallbackTimes() {
        assertEquals(t.withHour(20), NearShop.fallback(t))
        assertEquals(t.withHour(21).withMinute(10), NearShop.fallback(t.withHour(19).withMinute(10)))
        assertEquals(t.plusDays(1).withHour(20), NearShop.fallback(t.withHour(22)))
    }

    @Test fun watchedOnlyOnItsDayUntilItsTime() {
        assertTrue(NearShop.live(rem(t.withHour(20)), t))
        assertFalse(NearShop.live(rem(t.withHour(20)), t.withHour(21)))
        assertFalse(NearShop.live(rem(t.plusDays(1)), t))
        assertFalse(NearShop.live(rem(t.withHour(20)), t.withHour(5)))
        assertFalse(NearShop.live(rem(t.withHour(20), null), t))
        assertFalse(NearShop.live(rem(t.withHour(20), repeat = "rung"), t))
        assertEquals("near a food shop, or today at 20:00", Reminders.describe(rem(t.withHour(20)), t))
    }

    @Test fun ringsOnWalkingUpToAShopOnce() {
        val w = NearShop.Watch(listOf(NearShop.Shop("Corner shop", m(0)), NearShop.Shop("Lidl", m(1500))))
        // Lives beside the first: starting there, wandering about at home, isn't "passing a shop"
        assertNull(w.at(m(40), 20f)); assertNull(w.at(m(10), 20f)); assertNull(w.at(m(200), 20f))
        assertNull(w.at(m(700), 20f))
        assertNull("a poor reading", w.at(m(1450), 900f))
        assertNull("on the bus", w.at(m(1450), 20f, 14f))
        val hit = w.at(m(1400), 20f, 1.4f)!!
        assertEquals("Lidl", hit.first.name)
        assertEquals(100, hit.second, 5)
        assertNotNull("back home after being away", w.at(m(60), 20f))
        // The area looked up afresh: a shop come up to right then still counts
        assertNotNull(NearShop.Watch(w.shops, w).at(m(1500), 20f))
        assertNull(NearShop.Watch(w.shops).at(m(1500), 20f))
    }

    private fun assertEquals(a: Int, b: Int, within: Int) = assertTrue("$b", kotlin.math.abs(a - b) <= within)

    @Test fun looksLessOftenFarAway() {
        val w = NearShop.Watch(listOf(NearShop.Shop("Lidl", m(0))))
        assertEquals(20L, w.wait(m(300)))
        assertEquals(240L, w.wait(m(9000)))
        assertEquals(240L, NearShop.Watch(emptyList()).wait(m(0)))
    }

    @Test fun shopsFromTheMap() {
        val l = NearShop.parse("""{"elements":[{"type":"node","lat":41.1,"lon":-8.6,"tags":{"name":"Lidl"}},{"type":"way","center":{"lat":41.2,"lon":-8.7},"tags":{"brand":"Aldi"}},{"type":"way","tags":{}},{"type":"node","lat":1,"lon":1}]}""")
        assertEquals(listOf("Lidl", "Aldi", "A food shop"), l.map { it.name })
        assertEquals(41.2, l[1].at.lat, 0.0)
    }

    @Test fun shoppingReminders() {
        for (s in listOf("Do the food shopping", "go to Lidl", "groceries")) assertTrue(s, Reminders.aboutShopping(s))
        for (s in listOf("Call the workshop", "take the bins out")) assertFalse(s, Reminders.aboutShopping(s))
    }
}
