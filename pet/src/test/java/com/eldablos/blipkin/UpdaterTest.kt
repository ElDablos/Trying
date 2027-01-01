package com.eldablos.blipkin

import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.net.InetAddress
import java.net.ServerSocket
import kotlin.concurrent.thread

class UpdaterTest {
    @get:Rule val tmp = TemporaryFolder()
    private val site = HashMap<String, String>()
    private val asked = ArrayList<String>()
    private val inApp = mapOf("index.html" to "old page", "js/a.js" to "same", "icons/i.png" to "icon")
    private lateinit var server: ServerSocket
    private lateinit var up: Updater
    private lateinit var dir: File

    @Before fun start() {
        server = ServerSocket(0, 50, InetAddress.getLoopbackAddress())
        thread(isDaemon = true) {
            while (!server.isClosed) try {
                server.accept().use { c ->
                    val r = c.getInputStream().bufferedReader()
                    val p = r.readLine().split(' ')[1].drop(1).substringBefore('?')
                    while (!r.readLine().isNullOrEmpty()) { /* headers */ }
                    synchronized(asked) { asked += p }
                    val b = site[p]?.toByteArray()
                    c.getOutputStream().write("HTTP/1.1 ${if (b == null) "404 No" else "200 OK"}\r\nContent-Length: ${b?.size ?: 0}\r\nConnection: close\r\n\r\n".toByteArray() + (b ?: ByteArray(0)))
                }
            } catch (e: java.io.IOException) { /* closed */ }
        }
        dir = File(tmp.root, "update")
        up = Updater(dir, "http://127.0.0.1:${server.localPort}/") { inApp[it]?.byteInputStream() }
    }

    @After fun stop() = server.close()

    private fun publish(code: Int, vararg files: Pair<String, String>) {
        site.putAll(files)
        site["version.json"] = """{"code":$code,"name":"x","shell":1,"files":{${files.joinToString { (p, t) -> "\"$p\":\"${Updater.sha(t.toByteArray())}\"" }}}}"""
    }

    private fun text(p: String) = up.open(p)?.use { it.readBytes().toString(Charsets.UTF_8) }

    @Test fun `takes only what changed and keeps the rest`() {
        publish(5, "index.html" to "new page", "js/a.js" to "same")
        assertEquals(0, up.code())
        val seen = ArrayList<Int>()
        up.install(up.check()) { n, _ -> seen += n }
        assertEquals(5, up.code())
        assertEquals("new page", text("index.html"))
        assertEquals("icon", text("icons/i.png"))
        assertEquals(listOf(1, 2), seen)
        assertEquals(listOf("version.json", "index.html"), asked)
        up.clear()
        assertEquals("old page", text("index.html"))
    }

    @Test fun `a damaged or missing file changes nothing`() {
        publish(5, "index.html" to "good")
        up.install(up.check()) { _, _ -> }
        publish(6, "index.html" to "better", "js/b.js" to "b")
        site["js/b.js"] = "tampered"
        try { up.install(up.check()) { _, _ -> }; fail() } catch (e: java.io.IOException) { assertTrue(e.message!!.contains("damaged")) }
        site.remove("js/b.js")
        try { up.install(up.check()) { _, _ -> }; fail() } catch (e: java.io.IOException) { assertTrue(e.message!!.contains("404")) }
        assertEquals(5, up.code())
        assertEquals("good", text("index.html"))
        assertFalse(File(tmp.root, "update.new").exists())
    }

    @Test fun `never leaves its own folder`() {
        File(tmp.root, "save.json").writeText("pet")
        assertNull(up.open("../save.json"))
        assertNull(up.open("/etc/passwd"))
        publish(7, "index.html" to "x", "../save.json" to "gone")
        try { up.check(); fail() } catch (e: java.io.IOException) { /* refused */ }
        assertEquals("pet", File(tmp.root, "save.json").readText())
    }
}
