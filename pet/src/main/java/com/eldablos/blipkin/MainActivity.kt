package com.eldablos.blipkin

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.AtomicFile
import android.util.Base64
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONObject
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread
import kotlin.math.sqrt

/**
 * Hosts the game, which lives in assets/game, and gives it what a web page cannot have on its own:
 * a durable save file, notifications, a widget, vibration, shake, steps and speech.
 */
class MainActivity : Activity(), SensorEventListener {

    private lateinit var web: WebView
    private lateinit var sensors: SensorManager
    private val main = Handler(Looper.getMainLooper())
    private val prefs by lazy { getSharedPreferences("shell", Context.MODE_PRIVATE) }
    private val saveFile by lazy { AtomicFile(File(filesDir, "save.json")) }
    private val updater by lazy {
        Updater(File(filesDir, "update"), UPDATES) { try { assets.open("game/$it") } catch (e: java.io.IOException) { null } }
    }
    private val updating = AtomicBoolean()
    @Volatile private var started = false
    private var ready = false
    private var recognizer: SpeechRecognizer? = null
    private var stepsWaiting = 0
    private var lastJolt = 0L
    private var askedAt = 0L
    private var jolts = 0

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        sensors = getSystemService(SensorManager::class.java)
        web = WebView(this).apply {
            setBackgroundColor(Color.rgb(0x37, 0x26, 0x4F))
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isLongClickable = false
            isHapticFeedbackEnabled = false
            settings.javaScriptEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mediaPlaybackRequiresUserGesture = false
            settings.textZoom = 100
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
                // The page itself never reaches the internet: it gets game files from this phone, and nothing else.
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                    val u = request.url
                    if (u.scheme != "https" && u.scheme != "http") return null
                    val path = if (u.host == HOME) u.path?.removePrefix("/game/") else null
                    val file = path?.let { updater.open(it) }
                        ?: return WebResourceResponse("text/plain", "utf-8", 404, "Not here", emptyMap(), ByteArray(0).inputStream())
                    val type = when (path.substringAfterLast('.')) { "html" -> "text/html"; "js" -> "text/javascript"; "css" -> "text/css"; "png" -> "image/png"; else -> "application/json" }
                    return WebResourceResponse(type, "utf-8", 200, "OK", mapOf("Cache-Control" to "no-store"), file)
                }

                override fun onPageFinished(view: WebView, url: String) {
                    ready = true
                    view.requestApplyInsets()
                    // Slow phones may take a while to load, so an update is only timed from here.
                    if (url.startsWith("https://$HOME/") && !started) { main.removeCallbacks(rescue); main.postDelayed(rescue, 15_000) }
                }

                // Android may end the page's process when memory is short. The save is on disk, so start the page again.
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    Log.w("Blipkin", "Page process ended, crashed=${detail.didCrash()}")
                    ready = false
                    if (detail.didCrash() && !started && updater.code() > appCode()) dropUpdate()
                    val now = SystemClock.elapsedRealtime()
                    val again = now - lastGone > 30_000
                    lastGone = now
                    if (again) recreate() else finish()
                    return true
                }
            }
            addJavascriptInterface(Bridge(), "Android")
        }
        val root = FrameLayout(this)
        root.setBackgroundColor(Color.rgb(0x37, 0x26, 0x4F))
        root.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)
        fitScreen(root)
        loadGame()
    }

    /** Opens the downloaded game if it is newer than the one inside the app. */
    private fun loadGame() {
        ready = false
        started = false
        val code = updater.code()
        main.removeCallbacks(rescue)
        if (code > appCode()) {
            web.loadUrl("https://$HOME/game/index.html")
            main.postDelayed(rescue, 120_000)
        } else {
            if (code > 0) updater.clear()   // a newer app was installed since
            web.loadUrl("file:///android_asset/game/index.html")
        }
    }

    /** An update that never gets going is thrown away, and the game inside the app takes over again. */
    private val rescue: Runnable = object : Runnable {
        override fun run() {
            if (started || isDestroyed) return
            if (!visible) { main.postDelayed(this, 15_000); return }
            dropUpdate()
            loadGame()
        }
    }

    private fun dropUpdate() {
        Log.w("Blipkin", "Update did not start, going back")
        updater.clear()
        prefs.edit().putBoolean("updateFailed", true).apply()
    }

    private fun appCode() = packageManager.getPackageInfo(packageName, 0).let { if (Build.VERSION.SDK_INT >= 28) it.longVersionCode.toInt() else @Suppress("DEPRECATION") it.versionCode }

    private fun tellUpdate(o: JSONObject) { main.post { js("Phone.update($o)") } }

    /** Does one update job at a time, off the main thread. */
    private fun updateJob(work: () -> Unit) {
        if (!updating.compareAndSet(false, true)) return
        thread {
            try { work() } catch (e: Exception) {
                Log.w("Blipkin", "Update", e)
                tellUpdate(JSONObject().put("s", "error"))
            } finally { updating.set(false) }
        }
    }

    /** Draws edge to edge, tells the page how much the notch and gesture bar cover, and makes room for the keyboard. */
    @Suppress("DEPRECATION")
    private fun fitScreen(root: View) {
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.hide(WindowInsets.Type.statusBars())
        } else {
            window.addFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS)
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        }
        root.setOnApplyWindowInsetsListener { _, insets ->
            val top: Int
            val bottom: Int
            var keyboard = 0
            if (Build.VERSION.SDK_INT >= 30) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                top = bars.top
                bottom = bars.bottom
                keyboard = insets.getInsets(WindowInsets.Type.ime()).bottom
            } else {
                top = insets.systemWindowInsetTop
                val low = insets.systemWindowInsetBottom
                if (low > 200 * resources.displayMetrics.density) { keyboard = low; bottom = 0 } else bottom = low
            }
            val box = web.layoutParams as FrameLayout.LayoutParams
            if (box.bottomMargin != keyboard) {
                box.bottomMargin = keyboard
                web.layoutParams = box
            }
            val d = resources.displayMetrics.density
            js("Phone.inset(${(top / d).toInt()}, ${if (keyboard > 0) 0 else (bottom / d).toInt()})")
            insets
        }
    }

    private fun js(code: String, done: ((String) -> Unit)? = null) {
        if (!ready) return
        web.evaluateJavascript("window.Phone ? ($code) : null") { done?.invoke(it) }
    }

    override fun onResume() {
        super.onResume()
        visible = true
        web.onResume()
        Care.clear(this)
        js("Phone.resume()")
        sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)?.let { sensors.registerListener(this, it, SensorManager.SENSOR_DELAY_UI) }
        startSteps()
    }

    override fun onPause() {
        visible = false
        sensors.unregisterListener(this)
        recognizer?.cancel()
        // Let the game save and plan its notifications before the page is frozen.
        if (ready) js("Phone.pause()") { if (!visible) web.onPause() } else web.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        main.removeCallbacks(rescue)
        recognizer?.destroy()
        web.destroy()
        super.onDestroy()
    }

    @Deprecated("Still the simplest way to let the page close its own panels first")
    override fun onBackPressed() {
        if (!ready) return finish()
        js("Phone.back()") { if (it != "true") moveTaskToBack(true) }
    }

    // ---- shake and steps ----

    private fun startSteps() {
        val sensor = sensors.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) ?: return
        if (prefs.getBoolean("steps", false) && canCountSteps()) sensors.registerListener(this, sensor, SensorManager.SENSOR_DELAY_UI)
    }

    private fun canCountSteps() = Build.VERSION.SDK_INT < 29 || checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    override fun onSensorChanged(e: SensorEvent) {
        if (e.sensor.type == Sensor.TYPE_STEP_COUNTER) {
            // The sensor reports a total since the phone started, so only the difference counts.
            val total = e.values[0].toInt()
            val before = prefs.getInt("stepTotal", -1)
            prefs.edit().putInt("stepTotal", total).apply()
            val fresh = if (before < 0) 0 else if (total < before) total else total - before
            if (fresh <= 0) return
            if (stepsWaiting == 0) main.postDelayed({
                val n = stepsWaiting
                stepsWaiting = 0
                if (ready) js("Phone.steps($n)")
            }, 3000)
            stepsWaiting += fresh
            return
        }
        val (x, y, z) = e.values
        if (sqrt(x * x + y * y + z * z) < 2.3f * SensorManager.GRAVITY_EARTH) return
        val now = System.currentTimeMillis()
        if (now - lastJolt < 120) return
        jolts = if (now - lastJolt < 700) jolts + 1 else 1
        lastJolt = now
        if (jolts >= 3) { jolts = 0; js("Phone.shake()") }
    }

    // ---- speech ----

    private fun listen() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), ASK_MIC)
            return
        }
        val onPhone = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this)
        val r = recognizer ?: (if (onPhone) SpeechRecognizer.createOnDeviceSpeechRecognizer(this) else SpeechRecognizer.createSpeechRecognizer(this)).also { recognizer = it }
        r.setRecognitionListener(object : RecognitionListener {
            override fun onResults(b: Bundle?) = heard(b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull())
            override fun onError(error: Int) = heard(null)
            override fun onReadyForSpeech(p: Bundle?) = Unit
            override fun onBeginningOfSpeech() = Unit
            override fun onRmsChanged(v: Float) = Unit
            override fun onBufferReceived(b: ByteArray?) = Unit
            override fun onEndOfSpeech() = Unit
            override fun onPartialResults(b: Bundle?) = Unit
            override fun onEvent(t: Int, b: Bundle?) = Unit
        })
        r.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true))
    }

    private fun heard(text: String?) = js("Phone.heard(${if (text == null) "null" else JSONObject.quote(text)})")

    override fun onRequestPermissionsResult(code: Int, names: Array<out String>, results: IntArray) {
        val ok = results.firstOrNull() == PackageManager.PERMISSION_GRANTED
        when (code) {
            ASK_MIC -> if (ok) listen() else heard(null)
            ASK_STEPS -> if (ok) { prefs.edit().putBoolean("steps", true).apply(); startSteps() }
            // An answer nobody had time to give means Android has stopped asking, so only its settings page can help.
            ASK_NOTIFY -> { if (!ok && SystemClock.elapsedRealtime() - askedAt < 400) notifySettings(); js("Phone.asked($ok)") }
        }
    }

    private fun notifySettings() = startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))

    /** Everything the page may ask of the phone. These run on a background thread. */
    private inner class Bridge {
        @JavascriptInterface fun load(): String = try { saveFile.readFully().toString(Charsets.UTF_8) } catch (e: java.io.IOException) { "" }

        @JavascriptInterface fun save(text: String) {
            synchronized(saveFile) {
                val out = saveFile.startWrite()
                try { out.write(text.toByteArray()); saveFile.finishWrite(out) } catch (e: java.io.IOException) { Log.w("Blipkin", "Save failed", e); saveFile.failWrite(out) }
            }
        }

        @JavascriptInterface fun publish(json: String) = Care.publish(applicationContext, json)

        @JavascriptInterface fun vibrate(ms: Int) {
            getSystemService(Vibrator::class.java)?.takeIf { it.hasVibrator() }?.vibrate(VibrationEffect.createOneShot(ms.coerceIn(1, 400).toLong(), VibrationEffect.DEFAULT_AMPLITUDE))
        }

        @JavascriptInterface fun canListen() = SpeechRecognizer.isRecognitionAvailable(this@MainActivity)
        @JavascriptInterface fun listen() { main.post { this@MainActivity.listen() } }
        @JavascriptInterface fun steps() = 0
        @JavascriptInterface fun stepsReady() = prefs.getBoolean("steps", false) && canCountSteps()

        @JavascriptInterface fun askSteps() {
            main.post {
                if (canCountSteps()) { prefs.edit().putBoolean("steps", true).apply(); startSteps() }
                else if (Build.VERSION.SDK_INT >= 29) requestPermissions(arrayOf(Manifest.permission.ACTIVITY_RECOGNITION), ASK_STEPS)
            }
        }

        @JavascriptInterface fun askNotify() {
            main.post {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    askedAt = SystemClock.elapsedRealtime()
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), ASK_NOTIFY)
                } else if (!Care.allowed(this@MainActivity)) notifySettings()
            }
        }

        @JavascriptInterface fun health(): String = Care.health(applicationContext)
        @JavascriptInterface fun testNotify() = Care.test(applicationContext)

        /** Hands a picture made by the game to whichever app the player picks. */
        @JavascriptInterface fun sharePicture(png: String) {
            try {
                PhotoProvider.file(applicationContext).apply { parentFile?.mkdirs() }.writeBytes(Base64.decode(png, Base64.DEFAULT))
            } catch (e: Exception) {
                Log.w("Blipkin", "Could not write the picture", e)
                return
            }
            main.post {
                val uri = PhotoProvider.uri(applicationContext)
                val send = Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                send.clipData = ClipData.newRawUri(null, uri)
                startActivity(Intent.createChooser(send, null).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
            }
        }

        // ---- updates: only ever when the player presses the button ----

        @JavascriptInterface fun started() {
            started = true
            if (prefs.getBoolean("updateFailed", false)) {
                prefs.edit().remove("updateFailed").apply()
                tellUpdate(JSONObject().put("s", "undone"))
            }
        }

        @JavascriptInterface fun updateCheck() = updateJob {
            val v = updater.check()
            tellUpdate(JSONObject().put("s", "found").put("v", JSONObject(v.text).apply { remove("files") }).put("full", v.shell > SHELL))
        }

        @JavascriptInterface fun updateGet() = updateJob {
            val v = updater.check()
            if (v.shell > SHELL || v.code <= appCode()) throw java.io.IOException("Nothing to take")
            updater.install(v) { n, all -> tellUpdate(JSONObject().put("s", "busy").put("n", n).put("all", all)) }
            // Save first, then start the page again with the new files.
            main.post { if (ready) js("Phone.pause()") { web.clearCache(true); loadGame() } else loadGame() }
        }

        /** For the rare update that needs a new app: opens its download page in the browser. */
        @JavascriptInterface fun updatePage() {
            main.post { try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(DOWNLOAD))) } catch (e: android.content.ActivityNotFoundException) { tellUpdate(JSONObject().put("s", "error")) } }
        }

        @JavascriptInterface fun share(text: String) {
            main.post { startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)) }
        }
    }

    companion object {
        @Volatile var visible = false
        private var lastGone = -60_000L
        /** What this app can do for the game. Keep in step with pet/tools/stamp.mjs. */
        private const val SHELL = 1
        private const val UPDATES = "https://eldablos.github.io/Trying/pet/src/main/assets/game/"
        private const val DOWNLOAD = "https://github.com/ElDablos/Trying/releases/tag/blipkin-latest"
        /** A made-up address reserved by Android for pages that live inside an app. */
        private const val HOME = "appassets.androidplatform.net"
        private const val ASK_MIC = 1
        private const val ASK_STEPS = 2
        private const val ASK_NOTIFY = 3
    }
}
