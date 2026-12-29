package com.eldablos.crimsonclean

import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class SorterTest {
    @get:Rule val tmp = TemporaryFolder()
    private val now = 1_798_460_000_000L
    private val r = "/s"
    private fun f(p: String, days: Int = 100, size: Long = 5 * Judge.MB, video: Boolean = false, image: Boolean = false, fav: Boolean = false) = Item("$r/$p", size, now - days * DAY, if (video || image) 1 else 0, video, image, fav)
    private fun sort(files: List<Item>, copies: List<List<Item>> = emptyList(), folders: Set<String> = emptySet(), i: (Item) -> Installer? = { null }) = Sorter.sort(files, copies, emptyList(), folders, now, r, i)
    private fun Map<Cat, List<Group>>.names(c: Cat) = get(c).orEmpty().flatMap { it.extras }.map { it.item.name }

    @Test fun everythingInOnePlace() {
        val files = listOf(f("Download/a.apk"), f("Download/song.zip"), f("Download/film.mp4", size = 2 * Judge.GB, video = true), f("Download/new.pdf", 3), f("DCIM/Camera/v.mp4", size = 300 * Judge.MB, video = true),
            f("DCIM/Screenshots/Screenshot_1.jpg", image = true), f("DCIM/Screenshots/Screenshot_2.jpg", 5, image = true), f("Movies/x.iso", size = Judge.GB), f("Download/y.crdownload"),
            f("Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Video/Sent/v.mp4", video = true), f("Android/media/com.whatsapp/WhatsApp/Databases/msgstore.db", size = Judge.GB))
        val s = sort(files, folders = setOf("$r/Download/song"))
        assertEquals(listOf("a.apk"), s.names(Cat.APKS)); assertEquals(listOf("y.crdownload", "song.zip"), s.names(Cat.LEFTOVERS)); assertEquals(listOf("film.mp4"), s.names(Cat.DOWNLOADS))
        assertEquals(listOf("v.mp4"), s.names(Cat.VIDEOS)); assertEquals(listOf("Screenshot_1.jpg"), s.names(Cat.SHOTS)); assertEquals(listOf("x.iso"), s.names(Cat.BIG))
        assertEquals("Sent by you", s.getValue(Cat.WHATSAPP).single().title)
        // WhatsApp's own message store is never offered, and nothing's offered twice.
        val all = s.values.flatten().flatMap { it.picks }.map { it.item.path }
        assertFalse(all.any { "msgstore" in it }); assertEquals(all.size, all.toSet().size)
    }

    @Test fun onlyTicksWhatCantBeMissed() {
        val s = sort(listOf(f("Download/a.apk"), f("Download/b.apk"), f("Download/Payslip-fortnightly (2).pdf"), f("Download/menu.pdf"))) { if (it.name == "a.apk") Installer("Crimson", "3.0", true, "3.2") else Installer("Other", "1", false, null) }
        val ticked = s.values.flatten().flatMap { it.picks }.filter { it.sure }
        assertEquals(listOf("a.apk"), ticked.map { it.item.name }); assertEquals("Old version of Crimson. You have 3.2", ticked[0].note)
        assertEquals(listOf("Payslip-fortnightly (2).pdf"), s.getValue(Cat.DOWNLOADS).last().picks.map { it.item.name })
        assertTrue(Sorter.important("my_passport_scan.jpg")); assertFalse(Sorter.important("monkey.jpg"))
    }

    @Test fun keepsTheRightCopy() {
        val cam = f("DCIM/Camera/20260101.jpg", image = true); val dl = f("Download/20260101 (1).jpg", 200, image = true); val wa = f("Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Images/IMG.jpg", 300, image = true); val app = f("SomeApp/data/20260101.jpg", 400)
        assertEquals(cam, Sorter.original(listOf(dl, wa, app, cam), r))
        assertEquals(dl, Sorter.original(listOf(dl.copy(fav = true), cam), r).copy(fav = false))
        val g = sort(emptyList(), listOf(listOf(dl, wa, app, cam))).getValue(Cat.COPIES).single()
        // A copy in a chat or an app's own folder is for the owner to decide.
        assertEquals(listOf(dl), g.picks.filter { it.sure }.map { it.item }); assertEquals(cam, g.picks.single { it.best }.item)
        val paths = g.picks.map { it.item.path }
        assertFalse(Sorter.allowed(g, paths.drop(1).toSet(), paths[0])); assertTrue(Sorter.allowed(g, paths.drop(2).toSet(), paths[0])); assertTrue(Sorter.allowed(g, paths.drop(1).toSet(), paths[1]))
    }

    @Test fun walksFoldersAndFindsEmptyOnes() {
        val root = tmp.root
        fun file(p: String) = File(root, p).apply { parentFile!!.mkdirs(); writeText("x") }
        listOf("DCIM/a.jpg", ".hidden/b", "Android/data/c/d", "Trips/Rome/e.jpg", "Half/x.txt").forEach { file(it) }
        listOf("Music", "Trips/Paris/Day 1", "Half/empty", "Android/media/z", "Old/a/b").forEach { File(root, it).mkdirs() }
        val (files, empty, folders) = Sorter.walk(root, setOf("Android/data", "Android/obb"))
        fun rel(l: List<Item>) = l.map { it.path.removePrefix(root.path + "/") }.sorted()
        assertEquals(listOf("DCIM/a.jpg", "Half/x.txt", "Trips/Rome/e.jpg"), rel(files))
        // The outermost empty one; never a main folder, or one of an app's.
        assertEquals(listOf("Half/empty", "Old/a", "Trips/Paris"), rel(empty)); assertTrue("${root.path}/Trips/Rome" in folders)
    }

    private fun file(p: String, fav: Boolean = false) = Item("/s/$p", 100 * Judge.MB, 1_000, fav = fav)
    private fun copies(vararg p: String) = Sorter.sort(emptyList(), listOf(p.map { file(it) }), emptyList(), emptySet(), 90 * DAY, "/s") { null }.getValue(Cat.COPIES)[0]

    @Test fun theAppsOwnCopyStaysAndTheDownloadGoes() {
        val g = copies("Download/Game (USA)/game.iso", "PPSSPP/game.iso")
        assertEquals("/s/PPSSPP/game.iso", g.picks.first { it.best }.item.path)
        assertEquals(setOf("/s/Download/Game (USA)/game.iso"), Sorter.recommended(Cat.COPIES, listOf(g)))
        assertEquals("twice in one app's folder", 1, Sorter.recommended(Cat.COPIES, listOf(copies("PPSSPP/a.iso", "PPSSPP/b/a.iso"))).size)
        assertEquals("two apps, each with its own", 0, Sorter.recommended(Cat.COPIES, listOf(copies("AppA/a.iso", "AppB/a.iso"))).size)
        assertEquals(0, Sorter.recommended(Cat.COPIES, listOf(copies("Android/media/a/x.jpg", "Android/media/b/x.jpg"))).size)
        assertEquals("/s/Pictures/x.jpg", copies("Android/media/a/x.jpg", "Pictures/x.jpg").picks.first { it.best }.item.path)
    }

    @Test fun tickingTheLastOneSwaps() {
        val g = copies("PPSSPP/a.iso", "Download/a.iso", "Download/b/a.iso")
        val (keep, x, y) = g.picks.map { it.item.path }
        assertEquals(setOf(x), Sorter.tap(g, emptySet(), x))
        assertEquals(setOf(x, y), Sorter.tap(g, setOf(x), y))
        assertEquals(setOf(x), Sorter.tap(g, setOf(x, y), y))
        val swapped = Sorter.tap(g, setOf(x, y), keep)
        assertEquals("one always stays", 2, swapped.size)
        assertTrue(keep in swapped)
        assertEquals(setOf(x, y), Sorter.tap(g, setOf(keep, y), x))
    }

    @Test fun nothingThatMightMatterIsRecommended() {
        fun g(vararg p: String) = listOf(Group("x", null, p.map { Pick(file(it), "") }))
        assertEquals(setOf("/s/Download/map.pdf"), Sorter.recommended(Cat.DOWNLOADS, g("Download/map.pdf", "Download/Payslip-fortnightly.pdf")))
        assertEquals(0, Sorter.recommended(Cat.VIDEOS, g("DCIM/a.mp4")).size)
        assertEquals(0, Sorter.recommended(Cat.ALIKE, listOf(Group("x", null, listOf(Pick(file("a"), "Best", best = true), Pick(file("b", fav = true), "Favourite")), true))).size)
    }
}
