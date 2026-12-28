package com.eldablos.crimson

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.content.res.ColorStateList
import android.net.Uri
import android.os.Bundle
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.inputmethod.EditorInfo
import android.widget.BaseAdapter
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.GridView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import com.eldablos.crimson.core.SysLog
import com.eldablos.crimson.core.Ui

/**
 * The Arcade's search, over the home screen (a widget can't be typed into): the keyboard is up at once, the
 * games narrow with every letter, and a tap (or Enter, for the first) plays one.
 */
class ArcadeSearchActivity : Activity() {
    private lateinit var field: EditText
    private lateinit var title: TextView
    private lateinit var hint: TextView
    private lateinit var none: LinearLayout
    private lateinit var noneText: TextView
    private lateinit var store: TextView
    private lateinit var grid: GridView
    private lateinit var looks: GameLooks
    private val cards = Cards()

    /** Every game, most played first (then newest); null while it's being read. */
    private var order: List<Arcade.Game>? = null
    private var played = false
    private var shown: List<ArcadeSearch.Found> = emptyList()
    private var cardW = 0
    private var cardH = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setDecorFitsSystemWindows(false)
        looks = GameLooks(this)
        setContentView(build())
        field.requestFocus()
        Thread {
            val games = try {
                val all = Arcade.games(this)
                val stats = Arcade.playStats(this, all)
                val list = all.sortedWith(compareByDescending<Arcade.Game> { stats[it.component.packageName]?.millis ?: 0L }.thenByDescending { it.installed })
                // Their icons, before they're needed on screen.
                list.take(FIRST).forEach { looks.accent(it.component) }
                list to stats.isNotEmpty()
            } catch (e: Exception) {
                SysLog.error("Arcade", "Search: ${e.javaClass.simpleName}: ${e.message.orEmpty().take(100)}")
                emptyList<Arcade.Game>() to false
            }
            runOnUiThread { if (!isDestroyed) { order = games.first; played = games.second; show() } }
            games.first.drop(FIRST).forEach { if (!isDestroyed) looks.accent(it.component) }
        }.start()
    }

    // Left for something else: next time starts fresh.
    override fun onStop() {
        super.onStop()
        if (!isChangingConfigurations) finish()
    }

    private fun dp(v: Int) = Ui.dp(this, v)

    private fun build(): View {
        val columns = if (resources.configuration.screenWidthDp >= 600) 6 else COLUMNS
        val width = minOf(resources.displayMetrics.widthPixels - dp(20), dp(640))
        cardW = (width - dp(24) - dp(6) * (columns - 1)) / columns
        cardH = (cardW * 1.04f).toInt()

        val glass = Ui.rounded(0xFF2C2024.toInt(), dp(25).toFloat()).apply { setStroke(dp(1), 0x70FFFFFF) }
        val bar = LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL
            background = glass
            setPadding(dp(16), 0, dp(4), 0)
        }
        bar.addView(ImageView(this).apply { setImageResource(R.drawable.ic_search) }, LinearLayout.LayoutParams(dp(19), dp(19)))
        field = EditText(this).apply {
            background = null
            hint = "Search your games"
            setHintTextColor(0x8CFFFFFF.toInt())
            setTextColor(Color.WHITE)
            textSize = 17f
            setPadding(dp(11), 0, dp(6), 0)
            isSingleLine = true
            // No autocorrect: game names aren't dictionary words.
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
            imeOptions = EditorInfo.IME_ACTION_GO or EditorInfo.IME_FLAG_NO_EXTRACT_UI or EditorInfo.IME_FLAG_NO_FULLSCREEN
            setOnEditorActionListener { _, _, event ->
                if (event == null || event.action == android.view.KeyEvent.ACTION_DOWN) shown.firstOrNull()?.takeIf { text.isNotBlank() }?.let { play(it.game) }
                true
            }
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
                override fun afterTextChanged(s: Editable?) = show()
            })
        }
        bar.addView(field, LinearLayout.LayoutParams(0, -1, 1f))
        bar.addView(TextView(this).apply {
            text = "✕"
            textSize = 15f
            gravity = Gravity.CENTER
            setTextColor(0xB3FFFFFF.toInt())
            contentDescription = "Clear, or close"
            setOnClickListener { if (field.text.isEmpty()) finish() else field.setText("") }
        }, LinearLayout.LayoutParams(dp(44), dp(44)))

        title = TextView(this).apply { textSize = 11f; letterSpacing = .1f; setTextColor(0xB0FFFFFF.toInt()); typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL) }
        hint = TextView(this).apply { textSize = 11f; setTextColor(0x99FFFFFF.toInt()); text = "Enter opens the first" }
        val line = LinearLayout(this).apply {
            setPadding(dp(6), dp(12), dp(6), dp(8))
            addView(title, LinearLayout.LayoutParams(0, -2, 1f))
            addView(hint)
        }

        grid = GridView(this).apply {
            numColumns = columns
            horizontalSpacing = dp(6)
            verticalSpacing = dp(6)
            stretchMode = GridView.STRETCH_COLUMN_WIDTH
            isVerticalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            isDrawSelectorOnTop = true
            selector = RippleDrawable(ColorStateList.valueOf(0x40FFFFFF), null, Ui.rounded(Color.WHITE, cardW * .17f))
            adapter = cards
            setOnItemClickListener { _, _, at, _ -> shown.getOrNull(at)?.let { play(it.game) } }
        }

        noneText = TextView(this).apply { textSize = 15f; setTextColor(0xD9FFFFFF.toInt()); gravity = Gravity.CENTER }
        store = TextView(this).apply {
            text = "Search the Play Store"
            textSize = 14f
            gravity = Gravity.CENTER
            setTextColor(0xFF3A0A14.toInt())
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            background = RippleDrawable(ColorStateList.valueOf(0x33000000), Ui.rounded(Color.WHITE, dp(22).toFloat()), null)
            setPadding(dp(24), 0, dp(24), 0)
            setOnClickListener { playStore(field.text.toString().trim()) }
        }
        none = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(12), dp(10), dp(12), dp(14))
            visibility = View.GONE
            addView(noneText)
            addView(store, LinearLayout.LayoutParams(-2, dp(44)).apply { topMargin = dp(14) })
        }

        val sheet = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            isClickable = true
            background = Ui.rounded(WidgetTheme.color(0xFF170A0E.toInt()), dp(26).toFloat()).apply { setStroke(dp(1), 0x2EFFFFFF) }
            setPadding(dp(12), dp(12), dp(12), dp(12))
            addView(bar, LinearLayout.LayoutParams(-1, dp(50)))
            addView(line)
            addView(none, LinearLayout.LayoutParams(-1, -2))
            addView(grid, LinearLayout.LayoutParams(-1, -2))
        }
        show()
        return FrameLayout(this).apply {
            setOnClickListener { finish() }
            addView(sheet, FrameLayout.LayoutParams(width, -2, Gravity.TOP or Gravity.CENTER_HORIZONTAL))
            // Below the status bar and above the keyboard, however tall it is.
            setOnApplyWindowInsetsListener { v, insets ->
                val b = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
                v.setPadding(b.left, b.top + dp(14), b.right, b.bottom + dp(10))
                insets
            }
        }
    }

    /** What's typed, or with nothing typed the games played most. */
    private fun show() {
        val games = order
        val query = field.text.toString().trim()
        val typed = ArcadeSearch.words(query).isNotEmpty()
        shown = when {
            games == null -> emptyList()
            typed -> ArcadeSearch.find(query, games)
            else -> games.take(FIRST).map { ArcadeSearch.Found(it, null) }
        }
        title.text = when {
            games == null -> "FINDING YOUR GAMES…"
            typed -> when (shown.size) { 0 -> "NO MATCHES"; 1 -> "1 GAME"; else -> "${shown.size} GAMES" }
            played -> "PLAYED MOST"
            else -> "NEWEST GAMES"
        }
        hint.visibility = if (typed && shown.isNotEmpty()) View.VISIBLE else View.INVISIBLE
        none.visibility = if (games != null && shown.isEmpty()) View.VISIBLE else View.GONE
        store.visibility = if (typed) View.VISIBLE else View.GONE
        noneText.text = if (typed) "You don't have a game called “$query”" else "No games on this phone yet"
        grid.visibility = if (shown.isEmpty()) View.GONE else View.VISIBLE
        cards.lit = typed
        cards.notifyDataSetChanged()
        grid.setSelection(0)
    }

    private fun play(game: Arcade.Game) {
        try {
            startActivity(OpenAppActivity.launcherIntent(game.component).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            finish()
        } catch (e: Exception) {
            Log.w("CrimsonArcade", "Couldn't open ${game.component}", e)
            Arcade.changed()
            Toast.makeText(this, "Couldn't open ${game.label}. Is it still installed?", Toast.LENGTH_SHORT).show()
        }
    }

    private fun playStore(query: String) {
        val q = Uri.encode(query)
        for (url in listOf("market://search?q=$q&c=apps", "https://play.google.com/store/search?q=$q&c=apps")) {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                finish()
                return
            } catch (e: Exception) {
                Log.w("CrimsonArcade", "Couldn't open $url", e)
            }
        }
        Toast.makeText(this, "Couldn't open the Play Store", Toast.LENGTH_SHORT).show()
    }

    private inner class Cards : BaseAdapter() {
        /** The first one is what Enter opens. */
        var lit = false

        override fun getCount() = shown.size
        override fun getItem(position: Int) = shown[position]
        override fun getItemId(position: Int) = position.toLong()

        override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
            val view = convertView as? ImageView ?: ImageView(this@ArcadeSearchActivity).apply {
                scaleType = ImageView.ScaleType.FIT_XY
                layoutParams = android.widget.AbsListView.LayoutParams(-1, cardH)
            }
            val found = shown[position]
            val game = found.game
            // Not from the widget's cache: a card per letter typed would push the widget's own out.
            val card: Bitmap = Arcade.cardBitmap(looks.icon(game.component), looks.accent(game.component), game.label, cardW, cardH,
                selected = lit && position == 0, new = Arcade.isNew(game), letter = null, mark = found.mark)
            view.setImageBitmap(card)
            view.contentDescription = game.label
            return view
        }
    }

    companion object {
        private const val COLUMNS = 4
        private const val FIRST = 8
    }
}
