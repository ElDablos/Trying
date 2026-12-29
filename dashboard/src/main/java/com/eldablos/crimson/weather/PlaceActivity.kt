package com.eldablos.crimson.weather

import android.Manifest
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.widget.EditText
import android.widget.LinearLayout
import com.eldablos.crimson.DashboardStore
import com.eldablos.crimson.Place
import com.eldablos.crimson.RefreshJob
import com.eldablos.crimson.Weather
import com.eldablos.crimson.assistant.Page
import com.eldablos.crimson.core.Ui

/** Picks where the weather is for: wherever you are, a town you type, or one you used before. */
class PlaceActivity : Page() {
    private val main = Handler(Looper.getMainLooper())
    private var finding = false
    private var note: String? = null
    private var query = ""
    private var refused = false
    private lateinit var here: LinearLayout
    private lateinit var results: LinearLayout

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        build()
        if (intent.getBooleanExtra(FIND, false)) locate()
    }

    override fun onResume() {
        super.onResume()
        showHere()
    }

    private fun build() {
        page.removeAllViews()
        // The page holds the focus, so the keyboard waits until the box is tapped
        page.isFocusableInTouchMode = true
        page.requestFocus()
        head("Weather for", DashboardStore.place(this)?.name ?: "No place set yet") { finish() }
        here = section("Where I am")
        val search = section("Another town")
        val box = field("Town or city", query).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_WORDS
            addTextChangedListener(object : TextWatcher {
                override fun afterTextChanged(s: Editable) { typed(s.toString().trim()) }
                override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
                override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
            })
        }
        search.addView(box, Ui.lp(top = dp(10)))
        results = Ui.column(this)
        search.addView(results)
        val now = DashboardStore.place(this)
        val old = Where.recent(this).filter { it.name != now?.name }
        if (old.isNotEmpty()) section("Used before").apply { old.forEach { p -> line(p.name.substringBefore(','), p.name.substringAfterLast(", ", "")) { pick(p) } } }
        showHere()
    }

    private fun showHere() {
        while (here.childCount > 1) here.removeViewAt(1)
        val follows = Where.following(this)
        val town = DashboardStore.place(this)?.name?.substringBefore(',')
        val text = when {
            finding -> "Finding you. This can take a few seconds…"
            note != null -> note!!
            !Where.allowed(this) && refused -> "Location isn't allowed for Crimson. Turn it on in its permissions, then come back."
            !Where.on(this) -> "Location is off on your phone. Turn it on and tap the button."
            follows -> "On. The weather is for $town and moves with you."
            else -> "Turn this on and the weather follows you when you travel."
        }
        here.addView(Ui.text(this, text, 14f, if (follows && note == null && !finding) Ui.TEXT else Ui.MUTED).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(9)))
        if (finding) return
        here.buttons(when {
            !Where.allowed(this) && refused -> Ui.button(this, "Open permissions", primary = true) { appSettings() }
            !Where.on(this) -> Ui.button(this, "Turn on location", primary = true) { runCatching { startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)) } }
            else -> Ui.button(this, if (follows) "Check again now" else "Use my location", primary = !follows) { locate() }
        })
        if (follows && Where.allowed(this)) {
            if (Where.always(this)) here.addView(Ui.text(this, "The home screen keeps up too, even when you don't open the weather.", 13f, Ui.MUTED), Ui.lp(top = dp(10)))
            else here.line("Keep the home screen right too", "Set up") { askAlways() }
        }
    }

    private fun locate() {
        if (finding) return
        note = null
        if (!Where.allowed(this)) return requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), ASK)
        finding = true
        showHere()
        val app = applicationContext
        Thread {
            val r = Where.follow(app)
            if (r == Where.Found.MOVED) refresh(app)
            main.post {
                finding = false
                if (isDestroyed) return@post
                note = when (r) {
                    Where.Found.NOT_FOUND -> "Couldn't find you just now. Try near a window, or type your town below."
                    else -> null
                }
                build()
            }
        }.start()
    }

    private fun askAlways() {
        AlertDialog.Builder(this).setTitle("Keep the home screen right")
            .setMessage("Android opens Crimson's location page. Choose \"Allow all the time\".\n\nCrimson then checks your area about every half hour, with the forecast. Without it, the place updates whenever you open the weather.")
            .setPositiveButton("Continue") { _, _ -> requestPermissions(arrayOf(Manifest.permission.ACCESS_BACKGROUND_LOCATION), ALWAYS) }
            .setNegativeButton("Not now", null).show()
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, permissions, results)
        if (code == ASK) { if (Where.allowed(this)) locate() else { refused = true; showHere() } } else showHere()
    }

    private fun appSettings() = runCatching { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null))) }

    // --- Search as you type ---

    private val look = Runnable {
        val q = query
        Thread {
            val found = runCatching { Weather.searchPlaces(q) }.getOrNull()
            main.post { if (!isDestroyed && q == query) show(found, q) }
        }.start()
    }

    private fun typed(q: String) {
        if (q == query) return
        query = q
        main.removeCallbacks(look)
        if (q.length < 2) results.removeAllViews() else main.postDelayed(look, 350)
    }

    private fun show(found: List<Place>?, q: String) {
        results.removeAllViews()
        if (found.isNullOrEmpty()) {
            results.addView(Ui.text(this, if (found == null) "Couldn't search. Check your connection." else "No town called \"$q\".", 14f, Ui.MUTED), Ui.lp(top = dp(12)))
            return
        }
        found.forEach { p -> results.line(p.name.substringBefore(','), p.name.substringAfter(", ", "")) { pick(p) } }
    }

    private fun pick(p: Place) {
        val app = applicationContext
        Where.choose(app, p)
        Thread { refresh(app) }.start()
        finish()
    }

    override fun onDestroy() {
        super.onDestroy()
        main.removeCallbacksAndMessages(null)
    }

    companion object {
        private const val FIND = "find"
        private const val ASK = 1
        private const val ALWAYS = 2
        /** [find]: starts looking for you straight away. */
        fun intent(c: Context, find: Boolean = false) = Intent(c, PlaceActivity::class.java).putExtra(FIND, find)
        private fun refresh(app: Context) = RefreshJob.refresh(app)
    }
}
