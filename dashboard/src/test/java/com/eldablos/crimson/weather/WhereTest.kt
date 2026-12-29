package com.eldablos.crimson.weather

import com.eldablos.crimson.Forecast
import com.eldablos.crimson.Place
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class WhereTest {
    private val london = Place("London, United Kingdom", 51.51, -0.13)
    private val town = Place("Porto, Portugal", 41.15, -8.61)

    @Test fun distances() {
        assertEquals(1320.0, Where.km(london, town), 60.0)
        assertEquals(0.0, Where.km(town, town), .001)
    }

    @Test fun oldOrVagueReadingsDontCount() {
        assertTrue(Where.usable(5_000, 2_000f))
        assertFalse("from the last town", Where.usable(3_600_000, 10f))
        assertFalse(Where.usable(5_000, 40_000f))
    }

    @Test fun townFirstThenDistrict() {
        assertEquals("Porto, Portugal", Where.label(listOf(listOf(null, "Porto District", null) to "Portugal", listOf("Porto", null, null) to "Portugal")))
        assertEquals("Porto District, Portugal", Where.label(listOf(listOf("", "Porto District", null) to "Portugal")))
        assertNull(Where.label(emptyList()))
    }

    @Test fun recentsKeepEachTownOnce() {
        val l = Where.with(town, listOf(london, Place("Porto", 41.16, -8.62)))
        assertEquals(listOf(town, london), l)
        assertEquals("another London", 2, Where.with(Place("London, Canada", 42.98, -81.24), listOf(london)).size)
        assertEquals(6, Where.with(town, (1..9).map { Place("T$it", it.toDouble(), 0.0) }).size)
    }

    @Test fun forecastKeepsThePlacesOwnTime() {
        val json = """{"timezone":"Europe/Lisbon","current":{"temperature_2m":4,"weather_code":3},"hourly":{"time":[]},"daily":{"time":[]}}"""
        assertEquals("Europe/Lisbon", Forecast.parse(json, 0).zone.id)
        assertEquals(java.time.ZoneId.systemDefault(), Forecast.parse(json.replace("Europe/Lisbon", "?"), 0).zone)
    }
}
