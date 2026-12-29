package com.eldablos.crimsonkitchen

import android.annotation.SuppressLint
import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri
import android.os.Binder
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.time.LocalDate
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

/**
 * Where Jarvis, in the main Crimson app, knocks: "send" takes in food, receipts and weigh-ins, "report" says how
 * the day stands. Only Crimson, signed with the same key, gets an answer.
 */
class Door : ContentProvider() {
    override fun onCreate() = true

    override fun call(method: String, arg: String?, extras: Bundle?): Bundle {
        val c = context ?: return problem("Not ready")
        if (!trusted(c, callingPackage)) throw SecurityException("Only Crimson may ask")
        val who = Binder.clearCallingIdentity()
        return try {
            when (method) {
                "send" -> { val e = JSONArray(extras?.getString("events") ?: "[]"); Inbox.add(c, e); reply(Engine.settle(c, e)) }
                // "peek": what's known without waking anything
                "peek" -> Bundle().apply { putString("report", Inbox.report(c) ?: "") }
                "report" -> Inbox.report(c)?.takeIf { Inbox.waiting(c).length() == 0 && it.contains("\"date\":\"${LocalDate.now()}\"") }?.let { Bundle().apply { putString("report", it); putString("results", "{}") } } ?: reply(Engine.settle(c, JSONArray()))
                else -> problem("Update Crimson Kitchen first")
            }
        } catch (e: Exception) {
            problem("Crimson Kitchen had a problem with that")
        } finally {
            Binder.restoreCallingIdentity(who)
        }
    }

    /** No answer in time isn't a loss: it stays in the inbox and is taken in when Kitchen next opens. */
    private fun reply(o: JSONObject?) = Bundle().apply {
        if (o == null) putBoolean("later", true) else { putString("report", o.getJSONObject("report").toString()); putString("results", o.getJSONObject("results").toString()) }
    }

    override fun query(uri: Uri, projection: Array<String>?, selection: String?, args: Array<String>?, sort: String?): Cursor? = null
    override fun getType(uri: Uri): String? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, args: Array<String>?) = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, args: Array<String>?) = 0

    companion object {
        private const val CRIMSON = "com.eldablos.crimson"
        private fun problem(text: String) = Bundle().apply { putString("error", text) }

        /** [pkg] is what Android itself says is asking. A copycat with the same name can't have our signing key. */
        fun trusted(c: Context, pkg: String?) = pkg == CRIMSON && c.packageManager.checkSignatures(CRIMSON, c.packageName) == PackageManager.SIGNATURE_MATCH
    }
}

/** What was sent and hasn't been taken in yet, and the last report. Each event has its own id, so none counts twice. */
object Inbox {
    private const val MOST = 200
    private fun prefs(c: Context) = c.getSharedPreferences("inbox", Context.MODE_PRIVATE)

    @Synchronized
    fun waiting(c: Context): JSONArray = runCatching { JSONArray(prefs(c).getString("events", "[]")) }.getOrDefault(JSONArray())

    @Synchronized
    fun add(c: Context, events: JSONArray) {
        val all = waiting(c)
        val known = (0 until all.length()).map { all.getJSONObject(it).optString("id") }.toSet()
        for (i in 0 until events.length()) events.optJSONObject(i)?.takeIf { it.optString("id").isNotEmpty() && it.optString("id") !in known }?.let { all.put(it) }
        while (all.length() > MOST) all.remove(0)
        prefs(c).edit().putString("events", all.toString()).commit()
    }

    @Synchronized
    fun took(c: Context, ids: JSONArray) {
        val gone = (0 until ids.length()).map { ids.optString(it) }.toSet()
        val left = JSONArray()
        waiting(c).let { a -> for (i in 0 until a.length()) if (a.getJSONObject(i).optString("id") !in gone) left.put(a.get(i)) }
        prefs(c).edit().putString("events", left.toString()).commit()
    }

    fun saveReport(c: Context, json: String) { prefs(c).edit().putString("report", json).apply() }
    fun report(c: Context): String? = prefs(c).getString("report", null)
}

/**
 * Takes in the inbox. With the app open its own screens do it; otherwise the same logic (assets/www/core.js) runs in a
 * page nobody sees, so the plan, stock and reminders are right without opening the app.
 */
object Engine {
    private const val WAIT_S = 12L
    private val main = Handler(Looper.getMainLooper())

    /** What evaluateJavascript hands back is JSON around our string. */
    fun plain(s: String?): String? = s?.let { runCatching { JSONTokener(it).nextValue() as? String }.getOrNull() }

    /** The report and what became of [events]; null if it couldn't be done now. Blocking: not on the main thread. */
    @Synchronized
    fun settle(c: Context, events: JSONArray): JSONObject? {
        val end = System.currentTimeMillis() + WAIT_S * 1000
        while (System.currentTimeMillis() < end) {
            // Ones already taken in go again: the answer to them is remembered
            val all = Inbox.waiting(c)
            val here = (0 until all.length()).map { all.getJSONObject(it).optString("id") }.toSet()
            for (i in 0 until events.length()) if (events.getJSONObject(i).optString("id") !in here) all.put(events.get(i))
            val open = Store.screen()
            val out = if (open != null) wait(end) { done -> open.deliver(all.toString(), done) } else behind(c, all, end)
            if (out != null) return JSONObject(out)
            // The screens are still starting, or came up while the engine ran
            Thread.sleep(150)
        }
        return null
    }

    private fun wait(end: Long, f: ((String?) -> Unit) -> Unit): String? {
        val got = AtomicReference<String?>()
        val latch = CountDownLatch(1)
        main.post { try { f { got.set(it); latch.countDown() } } catch (e: Exception) { latch.countDown() } }
        latch.await(maxOf(1, end - System.currentTimeMillis()), TimeUnit.MILLISECONDS)
        return got.get()
    }

    fun script(c: Context, state: String, inbox: String): String {
        val code = listOf("data.js", "core.js").joinToString("\n;\n") { f -> c.assets.open("www/$f").use { it.readBytes().toString(Charsets.UTF_8) } }
        return "(function(){$code\n;return C.run(${JSONObject.quote(state)},${JSONObject.quote(inbox)})})()"
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun behind(c: Context, all: JSONArray, end: Long): String? {
        val js = script(c, Store.load(c), all.toString())
        var web: WebView? = null
        val out = wait(end) { done ->
            web = WebView(c.applicationContext).apply {
                settings.javaScriptEnabled = true
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                settings.blockNetworkLoads = true
                webViewClient = object : android.webkit.WebViewClient() {
                    private var asked = false
                    override fun onPageFinished(view: WebView, url: String?) { if (!asked) { asked = true; view.evaluateJavascript(js) { done(plain(it)) } } }
                    override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean { done(null); return true }
                }
                loadDataWithBaseURL(null, "<!DOCTYPE html><title>Kitchen</title>", "text/html", "utf-8", null)
            }
        }
        main.post { web?.destroy() }
        val o = JSONObject(out ?: return null)
        if (!Store.saveBehind(c, o.getString("state"))) return null
        Inbox.took(c, JSONArray((0 until all.length()).map { all.getJSONObject(it).optString("id") }))
        Inbox.saveReport(c, o.getString("report"))
        Bells.set(c, o.getString("reminders"))
        return JSONObject().put("report", JSONObject(o.getString("report"))).put("results", o.getJSONObject("results")).toString()
    }
}
