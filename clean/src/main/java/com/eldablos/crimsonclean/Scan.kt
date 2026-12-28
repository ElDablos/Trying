package com.eldablos.crimsonclean

import android.app.AppOpsManager
import android.app.usage.StorageStatsManager
import android.content.Context
import android.media.MediaScannerConnection
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.Process
import android.os.storage.StorageManager
import java.io.File
import kotlin.concurrent.thread

/** One thing worth doing, for the front page. [sure]: safe to just do. */
class Tip(val title: String, val detail: String, val bytes: Long, val sure: Boolean, val cat: Cat? = null, val apps: Boolean = false)

/** The whole check of the phone, and what it found. Lives as long as the app does; everything's looked at afresh each time it starts. */
object Scan {
    class Space(val total: Long, val free: Long)

    @Volatile var apps: List<Judged> = emptyList()
    @Volatile var known = 0L
    @Volatile var files: Map<Cat, List<Group>> = emptyMap()
    @Volatile var space: Space? = null
    /** Bytes of each sort of file. */
    @Volatile var photos = 0L; @Volatile var videos = 0L; @Volatile var others = 0L
    /** Apps that have grown since the last time this was noted, and when that was. */
    @Volatile var grown: List<Pair<App, Long>> = emptyList(); @Volatile var grownSince = 0L
    /** What it's doing, or null when it's not. */
    @Volatile var step: String? = null
    @Volatile var finished = 0L
    @Volatile var problem: String? = null
    /** What it was allowed to look at last time: usage, files. */
    @Volatile var with: Pair<Boolean, Boolean>? = null
    private val main = Handler(Looper.getMainLooper())
    private val watchers = LinkedHashSet<() -> Unit>()

    fun watch(w: () -> Unit) { watchers += w }
    fun unwatch(w: () -> Unit) { watchers -= w }
    private fun tell() = main.post { watchers.toList().forEach { it() } }

    fun usageAllowed(c: Context): Boolean = c.getSystemService(AppOpsManager::class.java).unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.packageName) == AppOpsManager.MODE_ALLOWED
    fun filesAllowed(): Boolean = Environment.isExternalStorageManager()

    fun start(context: Context) {
        if (step != null) return
        step = "Starting"
        problem = null
        val app = context.applicationContext
        with = usageAllowed(app) to filesAllowed()
        thread(name = "scan", priority = Thread.NORM_PRIORITY - 1) {
            fun say(s: String) { step = s; tell() }
            try {
                val now = System.currentTimeMillis()
                space = space(app)
                if (usageAllowed(app)) {
                    val r = AppScan.run(app, now, ::say)
                    known = r.known
                    apps = Judge.all(r.apps, now, r.known, Store.kept(app))
                    val old = Store.sizes(app)
                    if (old != null) { grownSince = old.first; grown = r.apps.mapNotNull { a -> old.second[a.pkg]?.let { a to a.size - it } }.filter { it.second >= 100 * Judge.MB }.sortedByDescending { it.second }.take(5) }
                    if (old == null || now - old.first >= 14 * DAY) Store.sizes(app, now, r.apps)
                    tell()
                }
                if (filesAllowed()) {
                    Store.freed(app, Store.bin.expire(now))
                    val f = FileScan.walk(app, ::say)
                    photos = f.files.filter { it.image }.sumOf { it.size }; videos = f.files.filter { it.video }.sumOf { it.size }; others = f.files.sumOf { it.size } - photos - videos
                    FileScan.Memory(app).use { memory ->
                        val keep = Store.keptFiles(app)
                        val mine = f.files.filter { it.path !in keep }
                        val sorted = Sorter.sort(mine, FileScan.copies(memory, mine, ::say), f.empty, f.folders, now, FileScan.root.path) { FileScan.installer(app, it) }
                        files = sorted
                        tell()
                        // Only the camera's own photos: memes and saved pictures are blurry for all sorts of reasons.
                        val shots = mine.filter { it.image && it.media > 0 && "/DCIM/" in it.path && !Sorter.screenshot(it) }
                        val prints = FileScan.prints(app, memory, shots, ::say)
                        files = sorted + Sorter.photos(prints, sorted.values.flatten().flatMap { g -> g.extras.map { it.item.path } }.toSet(), now)
                    }
                }
                finished = System.currentTimeMillis()
                Store.checked(app, finished)
            } catch (e: Exception) {
                problem = e.message ?: e.javaClass.simpleName
            }
            step = null
            tell()
        }
    }

    fun space(c: Context) = runCatching { c.getSystemService(StorageStatsManager::class.java).let { Space(it.getTotalBytes(StorageManager.UUID_DEFAULT), it.getFreeBytes(StorageManager.UUID_DEFAULT)) } }.getOrNull()

    /** Judges the apps again after something's been kept or let go. */
    fun rejudge(c: Context) { apps = Judge.all(apps.map { it.app }, System.currentTimeMillis(), known, Store.kept(c)); tell() }
    fun removed(pkg: String) { apps = apps.filter { it.app.pkg != pkg }; tell() }

    /** Takes [paths] off every list. A group of copies with one left isn't a group any more. */
    fun forget(paths: Set<String>) {
        files = files.mapValues { (_, l) -> l.mapNotNull { g -> Group(g.title, g.sub, g.picks.filter { it.item.path !in paths }, g.keepOne).takeIf { it.picks.size > (if (g.keepOne) 1 else 0) } } }
        tell()
    }

    /** What happened when files were removed. */
    class Done(val count: Int, val bytes: Long, val failed: Int, val entries: List<Bin.Entry>)

    /** Moves the ticked files to the bin, checking each is still what it was when it was looked at. Blocking. */
    fun remove(c: Context, groups: List<Group>, ticked: Set<String>, progress: (Int) -> Unit = {}): Done {
        val gone = LinkedHashSet<String>(); val entries = ArrayList<Bin.Entry>(); var bytes = 0L; var failed = 0; var n = 0
        val now = System.currentTimeMillis()
        for (g in groups) {
            val out = g.picks.filter { it.item.path in ticked && it.item.path !in gone }
            // One version always stays, and it has to be there still.
            if (g.keepOne && g.picks.none { it.item.path !in ticked && File(it.item.path).let { f -> f.length() == it.item.size && f.lastModified() == it.item.time } }) { failed += out.size; continue }
            for (p in out) {
                val f = File(p.item.path)
                progress(++n)
                if (p.item.dir) { if (hollow(f)) gone += f.path else failed++; continue }
                if (!f.exists()) { gone += f.path; continue }
                if (f.length() != p.item.size || f.lastModified() != p.item.time) { failed++; continue }
                val e = Store.bin.put(f, now)
                if (e == null) failed++ else { gone += f.path; entries += e; bytes += e.size }
            }
        }
        if (entries.isNotEmpty()) MediaScannerConnection.scanFile(c, entries.map { it.path }.toTypedArray(), null, null)
        forget(gone)
        return Done(gone.size, bytes, failed, entries)
    }

    /** Removes folders with nothing in them. A folder with anything in it can't be deleted this way. */
    private fun hollow(f: File): Boolean { f.listFiles()?.forEach { if (!it.isDirectory || !hollow(it)) return false }; return f.delete() }

    /** Best first: what's certain, then what frees the most. Pure, from what's been found. */
    fun tips(apps: List<Judged>, files: Map<Cat, List<Group>>): List<Tip> {
        val out = ArrayList<Tip>()
        val go = apps.filter { it.verdict == Verdict.REMOVE }
        if (go.isNotEmpty()) out += Tip("Remove ${go.size} app${if (go.size == 1) "" else "s"} you don't use", go.sortedByDescending { it.app.size }.take(3).joinToString(", ") { it.app.label } + if (go.size > 3) " and ${go.size - 3} more" else "", go.sumOf { it.app.size }, false, apps = true)
        for ((cat, groups) in files) {
            val picks = groups.flatMap { it.extras }
            if (picks.isEmpty()) continue
            val sure = picks.filter { it.sure }
            val use = sure.ifEmpty { picks }
            val b = use.sumOf { it.item.size }
            if (b < 20 * Judge.MB && !(sure.isNotEmpty() && b >= 5 * Judge.MB)) continue
            val n = "%,d".format(use.size)
            out += Tip(when (cat) {
                Cat.COPIES -> if (sure.isNotEmpty()) "Clear $n spare copies" else "Look at $n copies"; Cat.APKS -> if (sure.isNotEmpty()) "Clear $n old installers" else "Look at $n installers"; Cat.LEFTOVERS -> "Clear $n leftovers"
                Cat.ALIKE -> "Go through $n near-identical photos"; Cat.BLURRY -> "Check $n blurry or dark photos"; Cat.SHOTS -> "Go through $n old screenshots"
                Cat.VIDEOS -> "Look at $n big videos"; Cat.DOWNLOADS -> "Go through $n old downloads"; Cat.WHATSAPP -> "Go through old WhatsApp media"; Cat.BIG -> "Look at $n other big files"
            }, if (sure.isNotEmpty()) "Nothing is lost" else "You choose what goes", b, sure.isNotEmpty(), cat)
        }
        return out.sortedWith(compareBy({ !it.sure }, { -it.bytes }))
    }
}
