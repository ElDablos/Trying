package com.eldablos.crimsonclean

import org.junit.Assert.*
import org.junit.Test
import kotlin.math.sin

class LooksTest {
    private val w = 256; private val h = 192
    /** A made-up photo: shapes with hard edges, moved by [dx] and lit by [light]. */
    private fun scene(seed: Int, dx: Int = 0, light: Double = 1.0) = IntArray(w * h) { i ->
        val x = i % w + dx; val y = i / w
        val v = (90 + 60 * sin(x / (17.0 + seed)) + 50 * sin(y / (11.0 + seed * 3)) + if ((x / 23 + y / 19 + seed) % 3 == 0) 45 else 0).coerceIn(0.0, 255.0) * light
        val c = v.toInt(); (255 shl 24) or (c shl 16) or ((c * (6 + seed) / 10).coerceAtMost(255) shl 8) or (c / 2)
    }
    private fun blur(px: IntArray, r: Int) = IntArray(px.size) { i ->
        val x = i % w; val y = i / w; var a = 0; var b = 0; var c = 0; var n = 0
        for (yy in maxOf(0, y - r)..minOf(h - 1, y + r)) for (xx in maxOf(0, x - r)..minOf(w - 1, x + r)) { val p = px[yy * w + xx]; a += p shr 16 and 255; b += p shr 8 and 255; c += p and 255; n++ }
        (255 shl 24) or (a / n shl 16) or (b / n shl 8) or c / n
    }
    private fun item(n: String, sec: Long = 0, fav: Boolean = false) = Item("/s/DCIM/Camera/$n.jpg", 1, 1, 1, image = true, fav = fav, taken = 1_000_000_000_000 + sec * 1000, w = 4000, h = 3000)
    private fun print(n: String, sec: Long, px: IntArray, fav: Boolean = false) = Looks.print(item(n, sec, fav), px, w, h)

    @Test fun findsShotsOfTheSameThing() {
        val a = print("a", 0, blur(scene(1), 1)); val b = print("b", 2, scene(1, 2)); val c = print("c", 4, scene(5)); val late = print("d", 4000, scene(1))
        val g = Looks.group(listOf(c, late, b, a))
        assertEquals(listOf(listOf("a.jpg", "b.jpg")), g.map { it.map { p -> p.item.name } })
        assertEquals("b.jpg", Looks.best(g[0]).item.name)
        assertEquals("a.jpg", Looks.best(listOf(print("a", 0, blur(scene(1), 1), true), b)).item.name)
    }

    @Test fun blurryAndDark() {
        assertFalse(print("a", 0, scene(1)).blurry); assertFalse("dim is not blurry", print("a", 0, scene(1, light = .4)).blurry)
        assertTrue(print("a", 0, blur(blur(blur(scene(1), 5), 5), 5)).blurry)
        // Nothing to go by isn't blurry.
        val wall = print("a", 0, IntArray(w * h) { 0xFF808080.toInt() }); assertFalse(wall.blurry); assertFalse(wall.black)
        assertTrue(print("a", 0, IntArray(w * h) { 0xFF050505.toInt() }).black)
    }
}
