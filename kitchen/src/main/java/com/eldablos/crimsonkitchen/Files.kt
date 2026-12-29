package com.eldablos.crimsonkitchen

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.util.AtomicFile
import java.io.File

/** Everything you've told the app, in one file, written whole or not at all. */
object Store {
    private fun file(c: Context) = AtomicFile(File(c.filesDir, "kitchen.json"))

    @Synchronized
    fun load(c: Context): String = runCatching { file(c).readFully().toString(Charsets.UTF_8) }.getOrDefault("null")

    /** The app's screens, while they exist: they hold the newest state, so nothing else may save over them. */
    @Volatile private var front: java.lang.ref.WeakReference<MainActivity>? = null
    @Synchronized fun screen(a: MainActivity) { front = java.lang.ref.WeakReference(a) }
    @Synchronized fun screenGone(a: MainActivity) { if (front?.get() === a) front = null }
    fun screen(): MainActivity? = front?.get()

    /** Saves from the engine, unless the screens came up meanwhile. */
    @Synchronized
    fun saveBehind(c: Context, json: String): Boolean = if (screen() != null) false else { save(c, json); true }

    @Synchronized
    fun save(c: Context, json: String) {
        if (json.isBlank()) return
        val f = file(c)
        val out = f.startWrite()
        try {
            out.write(json.toByteArray())
            f.finishWrite(out)
        } catch (e: Exception) {
            f.failWrite(out)
        }
    }
}

object Photos {
    fun shot(c: Context) = File(c.cacheDir, "shot.jpg")
    fun receipt(c: Context) = File(c.cacheDir, "receipt.jpg")
    fun dish(c: Context, id: String): File? = id.takeIf { Regex("[a-z0-9]{1,24}").matches(it) }?.let { File(File(c.filesDir, "photos").apply { mkdirs() }, "$it.jpg") }

    /** Copies a picture the right way up, no wider or taller than [most]. */
    fun copy(from: ImageDecoder.Source, to: File, most: Int) {
        val b = ImageDecoder.decodeBitmap(from) { d, info, _ ->
            d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            val big = maxOf(info.size.width, info.size.height)
            if (big > most) d.setTargetSize((info.size.width * most / big).coerceAtLeast(1), (info.size.height * most / big).coerceAtLeast(1))
        }
        to.outputStream().use { b.compress(Bitmap.CompressFormat.JPEG, 85, it) }
        b.recycle()
    }
}

/** Lends the camera app one file to write its photo to. */
class CameraShot : ContentProvider() {
    companion object {
        val URI: Uri = Uri.parse("content://com.eldablos.crimsonkitchen.shot/shot.jpg")
    }
    override fun onCreate() = true
    override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor {
        if (uri != URI) throw java.io.FileNotFoundException()
        return ParcelFileDescriptor.open(Photos.shot(context!!), ParcelFileDescriptor.parseMode(mode) or ParcelFileDescriptor.MODE_CREATE)
    }
    override fun getType(uri: Uri) = "image/jpeg"
    override fun query(uri: Uri, projection: Array<String>?, selection: String?, args: Array<String>?, sort: String?): Cursor? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, args: Array<String>?) = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, args: Array<String>?) = 0
}
