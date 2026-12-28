package com.eldablos.crimsonclean

import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.graphics.Bitmap
import android.net.Uri
import android.os.Environment
import android.provider.MediaStore
import android.util.Size
import java.io.File
import java.io.FileInputStream
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/** Reads the phone's files and photos. Blocking, but remembers what it worked out, so only new files take time. */
object FileScan {
    val root: File get() = Environment.getExternalStorageDirectory()
    /** Apps' own folders, which nobody but them may touch. */
    private val skip = setOf("Android/data", "Android/obb")

    fun uri(i: Item): Uri = ContentUris.withAppendedId(if (i.video) MediaStore.Video.Media.EXTERNAL_CONTENT_URI else MediaStore.Images.Media.EXTERNAL_CONTENT_URI, i.media)

    class Found(val files: List<Item>, val empty: List<Item>, val folders: Set<String>)

    fun walk(context: Context, step: (String) -> Unit): Found {
        step("Going through your files")
        val (files, empty, folders) = Sorter.walk(root, skip) { step("Going through your files · ${"%,d".format(it)}") }
        val media = gallery(context)
        return Found(files.map { f -> media[f.path]?.let { m -> f.copy(media = m.media, video = m.video, image = m.image, fav = m.fav, taken = if (m.taken > 0) m.taken else f.time, w = m.w, h = m.h, length = m.length) } ?: f }, empty, folders)
    }

    private fun gallery(context: Context): Map<String, Item> {
        val out = HashMap<String, Item>()
        val cols = arrayOf("_id", "_data", "is_favorite", "datetaken", "width", "height", "duration", "orientation")
        for (video in listOf(false, true)) runCatching {
            context.contentResolver.query(if (video) MediaStore.Video.Media.EXTERNAL_CONTENT_URI else MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cols, null, null, null)?.use { c ->
                while (c.moveToNext()) {
                    val path = c.getString(1) ?: continue
                    val side = c.getInt(7) % 180 != 0
                    out[path] = Item(path, 0, 0, c.getLong(0), video, !video, c.getInt(2) == 1, c.getLong(3), c.getInt(if (side) 5 else 4), c.getInt(if (side) 4 else 5), c.getLong(6))
                }
            }
        }
        return out
    }

    /** What each installer file is for. */
    fun installer(context: Context, i: Item): Installer? = runCatching {
        val pm = context.packageManager
        val a = pm.getPackageArchiveInfo(i.path, 0) ?: return null
        val label = a.applicationInfo?.let { it.sourceDir = i.path; it.publicSourceDir = i.path; it.loadLabel(pm).toString() } ?: a.packageName
        val have = runCatching { pm.getPackageInfo(a.packageName, 0) }.getOrNull()
        Installer(label, a.versionName.orEmpty(), have != null && have.longVersionCode >= a.longVersionCode, have?.versionName)
    }.getOrNull()

    /** Groups of files that are the same, byte for byte: same size, then same start and end, then the same all the way through. */
    fun copies(memory: Memory, files: List<Item>, step: (String) -> Unit): List<List<Item>> {
        step("Looking for exact copies")
        val maybe = files.filter { it.size >= 20_000 && !it.path.contains("/Databases/") }.groupBy { it.size }.values.filter { it.size > 1 }
            .flatMap { same -> same.groupBy { runCatching { ends(File(it.path)) }.getOrNull() ?: it.path }.values.filter { it.size > 1 } }
        val total = maybe.sumOf { it.size }
        var n = 0
        return maybe.flatMap { same ->
            same.groupBy { i ->
                if (++n % 10 == 0) step("Comparing possible copies · $n of $total")
                memory.sum(i) ?: runCatching { sha(File(i.path)) }.getOrNull()?.also { memory.sum(i, it) } ?: i.path
            }.values.filter { it.size > 1 }
        }
    }

    private fun ends(f: File): String = java.io.RandomAccessFile(f, "r").use { r ->
        val b = ByteArray(minOf(16_384L, r.length()).toInt())
        r.readFully(b); val d = MessageDigest.getInstance("SHA-1"); d.update(b)
        r.seek(r.length() - b.size); r.readFully(b); hex(d.digest(b))
    }

    fun sha(f: File): String {
        val d = MessageDigest.getInstance("SHA-256"); val b = ByteArray(1 shl 18)
        FileInputStream(f).use { s -> while (true) { val n = s.read(b); if (n < 0) break; d.update(b, 0, n) } }
        return hex(d.digest())
    }

    private fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }

    /** What every photo looks like. A few at a time, so the phone stays usable. */
    fun prints(context: Context, memory: Memory, photos: List<Item>, step: (String) -> Unit): List<Print> {
        val known = memory.prints()
        val out = java.util.concurrent.ConcurrentLinkedQueue<Print>()
        val new = photos.filter { i -> known["${i.path}|${i.size}|${i.time}"]?.let { out += it(i); false } ?: true }
        if (new.isEmpty()) return out.toList()
        val pool = Executors.newFixedThreadPool(4)
        val done = AtomicInteger()
        val fresh = java.util.concurrent.ConcurrentLinkedQueue<Print>()
        for (i in new) pool.execute {
            runCatching {
                val b = context.contentResolver.loadThumbnail(uri(i), Size(Looks.SIDE * 2, Looks.SIDE * 2), null)
                print(i, b).also { out += it; fresh += it }
            }
            val n = done.incrementAndGet()
            if (n % 25 == 0) step("Looking at your photos · ${"%,d".format(n)} of ${"%,d".format(new.size)}")
        }
        pool.shutdown()
        // Saved as it goes, so a scan that's cut short picks up where it left off.
        while (!pool.awaitTermination(3, TimeUnit.SECONDS)) memory.save(generateSequence { fresh.poll() }.toList())
        memory.save(generateSequence { fresh.poll() }.toList())
        return out.toList()
    }

    fun print(i: Item, b: Bitmap): Print {
        val soft = if (b.config == Bitmap.Config.HARDWARE) b.copy(Bitmap.Config.ARGB_8888, false) else b
        val k = Looks.SIDE.toFloat() / maxOf(soft.width, soft.height)
        val s = Bitmap.createScaledBitmap(soft, maxOf(1, (soft.width * k).toInt()), maxOf(1, (soft.height * k).toInt()), true)
        val px = IntArray(s.width * s.height)
        s.getPixels(px, 0, s.width, 0, 0, s.width, s.height)
        return Looks.print(i, px, s.width, s.height)
    }

    /** What's been worked out before, by file. Changed files (size or date) are looked at again. */
    class Memory(context: Context) : SQLiteOpenHelper(context, "memory", null, 1) {
        override fun onCreate(db: SQLiteDatabase) {
            db.execSQL("CREATE TABLE print (path TEXT PRIMARY KEY, size INTEGER, time INTEGER, hash INTEGER, sharp REAL, mean INTEGER, spread INTEGER, r INTEGER, g INTEGER, b INTEGER)")
            db.execSQL("CREATE TABLE sum (path TEXT PRIMARY KEY, size INTEGER, time INTEGER, sha TEXT)")
        }

        override fun onUpgrade(db: SQLiteDatabase, from: Int, to: Int) {}

        fun prints(): Map<String, (Item) -> Print> {
            val out = HashMap<String, (Item) -> Print>()
            readableDatabase.rawQuery("SELECT * FROM print", null).use { c ->
                while (c.moveToNext()) {
                    val hash = c.getLong(3); val sharp = c.getFloat(4); val n = IntArray(5) { c.getInt(5 + it) }
                    out["${c.getString(0)}|${c.getLong(1)}|${c.getLong(2)}"] = { Print(it, hash, sharp, n[0], n[1], n[2], n[3], n[4]) }
                }
            }
            return out
        }

        fun save(new: List<Print>) {
            if (new.isEmpty()) return
            val db = writableDatabase
            db.beginTransaction()
            try {
                for (p in new) db.insertWithOnConflict("print", null, ContentValues().apply {
                    put("path", p.item.path); put("size", p.item.size); put("time", p.item.time); put("hash", p.hash); put("sharp", p.sharp)
                    put("mean", p.mean); put("spread", p.spread); put("r", p.r); put("g", p.g); put("b", p.b)
                }, SQLiteDatabase.CONFLICT_REPLACE)
                db.setTransactionSuccessful()
            } finally { db.endTransaction() }
        }

        fun sum(i: Item): String? = readableDatabase.rawQuery("SELECT sha FROM sum WHERE path=? AND size=? AND time=?", arrayOf(i.path, "${i.size}", "${i.time}")).use { if (it.moveToFirst()) it.getString(0) else null }
        fun sum(i: Item, sha: String) { writableDatabase.insertWithOnConflict("sum", null, ContentValues().apply { put("path", i.path); put("size", i.size); put("time", i.time); put("sha", sha) }, SQLiteDatabase.CONFLICT_REPLACE) }
    }
}
