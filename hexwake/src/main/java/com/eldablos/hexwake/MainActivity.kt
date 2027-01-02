package com.eldablos.hexwake

import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebViewRenderProcess
import android.webkit.WebViewRenderProcessClient
import android.widget.FrameLayout
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import org.json.JSONObject

/** Hosts the game, which lives in assets/game. Only [Updater] and playing with friends (net.js) go online. */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private lateinit var assets: WebViewAssetLoader
    private var visible = true
    private var lost = false          // the page died while the game was out of sight, and is opened again on the way back
    private var stuck = 0             // how many times in a row Android said that the page does not answer
    private var frozen = false        // it was stopped because it did not answer
    private val falls = ArrayDeque<Long>()
    private lateinit var updater: Updater

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Serving assets from an https address lets the page use modules, fetch and saved games.
        assets = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = page()

        updater = Updater(this) { state, percent, reason, detail ->
            val said = JSONObject.quote(detail)   // comes from outside, so it must stay text
            runOnUiThread { if (!isDestroyed) web.evaluateJavascript("window.hexwakeUpdate?.('$state', $percent, '$reason', $said)", null) }
        }

        root = FrameLayout(this).apply {
            setBackgroundColor(TABLE)
            addView(web)
            setOnApplyWindowInsetsListener { v, insets ->
                if (Build.VERSION.SDK_INT >= 30) {
                    val i = insets.getInsets(
                        WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime()
                    )
                    v.setPadding(i.left, i.top, i.right, i.bottom)
                    WindowInsets.CONSUMED
                } else {
                    insets
                }
            }
        }
        setContentView(root)
        volumeControlStream = AudioManager.STREAM_MUSIC
        val (why, detail) = lastStop()
        open(why, detail)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun page(): WebView {
        return WebView(this).apply {
            setBackgroundColor(TABLE)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false   // the menu music starts with the game
            settings.textZoom = 100
            isVerticalScrollBarEnabled = false
            webViewClient = object : WebViewClient() {
                // The page comes from the app alone. Anything else it might ask for is refused; the line to friends is a
                // WebSocket, which does not pass through here.
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse =
                    assets.shouldInterceptRequest(request.url)
                        ?: WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))

                // Android draws the page in a process of its own, and stops it when memory runs out. Without this the whole game would
                // close. Instead the page is opened again, and the game goes on from the last saved move.
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    if (view === web) fell(if (frozen) "frozen" else if (detail.didCrash()) "crash" else "memory")
                    return true
                }

                // The game never leaves its own page. Its one outside link, to the newest version, opens in the browser.
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (request.url.scheme == "https" && request.url.host == "github.com" && request.hasGesture()) {
                        try {
                            startActivity(Intent(Intent.ACTION_VIEW, request.url))
                        } catch (e: ActivityNotFoundException) {
                            // No browser on this device.
                        }
                    }
                    return true
                }
            }
            addJavascriptInterface(Bridge(), "HexwakeApp")
            if (Build.VERSION.SDK_INT >= 29) {
                // Android speaks up every five seconds while the page does not answer a touch. The third time it is stopped and opened again.
                webViewRenderProcessClient = object : WebViewRenderProcessClient() {
                    override fun onRenderProcessUnresponsive(view: WebView, renderer: WebViewRenderProcess?) {
                        if (++stuck >= 3 && renderer != null) {
                            frozen = true
                            renderer.terminate()
                        }
                    }

                    override fun onRenderProcessResponsive(view: WebView, renderer: WebViewRenderProcess?) {
                        stuck = 0
                    }
                }
            }
        }
    }

    /** Opens the game. [why] says what stopped it before, if anything did, so that the page can tell the player and go on. */
    private fun open(why: String = "", detail: String = "") {
        val version = packageManager.getPackageInfo(packageName, 0).versionName
        val said = if (why.isEmpty()) "" else "&stopped=$why&detail=${Uri.encode(detail)}"
        web.loadUrl("https://appassets.androidplatform.net/assets/game/index.html?v=$version$said")
    }

    /** The page is gone. A WebView whose process has ended is of no more use, so a new one takes its place. */
    private fun fell(why: String) {
        frozen = false
        stuck = 0
        val old = web
        web = page()
        root.removeView(old)
        root.addView(web)
        old.destroy()
        if (!visible) {
            lost = true   // Android took the memory back while the player was elsewhere: nothing to report
            web.onPause()
            return
        }
        val now = SystemClock.elapsedRealtime()
        falls.addLast(now)
        while (falls.first() < now - 60_000) falls.removeFirst()
        if (falls.size > 3) finish() else open(why, "${Build.MODEL}, Android ${Build.VERSION.RELEASE}, $why ${falls.size}")
    }

    /** What closed the whole app last time, when that was a fault and not the player. Each one is told once. */
    private fun lastStop(): Pair<String, String> {
        val none = "" to ""
        if (Build.VERSION.SDK_INT < 30) return none
        try {
            val told = getSharedPreferences("stops", MODE_PRIVATE)
            val since = maxOf(told.getLong("last", 0), System.currentTimeMillis() - 7L * 24 * 3600 * 1000)
            val stops = getSystemService(ActivityManager::class.java).getHistoricalProcessExitReasons(packageName, 0, 10)
                .filter { it.processName == packageName && it.timestamp > since }
            told.edit().putLong("last", stops.maxOfOrNull { it.timestamp } ?: since).apply()
            val kinds = mapOf(
                ApplicationExitInfo.REASON_ANR to "frozen",
                ApplicationExitInfo.REASON_CRASH to "crash",
                ApplicationExitInfo.REASON_CRASH_NATIVE to "crash",
                ApplicationExitInfo.REASON_LOW_MEMORY to "memory"
            )
            // Out of sight Android may take the memory back whenever it likes, and that is no fault.
            val last = stops.firstOrNull {
                it.reason in kinds && (it.reason != ApplicationExitInfo.REASON_LOW_MEMORY || it.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_VISIBLE)
            } ?: return none
            val why = kinds.getValue(last.reason)
            return why to "${Build.MODEL}, Android ${Build.VERSION.RELEASE}, ${last.reason}/${last.status}, ${last.pss / 1024} MB, ${last.description.orEmpty().take(160)}"
        } catch (e: Exception) {
            return none
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("window.hexwakeBack ? window.hexwakeBack() : false") { handled ->
            if (handled != "true") finish()
        }
    }

    override fun onPause() {
        super.onPause()
        visible = false
        updater.pause()
        web.evaluateJavascript("window.hexwakeHide?.(true)", null)
        web.onPause()
    }

    override fun onResume() {
        super.onResume()
        visible = true
        web.onResume()
        if (lost) {
            lost = false
            open("away")
        }
        web.evaluateJavascript("window.hexwakeHide?.(false)", null)
        updater.resume()
    }

    override fun onDestroy() {
        updater.close()
        web.destroy()
        super.onDestroy()
    }

    /** What the page may ask of the app. */
    private inner class Bridge {
        @JavascriptInterface
        fun update() = runOnUiThread { updater.start() }

        @JavascriptInterface
        fun look() = updater.look()

        @JavascriptInterface
        fun fix(reason: String) = runOnUiThread { updater.fix(reason) }

        /** Lets the player pick how to send the code of their room. */
        @JavascriptInterface
        fun share(text: String) = runOnUiThread {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
            try {
                startActivity(Intent.createChooser(send, null))
            } catch (e: ActivityNotFoundException) {
                // Nothing on this phone can send text. The code is on the screen too.
            }
        }

        /** While friends are at the table the screen stays on, because a sleeping phone loses its connection. */
        @JavascriptInterface
        fun awake(on: Boolean) = runOnUiThread {
            if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }

    private companion object {
        val TABLE = Color.rgb(0x0d, 0x0c, 0x11)
    }
}
