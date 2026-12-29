package com.eldablos.crimsonkitchen

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.view.View
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.util.concurrent.Executors

/** The whole app: its screens are web pages kept inside it (assets/www), this gives them the phone. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private val pool = Executors.newCachedThreadPool()
    private var ready = false
    private var go: String? = null
    private var top = 0
    private var bottom = 0

    /** The question waiting for the camera, the photo picker or Android's permission box. */
    private var asked = 0
    private var dish: String? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        Store.screen(this)
        window.setDecorFitsSystemWindows(false)
        go = intent.getStringExtra("tab")
        web = WebView(this)
        web.setBackgroundColor(getColor(R.color.void_black))
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.settings.apply {
            javaScriptEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setGeolocationEnabled(false)
            setSupportZoom(false)
        }
        web.webViewClient = Client()
        web.addJavascriptInterface(Phone(), "Phone")
        setContentView(web)
        web.setOnApplyWindowInsetsListener { v, i ->
            val bars = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            val keys = i.getInsets(WindowInsets.Type.ime()).bottom
            // With the keyboard up the page ends above it
            (v.layoutParams as android.widget.FrameLayout.LayoutParams).let { if (it.bottomMargin != keys) { it.bottomMargin = keys; v.layoutParams = it } }
            top = bars.top
            bottom = if (keys > 0) 0 else bars.bottom
            edges()
            WindowInsets.CONSUMED
        }
        web.loadUrl(Web.HOME + "index.html")
    }

    private fun edges() {
        if (!ready) return
        val d = resources.displayMetrics.density
        run("document.documentElement.style.setProperty('--top','${top / d}px');document.documentElement.style.setProperty('--bot','${bottom / d}px')")
    }

    /** Hands the screens what Crimson sent, and passes back their answer. Null when they aren't up yet. */
    fun deliver(events: String, answer: (String?) -> Unit) {
        if (!ready || isDestroyed) return answer(null)
        web.evaluateJavascript("window.onInbox?JSON.stringify(onInbox($events)):null") { answer(Engine.plain(it)) }
    }

    private fun run(js: String) = web.evaluateJavascript(js, null)

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        go = intent.getStringExtra("tab")
        jump()
    }

    private fun jump() {
        val t = go?.takeIf { it.isNotEmpty() && ready } ?: return
        go = null
        run("onGo(${JSONObject.quote(t)})")
    }

    private var left = false
    override fun onPause() { super.onPause(); left = true; if (ready) run("onHide()") }
    override fun onResume() { super.onResume(); if (ready && left) run("onShow()"); left = false }
    override fun onDestroy() { super.onDestroy(); Store.screenGone(this); pool.shutdown(); web.destroy() }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (!ready) return finish()
        web.evaluateJavascript("onBack()") { if (it != "true") moveTaskToBack(true) }
    }

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
            val url = request.url.toString()
            if (Web.mayShow(url)) return null
            val f = Web.file(url) ?: return none()
            return runCatching {
                val s = if (f.startsWith("photos/")) File(filesDir, f).inputStream() else assets.open("www/$f")
                WebResourceResponse(Web.type(f), if (Web.type(f).startsWith("text")) "utf-8" else null, s)
            }.getOrElse { none() }
        }

        private fun none() = WebResourceResponse("text/plain", "utf-8", 404, "Not here", emptyMap(), ByteArrayInputStream(ByteArray(0)))

        override fun onPageFinished(view: WebView, url: String) {
            ready = true
            edges()
            jump()
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            ready = false
            recreate()
            return true
        }
    }

    private fun answer(id: Int, ok: Boolean, text: String) = runOnUiThread { if (!isDestroyed) run("onPhone($id,$ok,${JSONObject.quote(text)})") }
    private fun canNotify() = checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    /** What the screens can ask of the phone. Called off the main thread. */
    @Suppress("unused")
    inner class Phone {
        @JavascriptInterface fun load(): String = Store.load(applicationContext)
        @JavascriptInterface fun save(json: String) = Store.save(applicationContext, json)
        @JavascriptInterface fun inbox(): String = Inbox.waiting(applicationContext).toString()
        @JavascriptInterface fun took(ids: String) = Inbox.took(applicationContext, JSONArray(ids))
        @JavascriptInterface fun report(json: String) = Inbox.saveReport(applicationContext, json)
        @JavascriptInterface fun reminders(json: String) { later { Bells.set(applicationContext, json) } }
        @JavascriptInterface fun timer(step: String, dish: String, at: Double) = Bells.timer(applicationContext, step, dish, at.toLong())
        @JavascriptInterface fun timerOff() = Bells.timerOff(applicationContext)
        @JavascriptInterface fun awake(on: Boolean) = runOnUiThread { if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
        @JavascriptInterface fun share(text: String) = runOnUiThread { startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)) }
        @JavascriptInterface fun open(url: String) = runOnUiThread { if (Web.mayOpen(url)) try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (e: ActivityNotFoundException) { } }

        @JavascriptInterface fun run(id: Int, what: String, args: String) {
            val a = JSONObject(args)
            when (what) {
                "notes" -> runOnUiThread { if (canNotify()) answer(id, true, "yes") else { asked = id; requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 3) } }
                "photo" -> runOnUiThread { dish = null; photo(id, a.optString("from") == "camera") }
                "dish" -> runOnUiThread { dish = a.getString("id"); photo(id, false) }
                else -> later {
                    try {
                        answer(id, true, when (what) {
                            "crimson" -> Crimson.status(applicationContext, canNotify())
                            "spend" -> { Crimson.spend(applicationContext, a.getString("id"), a.getDouble("amount"), a.getString("what")); "ok" }
                            "receipt" -> Crimson.receipt(applicationContext, Photos.receipt(applicationContext), a.optString("shelf"))
                            "bill" -> Crimson.bill(applicationContext, a.getString("id"), a.getString("json"))
                            "ask" -> Crimson.ask(applicationContext, a.getString("system"), a.getString("text"), if (a.has("photo")) Photos.receipt(applicationContext) else null)
                            "fetch" -> Web.fetch(a.getString("url"))
                            else -> error("Unknown request")
                        })
                    } catch (e: Exception) {
                        answer(id, false, e.message ?: "That didn't work")
                    }
                }
            }
        }
    }

    private fun later(f: () -> Unit) { if (!pool.isShutdown) pool.execute(f) }

    @Suppress("DEPRECATION")
    private fun photo(id: Int, camera: Boolean) {
        asked = id
        val i = if (!camera) Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*") else {
            Photos.shot(this).delete()
            Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, CameraShot.URI).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION).apply { clipData = ClipData.newRawUri("", CameraShot.URI) }
        }
        try { startActivityForResult(i, if (camera) 1 else 2) } catch (e: ActivityNotFoundException) { answer(id, false, "No app here can do that") }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        super.onActivityResult(code, result, data)
        val id = asked
        val d = dish
        val shot = Photos.shot(this)
        val from = if (result != RESULT_OK) null else if (code == 1) shot.takeIf { it.length() > 0 }?.let { ImageDecoder.createSource(it) } else data?.data?.let { ImageDecoder.createSource(contentResolver, it) }
        if (from == null) return answer(id, false, "cancelled")
        later {
            try {
                val to = if (d == null) Photos.receipt(this) else Photos.dish(this, d) ?: error("Unknown dish")
                Photos.copy(from, to, if (d == null) 2600 else 900)
                answer(id, true, to.name)
            } catch (e: Exception) {
                answer(id, false, "I couldn't open that photo")
            } finally {
                shot.delete()
            }
        }
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, permissions, results)
        if (code == 3) answer(asked, true, if (canNotify()) "yes" else "no")
    }
}
