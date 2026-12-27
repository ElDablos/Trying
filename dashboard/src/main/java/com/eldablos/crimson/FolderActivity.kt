package com.eldablos.crimson

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Toast
import com.eldablos.crimson.core.Hud
import com.eldablos.crimson.core.Theme
import com.eldablos.crimson.core.Ui

/**
 * The sheet that files apps into the home-screen folders, one app at a time: the app on top, every folder
 * below with what's in it, the likeliest first. One tap files the app and moves on to the next.
 */
class FolderActivity : Activity() {
    private lateinit var panel: LinearLayout
    private lateinit var pack: IconPack
    private var apps: List<ComponentName> = emptyList()
    private var at = 0
    /** The last app filed and where, for Undo. */
    private var last: Pair<ComponentName, Int>? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Theme.load(this)
        pack = IconPack.load(this)
        window.setDecorFitsSystemWindows(false)
        val root = FrameLayout(this).apply { setOnClickListener { finish() } }
        panel = Ui.column(this).apply {
            background = Ui.rounded(Ui.SHEET, Ui.dp(context, 28).toFloat(), Ui.EDGE, Ui.dp(context, 1).toFloat())
            val p = Ui.dp(context, 18)
            setPadding(p, Ui.dp(context, 10), p, p)
            isClickable = true
        }
        val scroll = ScrollView(this).apply { isVerticalScrollBarEnabled = false; addView(panel) }
        val m = Ui.dp(this, 10)
        root.addView(scroll, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM).apply { setMargins(m, Ui.dp(this@FolderActivity, 60), m, m) })
        root.setOnApplyWindowInsetsListener { _, insets ->
            (scroll.layoutParams as FrameLayout.LayoutParams).bottomMargin = insets.getInsets(WindowInsets.Type.systemBars()).bottom + m
            scroll.requestLayout()
            insets
        }
        setContentView(root)
        load(intent)
        at = savedInstanceState?.getInt("at") ?: 0
        show()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        load(intent)
        at = 0
        last = null
        show()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putInt("at", at)
    }

    private fun load(intent: Intent) {
        val named = intent.getStringArrayExtra(EXTRA_APPS)?.mapNotNull(ComponentName::unflattenFromString)
        val filed = NewApps.folders(this).flatMap { it.packages }.toSet()
        apps = named?.filter { it.packageName !in filed } ?: NewApps.unfiled(this)
    }

    private fun label(app: ComponentName): String? = try {
        packageManager.getActivityInfo(app, 0).loadLabel(packageManager).toString()
    } catch (e: Exception) {
        null
    }

    private fun show() {
        // Skips anything uninstalled since.
        while (at < apps.size && label(apps[at]) == null) at++
        val app = apps.getOrNull(at)
        val folders = NewApps.folders(this)
        if (app == null || folders.isEmpty()) {
            Toast.makeText(this, if (folders.isEmpty()) "Add an App Strip to your home screen first" else "Every app has a home", Toast.LENGTH_SHORT).show()
            finish()
            return
        }
        val name = label(app).orEmpty()
        panel.removeAllViews()
        panel.addView(View(this).apply { background = Ui.rounded(0x33FFFFFF, Ui.dp(context, 3).toFloat()) },
            LinearLayout.LayoutParams(Ui.dp(this, 40), Ui.dp(this, 5)).apply { gravity = Gravity.CENTER_HORIZONTAL; bottomMargin = Ui.dp(this@FolderActivity, 16) })
        val head = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL }
        head.addView(icon(app, 52), LinearLayout.LayoutParams(Ui.dp(this, 52), Ui.dp(this, 52)))
        head.addView(Ui.column(this).apply {
            addView(Ui.text(context, name, 21f, Ui.TEXT, Hud.MEDIUM).apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END })
            addView(Ui.text(context, "Which folder?" + if (apps.size > 1) "  ·  ${at + 1} of ${apps.size}" else "", 13.5f, Ui.MUTED), Ui.lp(top = Ui.dp(context, 5)))
        }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = Ui.dp(this@FolderActivity, 14) })
        panel.addView(head, Ui.lp(bottom = Ui.dp(this, 10)))

        NewApps.rank(app.packageName, name, folders).chunked(2).forEachIndexed { r, pair ->
            val tiles = pair.mapIndexed { i, f -> tile(app, f, best = r == 0 && i == 0) as View }.toMutableList()
            // A blank keeps an odd last folder the same width as the rest.
            if (tiles.size == 1) tiles += View(this)
            panel.addView(Ui.row(this, *tiles.toTypedArray()), Ui.lp(top = Ui.dp(this, 8)))
        }
        val undo = last
        val buttons = mutableListOf<View>()
        if (undo != null) buttons += Ui.button(this, "Undo last") {
            StripStore.take(this, undo.second, undo.first)
            redraw(undo.second)
            at = apps.indexOf(undo.first).coerceAtLeast(0)
            last = null
            show()
        }
        buttons += Ui.button(this, if (apps.size > 1) "Skip" else "Not now") {
            NewApps.dismiss(this, app)
            at++
            if (at >= apps.size) finish() else show()
        }
        if (apps.size > 1) buttons += Ui.button(this, "Done") { finish() }
        panel.addView(Ui.row(this, *buttons.toTypedArray()), Ui.lp(top = Ui.dp(this, 14)))
    }

    private fun icon(app: ComponentName, dp: Int) = ImageView(this).apply { setImageBitmap(pack.icon(context, app, Ui.dp(context, dp))) }

    /** A folder: its name, how many apps it holds, and the first few of them. */
    private fun tile(app: ComponentName, folder: NewApps.Folder, best: Boolean): View {
        val r = Ui.dp(this, 18).toFloat()
        val spots = StripStore.spots(this, folder.id).filterNotNull()
        return Ui.column(this).apply {
            val p = Ui.dp(context, 14)
            setPadding(p, p, p, p)
            background = Ui.pressable(if (best) Ui.rounded(Hud.alpha(Hud.HOT, .20f), r, Hud.alpha(Hud.HOT, .6f), Ui.dp(context, 1).toFloat())
                else Ui.rounded(Ui.SURFACE, r, Ui.EDGE, Ui.dp(context, 1).toFloat()))
            addView(Ui.text(context, folder.name, 15f, Ui.TEXT, Hud.MEDIUM).apply { letterSpacing = .08f; maxLines = 1 })
            addView(Ui.text(context, if (best) "Best match" else if (spots.size == 1) "1 app" else "${spots.size} apps", 12f, if (best) Ui.accent else Ui.MUTED), Ui.lp(top = Ui.dp(context, 4)))
            addView(LinearLayout(context).apply {
                spots.take(4).forEach { addView(icon(it, 24), LinearLayout.LayoutParams(Ui.dp(context, 24), Ui.dp(context, 24)).apply { marginEnd = Ui.dp(context, 5) }) }
            }, Ui.lp(h = Ui.dp(context, 24), top = Ui.dp(context, 10)))
            contentDescription = "Add to ${folder.name}"
            setOnClickListener {
                if (!StripStore.add(context, folder.id, app)) {
                    Toast.makeText(context, "${folder.name} is full", Toast.LENGTH_SHORT).show()
                    return@setOnClickListener
                }
                it.performHapticFeedback(HapticFeedbackConstants.CONFIRM)
                redraw(folder.id)
                NewApps.dismiss(context, app)
                last = app to folder.id
                at++
                if (at >= apps.size) {
                    Toast.makeText(context, "Added to ${folder.name}", Toast.LENGTH_SHORT).show()
                    finish()
                } else show()
            }
        }
    }

    private fun redraw(folder: Int) = StripWidgetProvider.update(this, AppWidgetManager.getInstance(this), folder)

    companion object {
        private const val EXTRA_APPS = "apps"

        /** The sheet for [apps], or for every app that's in no folder when null. */
        fun intent(c: Context, apps: List<ComponentName>?): Intent = Intent(c, FolderActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            .also { i -> apps?.let { i.putExtra(EXTRA_APPS, it.map { a -> a.flattenToString() }.toTypedArray()) } }
    }
}
