package com.eldablos.crimson

import com.eldablos.crimson.alarm.Alarms
import com.eldablos.crimson.core.Pay
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime

class FoldersTest {
    // The owner's own folders.
    private val folders = listOf(
        NewApps.Folder(1, "MAIN", listOf("com.whatsapp", "com.spotify.music")),
        NewApps.Folder(2, "APPS", listOf("com.ubercab")),
        NewApps.Folder(3, "AI", listOf("com.openai.chatgpt")),
        NewApps.Folder(4, "WORK", listOf("com.nory.app")),
        NewApps.Folder(5, "SAMSUNG", listOf("com.sec.android.gallery3d")),
        NewApps.Folder(6, "GOOGLE", listOf("com.google.android.gm")),
    )

    private fun best(pkg: String, label: String) = NewApps.rank(pkg, label, folders).first().name

    @Test
    fun aNewAppIsOfferedTheFolderThatSuitsIt() {
        assertEquals("AI", best("com.anthropic.claude", "Claude"))
        // Gemini is a Google app, but it's AI first.
        assertEquals("AI", best("com.google.android.apps.bard", "Gemini"))
        assertEquals("GOOGLE", best("com.google.android.apps.maps", "Maps"))
        assertEquals("SAMSUNG", best("com.samsung.android.app.notes", "Samsung Notes"))
        assertEquals("WORK", best("com.Slack", "Slack"))
        assertEquals("APPS", best("com.ubercab.eats", "Uber Eats"))
        assertEquals("MAIN", best("com.spotify.lite", "Spotify Lite"))
        assertEquals("APPS", best("uk.co.tesco.grocery", "Tesco"))
        // "ai" only as a word: not Air, Mail or Claim.
        assertEquals("APPS", best("com.airbnb.android", "Airbnb"))
        assertEquals(folders.size, NewApps.rank("x.y", "Z", folders).size)
    }

    @Test
    fun addingToAFolderKeepsItsGapsUntilItsFull() {
        assertEquals(listOf("a", null, "b", "c"), StripStore.placed(listOf("a", null, "b"), "c"))
        assertEquals(listOf("a", null, "b"), StripStore.placed(listOf("a", null, "b"), "b"))
        val full = List(StripStore.MAX_SPOTS) { if (it == 4) null else "app$it" }
        assertEquals("new", StripStore.placed(full, "new")!![4])
        assertNull(StripStore.placed(List<String?>(StripStore.MAX_SPOTS) { "app$it" }, "new"))
    }

    @Test
    fun everyFolderEndsInAPlus() {
        assertEquals(listOf(listOf("a", "+")), StripStore.rows(listOf("a"), 2, "+"))
        // Full last row: one of its own.
        assertEquals(listOf(listOf("a", "b"), listOf("+")), StripStore.rows(listOf("a", "b"), 2, "+"))
        // Spots of apps since uninstalled don't push it away; an empty folder has its own message.
        assertEquals(listOf(listOf("a", null), listOf("b", "+")), StripStore.rows(listOf("a", null, "b", null, null), 2, "+"))
        assertEquals(emptyList<List<String?>>(), StripStore.rows(listOf<String?>(null), 2, "+"))
        // Only a folder with no room at all goes without.
        val full = List(StripStore.MAX_SPOTS) { "app$it" }
        assertEquals(full, StripStore.rows(full, 6, "+").flatten())
        assertEquals("+", StripStore.rows(full.map { if (it == "app4") null else it }, 6, "+").last().last())
    }

    @Test
    fun threeAlarmsEveryFiveMinutesAreThreeAlarms() {
        val now = LocalDateTime.of(2026, 12, 28, 8, 50)
        val nine = LocalDateTime.of(2026, 12, 28, 9, 5)
        assertEquals(listOf(nine, nine.plusMinutes(5), nine.plusMinutes(10)), Alarms.series(nine, 3, 5, now))
        // Ones already gone are left out, midnight is crossed, and a silly number is capped.
        assertEquals(1, Alarms.series(nine, 3, 5, nine.plusMinutes(7)).size)
        assertEquals(LocalDateTime.of(2026, 12, 29, 0, 20), Alarms.series(LocalDateTime.of(2026, 12, 28, 23, 50), 2, 30, now).last())
        assertEquals(Alarms.MAX_SERIES, Alarms.series(nine, 500, 5, now).size)
    }

    @Test
    fun aFortnightOverTwoMonthsNamesBoth() {
        assertEquals("28 Dec – 10 Jan", Pay.range(LocalDate.of(2026, 12, 28), LocalDate.of(2027, 1, 10)))
        assertEquals("5–18 Oct", Pay.range(LocalDate.of(2026, 10, 5), LocalDate.of(2026, 10, 18)))
    }
}
