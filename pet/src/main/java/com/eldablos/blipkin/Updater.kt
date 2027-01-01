package com.eldablos.blipkin

import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Fetches newer game files when the player asks for them, and keeps them beside the ones inside the app.
 * It only ever talks to [base]. Every file must match the checksum in version.json, and a new set replaces
 * the old one only when all of it has arrived. The save file lives elsewhere and is never touched.
 */
class Updater(private val dir: File, private val base: String, private val bundled: (String) -> InputStream?) {

    class Version(val code: Int, val shell: Int, val text: String, val files: Map<String, String>)

    private val fresh = File(dir.parentFile, dir.name + ".new")

    /** The version number of the downloaded set, or 0 when there is none. */
    fun code(): Int = try { read(File(dir, INFO).readText()).code } catch (e: Exception) { 0 }

    fun clear() {
        dir.deleteRecursively()
        fresh.deleteRecursively()
    }

    /** A game file: the downloaded one if there is one, otherwise the one that came with the app. */
    fun open(path: String): InputStream? {
        if (!SAFE.matches(path) || ".." in path) return null
        val f = File(dir, path)
        return if (f.isFile) f.inputStream() else bundled(path)
    }

    fun check(): Version = read(get(INFO).toString(Charsets.UTF_8))

    fun install(v: Version, progress: (Int, Int) -> Unit) {
        fresh.deleteRecursively()
        try {
            var n = 0
            for ((path, sum) in v.files) {
                val same = open(path)?.use { it.readBytes() }?.takeIf { sha(it) == sum }
                val data = same ?: get("$path?v=${v.code}")
                if (sha(data) != sum) throw IOException("$path arrived damaged")
                File(fresh, path).apply { parentFile?.mkdirs() }.writeBytes(data)
                progress(++n, v.files.size)
            }
            File(fresh, INFO).writeText(v.text)   // last, so a set without it is never used
            dir.deleteRecursively()
            if (!fresh.renameTo(dir)) throw IOException("Could not put the update in place")
        } finally {
            fresh.deleteRecursively()
        }
    }

    private fun read(text: String): Version {
        val o = JSONObject(text)
        val f = o.getJSONObject("files")
        val files = f.keys().asSequence().associateWith { f.getString(it) }
        if ("index.html" !in files || files.size > 200 || files.keys.any { !SAFE.matches(it) || ".." in it }) throw IOException("Unexpected file list")
        return Version(o.getInt("code"), o.getInt("shell"), text, files)
    }

    private fun get(path: String): ByteArray {
        val url = URL(base + path)
        val c = url.openConnection() as HttpURLConnection
        try {
            c.connectTimeout = 10_000
            c.readTimeout = 15_000
            c.useCaches = false
            c.instanceFollowRedirects = false
            if (c.responseCode != 200) throw IOException("$path: ${c.responseCode}")
            return c.inputStream.use { s ->
                val out = ByteArrayOutputStream()
                val buf = ByteArray(16_384)
                while (true) {
                    val n = s.read(buf)
                    if (n < 0) break
                    out.write(buf, 0, n)
                    if (out.size() > MAX) throw IOException("$path is too big")
                }
                out.toByteArray()
            }
        } finally {
            c.disconnect()
        }
    }

    companion object {
        const val INFO = "version.json"
        private const val MAX = 4_000_000
        private val SAFE = Regex("[A-Za-z0-9_-][A-Za-z0-9_./-]*")
        fun sha(b: ByteArray) = MessageDigest.getInstance("SHA-256").digest(b).joinToString("") { "%02x".format(it) }
    }
}
