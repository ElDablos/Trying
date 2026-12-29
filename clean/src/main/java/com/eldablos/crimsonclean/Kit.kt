package com.eldablos.crimsonclean

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.*
import android.graphics.drawable.Drawable
import android.graphics.drawable.RippleDrawable
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.util.LruCache
import android.util.Size
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.ScrollView
import android.widget.TextView
import java.util.concurrent.Executors

/** Crimson's look: near-black, cut-corner glass panels, one hot red. */
object Kit {
    const val BG = 0xFF060304.toInt()
    const val TEXT = 0xFFF4F0F1.toInt()
    const val MUTED = 0xFFA89A9D.toInt()
    const val FAINT = 0xFF6E6063.toInt()
    const val HOT = 0xFFFF5A6E.toInt()
    const val RED = 0xFFB01D33.toInt()
    const val DEEP = 0xFF7A1222.toInt()
    const val GOOD = 0xFF5FD9A0.toInt()
    const val GOLD = 0xFFFFCF70.toInt()
    /** The sorts of thing that fill a phone. */
    const val PLUM = 0xFFB57BE0.toInt()
    const val SKY = 0xFF6FB4F0.toInt()
    const val STONE = 0xFF6B6266.toInt()
    val MEDIUM: Typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    const val W = ViewGroup.LayoutParams.WRAP_CONTENT
    const val M = ViewGroup.LayoutParams.MATCH_PARENT

    fun alpha(c: Int, a: Float) = Color.argb((255 * a).toInt(), Color.red(c), Color.green(c), Color.blue(c))
    fun verdict(v: Verdict) = when (v) { Verdict.REMOVE -> HOT; Verdict.CALL -> GOLD; Verdict.KEEP -> GOOD }
}

fun Context.dp(v: Number): Int = (v.toFloat() * resources.displayMetrics.density).toInt()

fun Context.text(value: CharSequence, size: Float, color: Int = Kit.TEXT, bold: Boolean = false) = TextView(this).apply {
    text = value; textSize = size; setTextColor(color); includeFontPadding = false
    if (bold) typeface = Kit.MEDIUM
}

fun Context.column() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
fun Context.row() = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
fun lp(w: Int = Kit.M, h: Int = Kit.W, weight: Float = 0f, top: Int = 0, start: Int = 0, end: Int = 0) = LinearLayout.LayoutParams(w, h, weight).apply { topMargin = top; marginStart = start; marginEnd = end }
fun View.press(onClick: () -> Unit) { isClickable = true; foreground = RippleDrawable(ColorStateList.valueOf(0x28FFFFFF), null, android.graphics.drawable.ColorDrawable(Color.WHITE)); setOnClickListener { onClick() } }

/** A cut-corner shape. */
class Panel(private val dp: Float, private val fill: Int, private val edge: Int = 0, private val cut: Float = 12f, private val marks: Boolean = false, private val to: Int = fill) : Drawable() {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    override fun draw(c: Canvas) {
        val h = dp * .5f; val k = cut * dp
        val l = bounds.left + h; val t = bounds.top + h; val r = bounds.right - h; val b = bounds.bottom - h
        val path = Path().apply { moveTo(l + k, t); lineTo(r, t); lineTo(r, b - k); lineTo(r - k, b); lineTo(l, b); lineTo(l, t + k); close() }
        p.style = Paint.Style.FILL; p.color = fill
        if (to != fill) p.shader = LinearGradient(l, 0f, r, 0f, fill, to, Shader.TileMode.CLAMP)
        c.drawPath(path, p); p.shader = null
        if (edge == 0) return
        p.style = Paint.Style.STROKE; p.strokeWidth = dp; p.color = edge
        c.drawPath(path, p)
        if (marks) { p.strokeWidth = 2 * dp; p.color = Kit.HOT; c.drawLine(l + k, t, l + k + 16 * dp, t, p); c.drawLine(r - k - 16 * dp, b, r - k, b, p) }
    }
    override fun setAlpha(alpha: Int) {}
    override fun setColorFilter(colorFilter: ColorFilter?) {}
    @Deprecated("Deprecated in Java") override fun getOpacity() = PixelFormat.TRANSLUCENT
}

/** The page's own background: a glow from the top. */
class Backdrop(private val dp: Float) : Drawable() {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    override fun draw(c: Canvas) {
        c.drawColor(Kit.BG)
        p.shader = RadialGradient(bounds.exactCenterX(), 0f, 440 * dp, Kit.alpha(Kit.DEEP, .5f), 0, Shader.TileMode.CLAMP)
        c.drawRect(bounds, p)
    }
    override fun setAlpha(alpha: Int) {}
    override fun setColorFilter(colorFilter: ColorFilter?) {}
    @Deprecated("Deprecated in Java") override fun getOpacity() = PixelFormat.OPAQUE
}

/** The bar under a list of ticks. It's always there and only its words change, so the list never moves under a finger. */
class TickBar(page: Page, make: (String, Boolean, () -> Unit) -> android.widget.TextView, keep: (() -> Unit)?, go: () -> Unit) : LinearLayout(page) {
    private val main = make("", true, go)
    private val side = keep?.let { make("Keep these", false, it) }
    init { side?.let { addView(it, lp(Kit.W)) }; addView(main, lp(0, weight = 1f, start = if (side != null) page.dp(8) else 0)) }
    fun show(n: Int, words: String) {
        if (main.text.toString() != words) main.text = words
        for (b in listOfNotNull(main, side)) { b.isEnabled = n > 0; b.alpha = if (n > 0) 1f else .4f }
    }
}

/** Above a list: what's recommended, and one tap to tick or untick all of it. */
class Recommended(page: Page, tap: () -> Unit) : LinearLayout(page) {
    private val what = context.text("", 13.5f, Kit.MUTED).apply { setLineSpacing(0f, 1.15f) }
    private val act = context.text("", 14.5f, Kit.HOT, true).apply { gravity = Gravity.CENTER; minHeight = context.dp(44); minWidth = context.dp(104); setPadding(context.dp(12), 0, context.dp(12), 0); background = Panel(resources.displayMetrics.density, 0x12FFFFFF, Kit.alpha(Kit.RED, .8f), 8f); press(tap) }
    init { gravity = Gravity.CENTER_VERTICAL; setPadding(context.dp(16), context.dp(2), context.dp(16), context.dp(8)); addView(what, lp(0, weight = 1f)); addView(act, lp(Kit.W, start = context.dp(10))) }
    fun show(words: String, button: String?) {
        visibility = if (button == null) GONE else VISIBLE
        if (what.text.toString() != words) what.text = words
        if (button != null && act.text.toString() != button) act.text = button
    }
}

/** A round tick: on, off, or (for the best of a group) a star that says it stays. */
class Tick(context: Context) : View(context) {
    var on = false; set(v) { if (field != v) { field = v; invalidate() } }
    /** Over a photo it needs its own dark backing to show up. */
    var over = false
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    override fun onDraw(c: Canvas) {
        val d = resources.displayMetrics.density; val r = 11 * d; val x = width / 2f; val y = height / 2f
        p.style = Paint.Style.FILL; p.color = if (on) Kit.RED else if (over) 0x99000000.toInt() else 0x14FFFFFF
        c.drawCircle(x, y, r, p)
        p.style = Paint.Style.STROKE; p.strokeWidth = 1.6f * d; p.color = if (on) Kit.HOT else if (over) 0xDDFFFFFF.toInt() else Kit.MUTED
        c.drawCircle(x, y, r, p)
        if (on) { p.color = Color.WHITE; p.strokeWidth = 2.2f * d; p.strokeCap = Paint.Cap.ROUND; c.drawLine(x - 4.5f * d, y + .3f * d, x - 1.2f * d, y + 3.6f * d, p); c.drawLine(x - 1.2f * d, y + 3.6f * d, x + 5 * d, y - 3.4f * d, p) }
    }
}

/** Parts of a whole, side by side: what's using the space. */
class Bar(context: Context, private val parts: List<Pair<Float, Int>>) : View(context) {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    override fun onDraw(c: Canvas) {
        val r = height / 2f
        c.clipPath(Path().apply { addRoundRect(0f, 0f, width.toFloat(), height.toFloat(), r, r, Path.Direction.CW) })
        c.drawColor(0x22FFFFFF)
        var x = 0f
        for ((share, color) in parts) { p.color = color; val w = share * width; c.drawRect(x, 0f, x + maxOf(w - 2 * resources.displayMetrics.density, 0f), height.toFloat(), p); x += w }
    }
}

/** Time spent in an app, month by month. */
class Months(context: Context, private val values: List<Long>, private val names: List<String>) : View(context) {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    override fun onDraw(c: Canvas) {
        val d = resources.displayMetrics.density; val top = values.max().coerceAtLeast(1); val slot = width / values.size.toFloat(); val base = height - 20 * d
        p.textAlign = Paint.Align.CENTER; p.textSize = 11.5f * resources.displayMetrics.scaledDensity
        values.forEachIndexed { i, v ->
            val x = slot * (i + .5f); val h = maxOf((base - 18 * d) * v / top, 2 * d)
            p.color = if (v == 0L) 0x33FFFFFF else if (i == values.lastIndex) Kit.HOT else Kit.RED
            c.drawRoundRect(x - 13 * d, base - h, x + 13 * d, base, 3 * d, 3 * d, p)
            p.color = Kit.MUTED; c.drawText(names[i], x, height - 5 * d, p)
            if (v >= 60_000) { p.color = Kit.TEXT; c.drawText(if (v >= 3_600_000) "${Math.round(v / 3.6e6)}h" else "${v / 60_000}m", x, base - h - 5 * d, p) }
        }
    }
}

/** Photos and app icons, loaded off the main thread and remembered. */
object Pics {
    private val pool = Executors.newFixedThreadPool(3)
    private val cache = object : LruCache<String, Bitmap>(48_000_000) { override fun sizeOf(key: String, value: Bitmap) = value.byteCount }
    /** Stands in for the phone's gallery when there isn't one (previews). */
    var stub: ((Item) -> Bitmap?)? = null

    fun photo(v: ImageView, i: Item) {
        v.tag = i.path
        val have = stub?.invoke(i) ?: cache.get(i.path)
        v.setImageBitmap(have)
        if (have != null || i.media == 0L) return
        val cr = v.context.applicationContext.contentResolver
        pool.execute {
            // Scrolled past already: not worth loading.
            if (v.tag != i.path) return@execute
            val b = runCatching { cr.loadThumbnail(FileScan.uri(i), Size(360, 360), null) }.getOrNull() ?: return@execute
            cache.put(i.path, b)
            v.post { if (v.tag == i.path) v.setImageBitmap(b) }
        }
    }

    fun icon(v: ImageView, pkg: String) {
        v.tag = pkg
        cache.get(pkg)?.let { return v.setImageBitmap(it) }
        v.setImageBitmap(null)
        val c = v.context.applicationContext; val px = c.dp(44)
        fun load() = runCatching { c.packageManager.getApplicationIcon(pkg) }.getOrNull()?.let { d -> Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888).also { b -> d.setBounds(0, 0, px, px); d.draw(Canvas(b)) } }
        if (stub != null) { load()?.let { v.setImageBitmap(it) }; return }
        pool.execute { val b = load() ?: return@execute; cache.put(pkg, b); v.post { if (v.tag == pkg) v.setImageBitmap(b) } }
    }
}

/** A page: title with a back arrow, then content, and room for a bar stuck to the bottom. */
abstract class Page : Activity() {
    protected lateinit var frame: LinearLayout
    protected lateinit var body: FrameLayout
    protected lateinit var foot: LinearLayout
    private val seen: () -> Unit = { if (!isDestroyed) changed() }
    protected val d get() = resources.displayMetrics.density

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setDecorFitsSystemWindows(false)
        frame = column().apply {
            background = Backdrop(d)
            setOnApplyWindowInsetsListener { v, i -> val b = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout()); v.setPadding(b.left, b.top, b.right, b.bottom); i }
        }
        body = FrameLayout(this)
        foot = column().apply { visibility = View.GONE; setPadding(dp(16), dp(10), dp(16), dp(12)); setBackgroundColor(0xF2120709.toInt()) }
        frame.addView(body, lp(h = 0, weight = 1f))
        frame.addView(foot, lp())
        setContentView(frame)
        Scan.watch(seen)
    }

    override fun onDestroy() { Scan.unwatch(seen); super.onDestroy() }

    /** Something found or removed: draw again. */
    protected open fun changed() {}

    protected fun head(title: String, sub: String? = null, back: Boolean = true): LinearLayout = row().apply {
        setPadding(dp(if (back) 6 else 18), dp(12), dp(16), dp(10))
        if (back) addView(text("‹", 30f).apply { gravity = Gravity.CENTER; contentDescription = "Back"; press { finish() } }, lp(dp(46), dp(48)))
        addView(column().apply {
            addView(text(title, 23f, bold = true))
            sub?.let { addView(text(it, 13.5f, Kit.MUTED).apply { setLineSpacing(0f, 1.2f) }, lp(top = dp(5))) }
        }, lp(0, weight = 1f, start = dp(if (back) 4 else 0)))
    }

    protected fun card(marks: Boolean = false) = column().apply { background = Panel(d, 0xF0140A0D.toInt(), Kit.alpha(Kit.RED, .55f), marks = marks); setPadding(dp(16), dp(15), dp(16), dp(15)) }
    protected fun label(s: String) = text(s, 14f, Kit.HOT, true)

    protected fun button(s: String, primary: Boolean = false, small: Boolean = false, onClick: () -> Unit) = text(s, if (small) 14f else 15.5f, bold = true).apply {
        gravity = Gravity.CENTER; minHeight = dp(if (small) 42 else 52); setPadding(dp(14), dp(8), dp(14), dp(8))
        background = if (primary) Panel(d, Kit.DEEP, Kit.HOT, 10f, to = Kit.RED) else Panel(d, 0x12FFFFFF, Kit.alpha(Kit.RED, .8f), 10f)
        press(onClick)
    }

    protected fun chip(s: String, color: Int) = text(s, 12f, color, true).apply { setPadding(dp(8), dp(4), dp(8), dp(4)); background = Panel(d, Kit.alpha(color, .13f), Kit.alpha(color, .55f), 5f) }

    /** A tappable line: title and detail on the left, a figure on the right. */
    protected fun line(title: String, detail: String?, value: String? = null, color: Int = Kit.TEXT, onClick: (() -> Unit)? = null) = row().apply {
        minimumHeight = dp(58); setPadding(0, dp(9), 0, dp(9))
        addView(column().apply { addView(text(title, 15.5f, bold = true)); detail?.let { addView(text(it, 13f, Kit.MUTED).apply { setLineSpacing(0f, 1.15f) }, lp(top = dp(4))) } }, lp(0, weight = 1f))
        value?.let { addView(text(it, 14.5f, color, true), lp(Kit.W, start = dp(10))) }
        if (onClick != null) { addView(text("›", 22f, Kit.FAINT), lp(Kit.W, start = dp(10))); press(onClick) }
    }

    protected fun scroll(content: View) = ScrollView(this).apply { isVerticalScrollBarEnabled = false; addView(content) }
    protected fun list() = ListView(this).apply { divider = null; selector = android.graphics.drawable.ColorDrawable(0); isVerticalScrollBarEnabled = true; /* No fast scroll: its strip lies over the ticks and takes their taps for a drag. */ clipToPadding = false; setPadding(0, 0, 0, dp(16)) }

    protected fun say(s: String) = android.widget.Toast.makeText(this, s, android.widget.Toast.LENGTH_LONG).show()
    protected fun appInfo(pkg: String) = go(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$pkg")))
    protected fun go(i: Intent) { try { startActivity(i) } catch (e: Exception) { say("Your phone couldn't open that.") } }
    protected fun ask(title: String, body: String, yes: String, onYes: () -> Unit) = android.app.AlertDialog.Builder(this).setTitle(title).setMessage(body).setPositiveButton(yes) { _, _ -> onYes() }.setNegativeButton("Cancel", null).show()
}
