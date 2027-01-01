package com.eldablos.hexwake

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.view.WindowInsets
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject

/** Hosts the game, which lives in assets/game and runs without a network connection. Only [Updater] goes online. */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private lateinit var updater: Updater

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Serving assets from an https address lets the page use modules, fetch and saved games.
        val assets = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this).apply {
            setBackgroundColor(TABLE)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false   // the menu music starts with the game
            settings.textZoom = 100
            settings.blockNetworkLoads = true   // the page itself stays offline
            isVerticalScrollBarEnabled = false
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    assets.shouldInterceptRequest(request.url)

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
        }

        updater = Updater(this) { state, percent, reason, detail ->
            val said = JSONObject.quote(detail)   // comes from outside, so it must stay text
            runOnUiThread { if (!isDestroyed) web.evaluateJavascript("window.hexwakeUpdate?.('$state', $percent, '$reason', $said)", null) }
        }
        web.addJavascriptInterface(Bridge(), "HexwakeApp")

        val root = FrameLayout(this).apply {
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
        val version = packageManager.getPackageInfo(packageName, 0).versionName
        web.loadUrl("https://appassets.androidplatform.net/assets/game/index.html?v=$version")
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("window.hexwakeBack ? window.hexwakeBack() : false") { handled ->
            if (handled != "true") finish()
        }
    }

    override fun onPause() {
        super.onPause()
        updater.pause()
        web.evaluateJavascript("window.hexwakeHide?.(true)", null)
        web.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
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
    }

    private companion object {
        val TABLE = Color.rgb(0x0d, 0x0c, 0x11)
    }
}
