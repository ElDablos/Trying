package com.eldablos.crimsonkitchen

import android.content.Context
import android.net.Uri
import android.os.Bundle
import android.os.ParcelFileDescriptor
import org.json.JSONObject
import java.io.File

/** The main Crimson app, asked through its KitchenLink. Everything here works without it, just less smartly. */
object Crimson {
    private val AT: Uri = Uri.parse("content://com.eldablos.crimson.kitchen")

    private fun call(c: Context, what: String, args: Bundle? = null): Bundle {
        // Asked "unstable", so if Crimson is updated or stops mid-answer this app doesn't go down with it.
        val p = runCatching { c.contentResolver.acquireUnstableContentProviderClient(AT) }.getOrNull() ?: error("Crimson isn't linked")
        val r = p.use { runCatching { it.call(what, null, args) }.getOrNull() } ?: error("Crimson didn't answer")
        r.getString("error")?.let { error(it) }
        return r
    }

    /** Shifts, food money and whether its AI can be used, as JSON for the screens. */
    fun status(c: Context, notes: Boolean): String {
        val j = JSONObject(call(c, "status").getString("json") ?: "{}")
        return j.put("ok", true).put("notes", notes).toString()
    }

    fun spend(c: Context, id: String, amount: Double, what: String) {
        call(c, "spend", Bundle().apply { putString("id", id); putDouble("amount", amount); putString("what", what) })
    }

    /** Asks Crimson's AI. A picture goes as an open file: it would be too big to send along. */
    fun ask(c: Context, system: String, text: String, photo: File?): String {
        val fd = photo?.let { ParcelFileDescriptor.open(it, ParcelFileDescriptor.MODE_READ_ONLY) }
        try {
            val b = Bundle().apply { putString("system", system); putString("text", text); fd?.let { putParcelable("photo", it) } }
            return call(c, "ask", b).getString("text") ?: error("The AI didn't answer. Try again in a minute.")
        } finally {
            fd?.close()
        }
    }
}
