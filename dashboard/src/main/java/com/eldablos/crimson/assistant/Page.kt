package com.eldablos.crimson.assistant

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.text.InputType
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import com.eldablos.crimson.HudDrawable
import com.eldablos.crimson.core.Hud
import com.eldablos.crimson.core.Theme
import com.eldablos.crimson.core.Ui
import java.util.Locale

/** A scrolling page in the app's console look, built in code: a back arrow and title, then cut-corner panels. */
abstract class Page : Activity() {
    protected lateinit var page: LinearLayout
    protected lateinit var scroller: ScrollView
    protected fun dp(v: Int) = Ui.dp(this, v)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Theme.load(this)
        window.setDecorFitsSystemWindows(false)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        page = Ui.column(this).apply { setPadding(dp(16), dp(8), dp(16), dp(40)) }
        scroller = ScrollView(this).apply {
            background = hud(HudDrawable.Kind.BACKDROP)
            isVerticalScrollBarEnabled = false
            addView(page)
            setOnApplyWindowInsetsListener { v, insets ->
                val bars = insets.getInsets(WindowInsets.Type.systemBars())
                v.setPadding(0, bars.top, 0, maxOf(bars.bottom, insets.getInsets(WindowInsets.Type.ime()).bottom))
                insets
            }
        }
        setContentView(scroller)
    }

    protected fun hud(kind: HudDrawable.Kind) = HudDrawable(kind, resources.displayMetrics.density)

    protected fun head(title: String, sub: String? = null, back: () -> Unit) {
        val head = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(0, dp(6), 0, dp(4)) }
        head.addView(Ui.text(this, "‹", 28f, Ui.TEXT).apply {
            gravity = Gravity.CENTER
            contentDescription = "Back"
            setOnClickListener { back() }
        }, LinearLayout.LayoutParams(dp(44), dp(48)))
        head.addView(Ui.column(this).apply {
            addView(Ui.text(context, title, 23f, Ui.TEXT, Hud.MEDIUM))
            sub?.let { addView(Ui.text(context, it, 13f, Ui.MUTED), Ui.lp(top = dp(4))) }
        }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(4) })
        page.addView(head)
    }

    protected fun section(title: String, sub: String? = null): LinearLayout {
        val box = Ui.column(this).apply {
            background = hud(HudDrawable.Kind.CARD)
            setPadding(dp(16), dp(15), dp(16), dp(15))
        }
        box.addView(Ui.text(this, "◆ ${title.uppercase(Locale.UK)}", 11.5f, Theme.readable(Hud.HOT), android.graphics.Typeface.create(android.graphics.Typeface.MONOSPACE, android.graphics.Typeface.BOLD)).apply { letterSpacing = .12f })
        sub?.let { box.addView(Ui.text(this, it, 13.5f, Ui.MUTED).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(8))) }
        page.addView(box, Ui.lp(top = dp(12)))
        return box
    }

    protected fun LinearLayout.line(left: String, right: String, color: Int = Ui.MUTED, onClick: (() -> Unit)? = null) {
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            minimumHeight = dp(48)
        }
        row.addView(Ui.text(context, left, 15f, Ui.TEXT), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        row.addView(Ui.text(context, right + if (onClick != null) "  ›" else "", 14f, color).apply { gravity = Gravity.END; maxWidth = (resources.displayMetrics.widthPixels * .5f).toInt() })
        onClick?.let { c -> row.isClickable = true; row.setOnClickListener { c() } }
        addView(View(context).apply { setBackgroundColor(Color.argb(15, 255, 255, 255)) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)).apply { topMargin = dp(6) })
        addView(row)
    }

    protected fun LinearLayout.buttons(vararg b: TextView) = addView(Ui.row(context, *b), Ui.lp(top = dp(10)))

    protected fun field(hint: String, value: String = "", number: Boolean = false) = EditText(this).apply {
        setText(value)
        this.hint = hint
        setHintTextColor(Ui.FAINT)
        setTextColor(Ui.TEXT)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
        background = hud(HudDrawable.Kind.INPUT)
        setPadding(dp(12), dp(12), dp(12), dp(12))
        isSingleLine = true
        inputType = if (number) InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL else InputType.TYPE_CLASS_TEXT
    }
}
