package com.eldablos.crimson

import android.content.ComponentName
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ArcadeSearchTest {
    // Most played first.
    private val games = listOf("Diablo Immortal", "Minecraft", "Clash Royale", "Mario Kart", "Crossy Road", "Pokémon GO", "Alto's Odyssey", "Hades", "Chess", "Brawl Stars")
        .map { Arcade.Game(ComponentName("g.$it", "Main"), it, 0) }

    private fun find(q: String) = ArcadeSearch.find(q, games).map { it.game.label }

    @Test
    fun oneLetterShowsWordsThatStartWithIt() {
        assertEquals(listOf("Minecraft", "Mario Kart"), find("m"))
        assertEquals(listOf("Mario Kart"), find("ma"))
        assertEquals(emptyList<String>(), find("  "))
    }

    @Test
    fun anyWordAndSeveralWords() {
        assertEquals(listOf("Mario Kart"), find("kart"))
        assertEquals(listOf("Diablo Immortal"), find("IMM"))
        assertEquals(listOf("Mario Kart"), find("mario k"))
    }

    @Test
    fun initialsComeAfterRealStarts() {
        assertEquals(listOf("Crossy Road", "Clash Royale"), find("cr"))
        assertEquals(listOf("Brawl Stars"), find("bs"))
    }

    @Test
    fun accentsApostrophesAndRunTogether() {
        assertEquals(listOf("Pokémon GO"), find("pokemon"))
        assertEquals(listOf("Alto's Odyssey"), find("altos"))
        assertEquals(listOf("Clash Royale"), find("clashroyale"))
        assertEquals(listOf("Minecraft"), find("craft"))
    }

    @Test
    fun smallTyposStillFindIt() {
        assertEquals(listOf("Minecraft"), find("minecarft"))
        assertEquals(listOf("Clash Royale"), find("clahs"))
        assertEquals(listOf("Clash Royale"), find("clashroyle"))
        assertEquals(emptyList<String>(), find("zelda"))
        assertEquals(emptyList<String>(), find("xq"))
    }

    @Test
    fun marksWhatMatched() {
        val kart = ArcadeSearch.find("kart", games).single()
        assertEquals("Kart", kart.game.label.substring(kart.mark!!))
        assertNull(ArcadeSearch.find("bs", games).single().mark)
    }
}
