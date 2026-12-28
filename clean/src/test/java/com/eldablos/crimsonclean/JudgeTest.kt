package com.eldablos.crimsonclean

import org.junit.Assert.*
import org.junit.Test

class JudgeTest {
    private val now = 1_798_460_000_000L
    private val known = now - 400 * DAY
    private fun app(label: String, idle: Int? = 0, pkg: String = "x.y", got: Int = 500, min: Long = 0, size: Long = 100 * Judge.MB) =
        App(pkg, label, installed = now - got * DAY, updated = now - 20 * DAY, lastUsed = if (idle == null) 0 else now - idle * DAY - 1000, recent = min * 60_000, code = size)
    private fun one(a: App, vararg others: App, kept: Set<String> = emptySet(), since: Long = known) = Judge.all(listOf(a) + others, now, since, kept).first()

    @Test fun unusedAppsGoAndUsedOnesStay() {
        assertEquals(Verdict.KEEP, one(app("Instagram", 0, min = 600)).verdict)
        one(app("Shazam", 150)).let { assertEquals(Verdict.REMOVE, it.verdict); assertEquals("Not opened in 5 months", it.why) }
        assertEquals(Verdict.CALL, one(app("Shazam", 50)).verdict)
        // Never opened, and it was there to see: gone. Just installed: give it a chance.
        one(app("Air Hockey", null, got = 60)).let { assertEquals(Verdict.REMOVE, it.verdict); assertTrue(it.why.startsWith("Never opened since you got it on")) }
        assertEquals(Verdict.KEEP, one(app("Air Hockey", null, got = 3)).verdict)
        assertEquals(Verdict.REMOVE, one(app("Thing", null)).verdict)
    }

    @Test fun onlySaysWhatThePhoneCanKnow() {
        // A history of three weeks can't show that anything's unused.
        one(app("Shazam", null), since = now - 21 * DAY).let { assertEquals(Verdict.CALL, it.verdict); assertTrue(it.why, "as far back as your phone remembers" in it.why) }
        one(app("Shazam", null), since = now).let { assertEquals(Verdict.CALL, it.verdict); assertEquals("Your phone has no record of when you used it", it.why) }
        one(app("Shazam", null), since = now - 100 * DAY).let { assertEquals("Not opened in at least 3 months", it.why) }
    }

    @Test fun rarelyOpenedButNeeded() {
        for (n in listOf("Authenticator", "Monzo", "NHS App", "NordVPN", "Nory Team", "Galaxy Wearable", "Trainline", "Octopus Energy", "Smart-ID", "Air+")) one(app(n, 300)).let {
            assertEquals(n, Verdict.CALL, it.verdict); assertNotNull(n, it.kind.careful)
        }
        // Words inside other words aren't it.
        assertEquals(Kind.OTHER, Judge.kind(app("Three Kingdoms Reader", pkg = "a.b").copy(label = "Embankment")))
        assertEquals(Kind.BANK, Judge.kind(app("Joint account", pkg = "uk.co.monzo.android")))
        assertEquals(Kind.GAME, Judge.kind(app("Chase the Fox").copy(label = "Fox Run", game = true)))
    }

    @Test fun appsDoingAJobStay() {
        assertEquals("Your keyboard", one(app("SwiftKey", 300).copy(role = "Your keyboard")).why)
        assertEquals(Verdict.KEEP, one(app("Crimson Icons", null, "com.eldablos.crimsonicons")).verdict)
        assertEquals(Verdict.KEEP, one(app("Buds plugin", null, "com.samsung.accessory.x").copy(launchable = false)).verdict)
        assertEquals(Verdict.KEEP, one(app("Shazam", 300), kept = setOf("x.y")).verdict)
        // Still running: maybe it's doing something.
        assertEquals(Verdict.CALL, one(app("Sleep sounds", 120).copy(background = now - DAY)).verdict)
        // Built in: never "remove".
        assertEquals(Verdict.CALL, one(app("AR Zone", 300).copy(system = true)).verdict)
    }

    @Test fun twoThatDoTheSameJob() {
        val spotify = app("Spotify", 0, "s", min = 900)
        one(app("Deezer", 50, "d"), spotify).let { assertEquals(Verdict.REMOVE, it.verdict); assertTrue(it.more.any { m -> m.startsWith("You use Spotify instead") }) }
        // Both in use: neither goes.
        assertEquals(Verdict.KEEP, one(app("YT Music", 1, "y", min = 300), spotify).verdict)
        // Chats aren't interchangeable.
        assertEquals(Verdict.CALL, one(app("Telegram", 50, "t"), app("WhatsApp", 0, "w", min = 900)).verdict)
    }

    @Test fun bigButBarelyUsed() = assertEquals(Verdict.CALL, one(app("Some game", 10, size = 9 * Judge.GB)).verdict)

    @Test fun privacyIsAboutUnusedApps() {
        val seen = setOf(Access.CONTACTS, Access.LOCATION, Access.ALWAYS)
        assertEquals(listOf(Access.ALWAYS, Access.CONTACTS), Judge.snooping(one(app("Shazam", 100).copy(access = seen))))
        assertNull(Judge.snooping(one(app("Shazam", 2).copy(access = seen))))
    }

    @Test fun saysWhatAnAppIs() {
        assertEquals("Listens to a song and tells you what it is.", About.of("com.shazam.android", "Something else entirely"))
        assertEquals("Counts your cells for you", About.of("a.b", " Counts your cells for you ")); assertNull(About.of("a.b", "Cells")); assertNull(About.of("a.b", null))
        assertEquals("https://play.google.com/store/apps/details?id=x.y", About.page(app("Cells"))!!.first); assertNull(About.page(app("Cells").copy(source = null)))
    }

    @Test fun words() {
        assertEquals("45 days", Judge.span(45)); assertEquals("6 months", Judge.span(190)); assertEquals("a year", Judge.span(400)); assertEquals("2 years", Judge.span(700))
        assertEquals("1.2 GB", Judge.size(1_240_000_000)); assertEquals("35 GB", Judge.size(35_200_000_000)); assertEquals("3 h 20 min", Judge.time(200 * 60_000L))
    }
}
