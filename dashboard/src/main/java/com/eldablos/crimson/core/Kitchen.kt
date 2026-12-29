package com.eldablos.crimson.core

import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import org.json.JSONArray
import org.json.JSONObject

/**
 * The Crimson Kitchen app, told what you ate, bought and weigh, and asked how the day stands. It keeps the food diary and
 * works out the goal: nothing of that is kept here. Works with Kitchen shut. Blocking: off the main thread.
 */
object Kitchen {
    private const val APP = "com.eldablos.crimsonkitchen"
    private val AT: Uri = Uri.parse("content://$APP.door")

    /** [report] is how the day stands (null when Kitchen will only take it in later); [results] is what became of each event, by id. */
    class Answer(val report: JSONObject?, val results: JSONObject = JSONObject(), val error: String? = null) {
        val later get() = error == null && report == null
        fun result(id: String): JSONObject? = results.optJSONObject(id)
    }

    fun installed(c: Context) = runCatching { c.packageManager.getPackageInfo(APP, 0) }.isSuccess

    /** Only the real one, signed with our key, is told anything. */
    private fun real(c: Context) = c.packageManager.checkSignatures(APP, c.packageName) == PackageManager.SIGNATURE_MATCH

    private fun call(c: Context, what: String, extras: Bundle? = null): Answer {
        if (!installed(c)) return Answer(null, error = "Crimson Kitchen isn't installed.")
        if (!real(c)) return Answer(null, error = "That Kitchen app isn't the real one.")
        val p = runCatching { c.contentResolver.acquireUnstableContentProviderClient(AT) }.getOrNull() ?: return Answer(null, error = "Update Crimson Kitchen first (it needs 1.1).")
        val r = p.use { runCatching { it.call(what, null, extras) }.getOrNull() } ?: return Answer(null, error = "Crimson Kitchen didn't answer.")
        r.getString("error")?.let { return Answer(null, error = it) }
        fun json(k: String) = r.getString(k)?.takeIf { it.isNotBlank() }?.let { runCatching { JSONObject(it) }.getOrNull() }
        return Answer(json("report"), json("results") ?: JSONObject())
    }

    fun send(c: Context, vararg events: JSONObject): Answer = call(c, "send", Bundle().apply { putString("events", JSONArray(events.toList()).toString()) })
    fun report(c: Context): Answer = call(c, "report")
    /** The last report, if it's today's, without waking anything up. */
    fun peek(c: Context): JSONObject? = if (!installed(c)) null else call(c, "peek").report?.takeIf { it.optString("date") == java.time.LocalDate.now().toString() }

    /** What's on Kitchen's shopping list, as last saved. Quick: nothing is worked out. */
    fun shopping(c: Context): List<String> = if (!installed(c)) emptyList() else call(c, "peek").report?.optJSONArray("shopping")?.let { a -> (0 until minOf(a.length(), 15)).map { a.optString(it) } } ?: emptyList()

    fun id(kind: String) = "j$kind${System.currentTimeMillis()}${(100..999).random()}"
}
