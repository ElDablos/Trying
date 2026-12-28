package com.eldablos.crimson.alarm

import android.app.Activity
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import com.eldablos.crimson.HudDrawable
import com.eldablos.crimson.core.Hud
import com.eldablos.crimson.core.HudKit
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.util.Locale

/**
 * The alarm, full screen over the lock screen: the reactor dial with the time and the series, the morning in
 * three readouts (when to leave, your line, the weather), a big Snooze, and slide to stop. For a work series,
 * "I'm up" stops it and skips the rest. Works whichever way the phone's held. Volume keys snooze; Back does nothing. Reads only what the ringing
 * service holds, so it works straight after a restart, before the phone's unlocked.
 */
class AlarmActivity : Activity() {
    private val main = Handler(Looper.getMainLooper())
    private lateinit var dial: ReactorClock
    private lateinit var head: TextView
    private lateinit var title: TextView
    private lateinit var readouts: LinearLayout
    private lateinit var skip: TextView
    private val tick = object : Runnable {
        override fun run() {
            dial.time = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"))
            main.postDelayed(this, 5_000)
        }
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setShowWhenLocked(true)
        setTurnScreenOn(true)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.setDecorFitsSystemWindows(false)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        setContentView(build())
        show()
    }

    /** Turned, folded or resized: laid out again for the new shape, still ringing. */
    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        setContentView(build())
        show()
    }

    /**
     * Upright: the dial over the buttons. Sideways: the dial on the left, the buttons on the right. Either way
     * the buttons take the room they need first and the dial gets what's left, so Stop is always on the screen.
     */
    private fun build(): View {
        val d = resources.displayMetrics.density
        val bounds = windowManager.currentWindowMetrics.bounds
        val wide = bounds.width() > bounds.height()
        val tall = bounds.height() / d
        val root = FrameLayout(this).apply { background = HudDrawable(HudDrawable.Kind.BACKDROP, d) }
        val all = LinearLayout(this).apply { orientation = if (wide) LinearLayout.HORIZONTAL else LinearLayout.VERTICAL; gravity = Gravity.CENTER }
        root.addView(all, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        root.setOnApplyWindowInsetsListener { _, insets ->
            val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            val edge = if (wide) dp(10) else dp(18)
            all.setPadding(bars.left + dp(20), bars.top + edge, bars.right + dp(20), bars.bottom + edge)
            insets
        }
        fun column() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL or Gravity.CENTER_VERTICAL }
        val face = column()
        val controls = column()
        if (wide) {
            all.addView(face, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))
            all.addView(controls, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1.15f).apply { marginStart = dp(20) })
        } else {
            all.addView(face, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
            all.addView(controls, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        }
        head = TextView(this).apply { textSize = 11f; typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD); letterSpacing = if (wide) .16f else .26f; gravity = Gravity.CENTER; maxLines = 1 }
        face.addView(head)
        dial = ReactorClock(this, live = true)
        face.addView(dial, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f).apply { topMargin = dp(4) })

        // In a short window (split screen, a small pop-up) the words go before the buttons do.
        val roomy = tall >= if (wide) 330 else 560
        title = TextView(this).apply { textSize = if (wide) 20f else 22f; setTextColor(Color.WHITE); typeface = Hud.MEDIUM; gravity = Gravity.CENTER; maxLines = if (wide) 1 else 2; ellipsize = android.text.TextUtils.TruncateAt.END }
        controls.addView(title)
        readouts = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; visibility = if (roomy) View.VISIBLE else View.GONE }
        controls.addView(readouts, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(if (wide) 8 else 16) })
        // Snooze: big, the easy one to hit.
        controls.addView(TextView(this).apply {
            text = "SNOOZE  ${Alarms.snoozeMinutes(this@AlarmActivity)} MIN"
            textSize = 17f; setTextColor(Color.WHITE); typeface = Typeface.create("sans-serif", Typeface.BOLD); letterSpacing = .22f; gravity = Gravity.CENTER; maxLines = 1
            background = HudDrawable(HudDrawable.Kind.OUTLINE, d)
            setOnClickListener { AlarmService.send(this@AlarmActivity, AlarmService.ACTION_SNOOZE) }
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(if (wide) 54 else 64)).apply { topMargin = dp(if (wide) 10 else if (roomy) 28 else 10) })
        // Stop: slide, so it can't happen by accident.
        controls.addView(SlideToStop(this) { AlarmService.send(this, AlarmService.ACTION_STOP) },
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(if (wide) 66 else 76)).apply { topMargin = dp(if (wide) 10 else 14) })
        skip = TextView(this).apply {
            textSize = 14f; setTextColor(0xFFCDBFC1.toInt()); gravity = Gravity.CENTER; maxLines = 1
            setPadding(0, dp(if (wide) 8 else 14), 0, dp(4))
            setOnClickListener { AlarmService.send(this@AlarmActivity, AlarmService.ACTION_SKIP_REST) }
        }
        controls.addView(skip)
        return root
    }

    /** A readout: a small label over a value, in a cut-corner box. */
    private fun readout(label: String, value: String): View {
        val d = resources.displayMetrics.density
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = HudDrawable(HudDrawable.Kind.INPUT, d)
            setPadding(dp(10), dp(9), dp(8), dp(10))
            addView(TextView(context).apply { text = label.uppercase(Locale.UK); textSize = 9f; setTextColor(HudKit.DUST); typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD); letterSpacing = .16f; maxLines = 1 })
            addView(TextView(context).apply { text = value; textSize = 15f; setTextColor(Color.WHITE); typeface = Hud.MEDIUM; maxLines = 2; setPadding(0, dp(3), 0, 0) })
        }
    }

    /** "Leave by 07:15 · Jubilee: good service · rain 60% at 17:00, take a coat" as labelled readouts. */
    private fun parts(brief: String?): List<Pair<String, String>> = brief.orEmpty().split(" · ").filter { it.isNotBlank() }.take(3).map { p ->
        when {
            p.startsWith("Leave by ", true) -> "Leave by" to p.removePrefix("Leave by ").trim()
            ':' in p && !p.first().isDigit() -> p.substringBefore(':').trim() to p.substringAfter(':').trim().replaceFirstChar { it.uppercase() }
            else -> "Weather" to p.trim().replaceFirstChar { it.uppercase() }
        }
    }

    private fun show() {
        val r = AlarmService.current
        if (r == null) { finishAndRemoveTask(); return }
        val today = LocalDate.now().format(DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)).uppercase(Locale.UK)
        head.text = if (r.snoozed) "◆ SNOOZE OVER  // $today" else "◆ WAKE UP  // $today"
        head.setTextColor(HudKit.HOT)
        dial.time = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"))
        dial.top = if (r.shift != null) "WORK" else "ALARM"
        dial.caption = if (r.of > 1 && r.shift != null) "ALARM ${r.index + 1} OF ${r.of}" else r.time.format(DateTimeFormatter.ofPattern("HH:mm"))
        dial.index = r.index
        dial.of = if (r.shift != null) r.of else 0
        title.text = r.shiftTimes?.let { "Shift $it" } ?: r.label
        readouts.removeAllViews()
        parts(r.brief).forEachIndexed { i, (l, v) ->
            readouts.addView(readout(l, v), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f).apply { if (i > 0) marginStart = dp(8) })
        }
        val left = r.of - r.index - 1
        skip.text = if (r.shift != null && left > 0) "I'm up · stop and skip the other $left" else ""
        skip.visibility = if (skip.text.isEmpty()) View.GONE else View.VISIBLE
    }

    override fun onStart() {
        super.onStart()
        AlarmService.onScreen = true
    }

    /** Swiped away or minimised while it's still ringing: Stop and Snooze go to the top of the screen instead. */
    override fun onStop() {
        AlarmService.onScreen = false
        if (AlarmService.current != null && !isFinishing && getSystemService(android.os.PowerManager::class.java)?.isInteractive != false) AlarmService.send(this, AlarmService.ACTION_SHOW)
        super.onStop()
    }

    override fun onResume() {
        super.onResume()
        AlarmService.listener = { main.post { show() } }
        main.post(tick)
        show()
    }

    override fun onPause() {
        main.removeCallbacks(tick)
        super.onPause()
    }

    override fun onDestroy() {
        AlarmService.listener = null
        super.onDestroy()
    }

    /** Volume keys snooze, as on most alarm clocks. */
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_VOLUME_DOWN || keyCode == KeyEvent.KEYCODE_VOLUME_UP) {
            AlarmService.send(this, AlarmService.ACTION_SNOOZE)
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // Back doesn't dismiss an alarm: Stop or Snooze does.
    }
}
