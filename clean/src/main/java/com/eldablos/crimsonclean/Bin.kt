package com.eldablos.crimsonclean

import org.json.JSONObject
import java.io.File

/**
 * Where removed files wait for 30 days. A hidden folder on the phone's own storage with its own list
 * inside, so even reinstalling the app doesn't lose what's in it. Pure files, no Android.
 */
class Bin(root: File) {
    class Entry(val id: String, val path: String, val size: Long, val at: Long) { val name get() = path.substringAfterLast('/') }

    private val dir = File(root, NAME)
    private val list = File(dir, "list.txt")

    fun file(e: Entry) = File(dir, e.id)

    @Synchronized
    fun entries(): List<Entry> = (if (list.exists()) list.readLines() else emptyList()).mapNotNull { l ->
        runCatching { JSONObject(l).let { Entry(it.getString("id"), it.getString("path"), it.getLong("size"), it.getLong("at")) } }.getOrNull()
    }.filter { file(it).exists() }

    private fun save(all: List<Entry>) {
        val new = File(dir, "list.new")
        new.writeText(all.joinToString("\n") { JSONObject().put("id", it.id).put("path", it.path).put("size", it.size).put("at", it.at).toString() })
        if (!new.renameTo(list)) { list.writeText(new.readText()); new.delete() }
    }

    /** Puts [f] in the bin. Null if it couldn't, in which case it's still where it was. */
    @Synchronized
    fun put(f: File, now: Long): Entry? {
        if (!f.isFile) return null
        dir.mkdirs()
        File(dir, ".nomedia").createNewFile()
        var id = "$now"; var n = 0
        while (File(dir, id).exists()) id = "$now-${++n}"
        val e = Entry(id, f.path, f.length(), now)
        // On the list first: a file in the bin that isn't on the list would be lost.
        val before = entries()
        list.appendText((if (list.exists() && list.length() > 0) "\n" else "") + JSONObject().put("id", e.id).put("path", e.path).put("size", e.size).put("at", e.at))
        if (move(f, file(e))) return e
        save(before)
        return null
    }

    /** Puts it back where it was (next to whatever has taken its place). The path it went to, or null. */
    @Synchronized
    fun back(e: Entry): String? {
        var to = File(e.path); var n = 1
        while (to.exists()) to = File(File(e.path).parentFile, "${File(e.path).nameWithoutExtension} (restored${if (n > 1) " $n" else ""})${File(e.path).extension.let { if (it.isEmpty()) "" else ".$it" }}").also { n++ }
        to.parentFile?.mkdirs()
        if (!move(file(e), to)) return null
        save(entries().filter { it.id != e.id })
        return to.path
    }

    /** Gone for good. How much that freed. */
    @Synchronized
    fun empty(which: List<Entry> = entries()): Long {
        val gone = which.filter { file(it).delete() }
        if (dir.exists()) save(entries())
        return gone.sumOf { it.size }
    }

    fun expire(now: Long): Long = empty(entries().filter { now - it.at >= DAYS * DAY })

    private fun move(from: File, to: File): Boolean {
        if (from.renameTo(to)) return true
        // Some folders won't let a file be moved out: copied, checked, then removed.
        return try {
            val time = from.lastModified()
            from.copyTo(to)
            val ok = to.length() == from.length() && from.delete()
            if (ok) to.setLastModified(time) else to.delete()
            ok
        } catch (e: Exception) {
            if (from.exists()) to.delete()
            false
        }
    }

    companion object {
        const val NAME = ".CrimsonCleanBin"
        const val DAYS = 30
    }
}
