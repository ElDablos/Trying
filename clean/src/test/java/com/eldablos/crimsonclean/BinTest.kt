package com.eldablos.crimsonclean

import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class BinTest {
    @get:Rule val tmp = TemporaryFolder()
    private val now = 1_798_460_000_000L

    @Test fun thereAndBack() {
        val f = File(tmp.root, "Download/a b.txt").apply { parentFile!!.mkdirs(); writeText("one"); setLastModified(1_700_000_000_000) }
        val g = File(tmp.root, "Download/c.txt").apply { writeText("two") }
        val bin = Bin(tmp.root)
        assertNotNull(bin.put(f, now)); assertNotNull(bin.put(g, now)); assertNull(bin.put(File(tmp.root, "none"), now)); assertNull(bin.put(tmp.root, now))
        assertFalse(f.exists())
        // A fresh start (or a reinstall) still knows what's in it.
        val again = Bin(tmp.root); assertEquals(listOf("a b.txt", "c.txt"), again.entries().map { it.name })
        f.writeText("something new")
        val back = File(again.back(again.entries()[0])!!)
        assertEquals("a b (restored).txt", back.name); assertEquals("one", back.readText()); assertEquals(1_700_000_000_000, back.lastModified()); assertEquals("something new", f.readText())
        assertEquals(listOf("c.txt"), again.entries().map { it.name })
        // Folder gone in the meantime: made again.
        f.parentFile!!.deleteRecursively(); assertEquals(g.path, again.back(again.entries()[0])); assertEquals("two", g.readText())
    }

    @Test fun emptiesAfterThirtyDays() {
        val bin = Bin(tmp.root)
        fun put(n: String, at: Long) = bin.put(File(tmp.root, n).apply { writeText("12345") }, at)
        put("old", now - 30 * DAY); put("new", now - 29 * DAY)
        assertEquals(5, bin.expire(now)); assertEquals(listOf("new"), bin.entries().map { it.name }); assertEquals(5, bin.empty()); assertTrue(bin.entries().isEmpty())
    }
}
