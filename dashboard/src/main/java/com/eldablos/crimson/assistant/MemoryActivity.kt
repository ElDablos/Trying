package com.eldablos.crimson.assistant

import android.app.AlertDialog
import android.view.Gravity
import android.view.ViewGroup
import android.widget.LinearLayout
import com.eldablos.crimson.HudDrawable
import com.eldablos.crimson.core.Memory
import com.eldablos.crimson.core.Theme
import com.eldablos.crimson.core.Hud
import com.eldablos.crimson.core.Ui
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Everything Jarvis has been told about you, to read, correct, add to or forget. */
class MemoryActivity : Page() {
    /** The one just forgotten, for Undo. */
    private var gone: Memory.Fact? = null

    override fun onResume() {
        super.onResume()
        render()
    }

    private fun render() {
        val at = scroller.scrollY
        page.removeAllViews()
        val facts = Memory.facts(this)
        val him = Agent.assistantName(this)
        head("What $him remembers", if (facts.isEmpty()) "Nothing yet" else "${facts.size} thing${if (facts.size == 1) "" else "s"} · only on this phone") { finish() }
        gone?.let { f ->
            page.addView(LinearLayout(this).apply {
                gravity = Gravity.CENTER_VERTICAL
                background = hud(HudDrawable.Kind.OUTLINE)
                setPadding(dp(14), dp(4), dp(4), dp(4))
                addView(Ui.text(context, "Forgot \"${f.key}\"", 14f, Ui.TEXT), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                addView(Ui.text(context, "UNDO", 13f, Theme.readable(Hud.HOT), Hud.MEDIUM).apply {
                    gravity = Gravity.CENTER
                    setOnClickListener { Memory.remember(context, f.key, f.value); gone = null; render() }
                }, LinearLayout.LayoutParams(dp(72), dp(44)))
            }, Ui.lp(top = dp(12)))
        }
        val day = DateTimeFormatter.ofPattern("d MMM", Locale.UK)
        facts.forEach { f ->
            val row = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; background = hud(HudDrawable.Kind.INPUT) }
            row.addView(Ui.column(this).apply {
                setPadding(dp(14), dp(12), dp(6), dp(12))
                addView(Ui.text(context, f.key.replaceFirstChar { it.uppercase() } + if (f.at > 0) "  ·  " + Instant.ofEpochMilli(f.at).atZone(ZoneId.systemDefault()).format(day) else "", 12.5f, Ui.MUTED))
                addView(Ui.text(context, f.value, 16f, Ui.TEXT).apply { setLineSpacing(0f, 1.15f) }, Ui.lp(top = dp(5)))
                setOnClickListener { edit(f) }
            }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            row.addView(Ui.text(this, "✕", 15f, Ui.MUTED).apply {
                gravity = Gravity.CENTER
                contentDescription = "Forget ${f.key}"
                setOnClickListener { Memory.forget(context, f.key); gone = f; render() }
            }, LinearLayout.LayoutParams(dp(48), dp(52)))
            page.addView(row, Ui.lp(top = dp(10)))
        }
        if (facts.isEmpty()) section("Teach me something", "Say it in chat (\"remember that my manager is Sam\"), or add it here.")
        page.addView(Ui.button(this, "Add something", primary = true) { edit(null) }, Ui.lp(top = dp(16)))
        page.addView(Ui.text(this, "Your alarms, pay and journey times are kept in settings. This page is everything else you've told $him.", 12.5f, Ui.MUTED).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(14)))
        scroller.post { scroller.scrollTo(0, at) }
    }

    private fun edit(f: Memory.Fact?) {
        val what = field("What it's about (e.g. my manager)", f?.key.orEmpty())
        val value = field("What to remember", f?.value.orEmpty()).apply { isSingleLine = false; maxLines = 5 }
        val box = Ui.column(this).apply { setPadding(dp(20), dp(10), dp(20), 0); addView(what); addView(value, Ui.lp(top = dp(10))) }
        AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle(if (f == null) "Remember this" else "Change it").setView(box)
            .setPositiveButton("Save") { _, _ ->
                val k = what.text.toString().trim()
                val v = value.text.toString().trim()
                if (k.isNotEmpty() && v.isNotEmpty()) {
                    // Renamed: the old one goes, exactly (never a near match).
                    if (f != null && !f.key.equals(k, true)) Memory.forget(this, f.key)
                    Memory.remember(this, k, v)
                    gone = null
                    render()
                }
            }.setNegativeButton("Cancel", null).show()
    }
}
