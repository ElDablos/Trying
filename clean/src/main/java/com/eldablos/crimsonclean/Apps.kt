package com.eldablos.crimsonclean

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.ImageView
import android.widget.LinearLayout
import java.time.LocalDate
import java.time.format.TextStyle
import java.util.Locale

/** Every app, sorted into what to remove, what to decide on and what to keep. */
class AppsActivity : Page() {
    private var tab = Verdict.REMOVE
    private val ticked = LinkedHashSet<String>()
    private lateinit var tabs: LinearLayout
    private var rows: List<Judged> = emptyList()
    private val adapter = Rows()
    private lateinit var list: android.widget.ListView
    /** The ones to go: said to be removable, with nothing to be careful about. */
    private val advised get() = rows.filter { it.verdict == Verdict.REMOVE && !it.app.system && it.kind.careful == null }.map { it.app.pkg }
    private val top by lazy { Recommended(this) { val a = advised; if (a.isNotEmpty() && !ticked.containsAll(a)) ticked += a else ticked.clear(); show() } }
    private val bar by lazy { TickBar(this, { s, main, tap -> button(s, main, onClick = tap) }, null) { review() } }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val c = column()
        c.addView(head("Apps", "Tap one to see why, or tick the ones to go."))
        tabs = row().apply { setPadding(dp(16), 0, dp(16), dp(8)) }
        c.addView(tabs)
        c.addView(top)
        list = list().also { it.adapter = adapter }
        c.addView(list, lp(h = 0, weight = 1f))
        body.addView(c)
        if (Scan.apps.none { it.verdict == Verdict.REMOVE } && Scan.apps.any { it.verdict == Verdict.CALL }) tab = Verdict.CALL
        changed()
    }

    override fun changed() {
        ticked.retainAll(Scan.apps.filter { !it.app.system }.map { it.app.pkg }.toSet())
        tabs.removeAllViews()
        Verdict.entries.forEachIndexed { i, v ->
            val on = v == tab
            tabs.addView(text("${v.label} · ${Scan.apps.count { it.verdict == v }}", 14f, if (on) Kit.TEXT else Kit.MUTED, true).apply {
                gravity = Gravity.CENTER; minHeight = dp(44)
                background = Panel(d, if (on) Kit.alpha(Kit.verdict(v), .16f) else 0x0CFFFFFF, if (on) Kit.verdict(v) else 0x22FFFFFF, 8f)
                press { tab = v; changed(); list.setSelection(0) }
            }, lp(0, weight = 1f, start = if (i > 0) dp(8) else 0))
        }
        // Built-in ones last: they can only be switched off.
        val now = Scan.apps.filter { it.verdict == tab }.sortedWith(compareBy({ it.app.system }, { -it.app.size }))
        if (now.size != rows.size || now.isEmpty() || now.indices.any { now[it] !== rows[it] }) { rows = now; adapter.notifyDataSetChanged() }
        show()
    }

    /** The ticks on screen and the bars, without laying the list out again. */
    private fun show() {
        for (i in 0 until list.childCount) (list.getChildAt(i) as? AppRow)?.let { v -> rows.getOrNull(list.firstVisiblePosition + i)?.let { v.tick.on = it.app.pkg in ticked } }
        val a = advised; val by = Scan.apps.associateBy { it.app.pkg }
        fun size(l: Collection<String>) = Judge.size(l.sumOf { by[it]?.app?.size ?: 0 })
        top.show("${a.size} recommended · ${size(a)}", if (a.isEmpty()) (if (ticked.isEmpty()) null else "Untick all") else if (ticked.containsAll(a)) "Untick all" else "Tick all")
        if (foot.getChildAt(0) !== bar) { foot.removeAllViews(); foot.addView(bar) }
        foot.visibility = View.VISIBLE
        bar.show(ticked.size, if (ticked.isEmpty()) "Nothing ticked" else "Remove ${ticked.size} app${if (ticked.size == 1) "" else "s"} · ${size(ticked)}")
    }

    /** Anything there's a warning about is spelled out before it starts. */
    private fun review() {
        val go = Scan.apps.filter { it.app.pkg in ticked }
        val care = go.filter { it.kind.careful != null }
        val start = { startActivity(SweepActivity.intent(this, go.map { it.app.pkg }, false)) }
        if (care.isEmpty()) start() else ask("Before these go", care.joinToString("\n\n") { "${it.app.label}: ${it.kind.careful}" }, "Carry on", start)
    }

    private inner class Rows : BaseAdapter() {
        override fun getCount() = maxOf(rows.size, 1)
        override fun getItem(p: Int) = rows.getOrNull(p)
        override fun getItemId(p: Int) = p.toLong()
        override fun getViewTypeCount() = 2
        override fun getItemViewType(p: Int) = if (rows.isEmpty()) 1 else 0
        override fun getView(p: Int, old: View?, parent: ViewGroup): View {
            val j = rows.getOrNull(p) ?: return text(if (Scan.step != null) "Still looking…" else "Nothing here.", 15f, Kit.MUTED).apply { gravity = Gravity.CENTER; setPadding(0, dp(48), 0, 0) }
            val v = old as? AppRow ?: AppRow(this@AppsActivity)
            v.show(j, j.app.pkg in ticked)
            v.setOnClickListener { startActivity(AppActivity.intent(this@AppsActivity, j.app.pkg)) }
            v.tick.setOnClickListener { if (!ticked.remove(j.app.pkg)) ticked += j.app.pkg; show() }
            return v
        }
    }
}

/** An app in a list: icon, name, the reason, its size and a tick. */
class AppRow(context: Context) : LinearLayout(context) {
    private val icon = ImageView(context)
    private val name = context.text("", 16f, bold = true).apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END }
    private val why = context.text("", 13f, Kit.MUTED).apply { setLineSpacing(0f, 1.15f) }
    private val warn = context.text("", 13f, Kit.GOLD).apply { setLineSpacing(0f, 1.15f) }
    private val size = context.text("", 14.5f, bold = true)
    val tick = Tick(context).apply { contentDescription = "Tick to remove" }

    init {
        orientation = HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; minimumHeight = context.dp(74); setPadding(context.dp(16), context.dp(9), context.dp(6), context.dp(9))
        addView(icon, lp(context.dp(44), context.dp(44)))
        addView(context.column().apply { addView(name); addView(why, lp(top = context.dp(4))); addView(warn, lp(top = context.dp(3))) }, lp(0, weight = 1f, start = context.dp(14)))
        addView(size, lp(Kit.W, start = context.dp(10)))
        addView(tick, lp(context.dp(48), context.dp(48)))
        foreground = android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x22FFFFFF), null, android.graphics.drawable.ColorDrawable(-1))
    }

    fun show(j: Judged, on: Boolean) {
        Pics.icon(icon, j.app.pkg)
        name.text = j.app.label
        why.text = j.why + (j.more.firstOrNull { it.startsWith("You use ") }?.let { ". $it" } ?: "")
        val w = when { j.app.system && j.verdict != Verdict.KEEP -> "Built in: can only be switched off"; j.verdict != Verdict.KEEP && j.kind.guarded -> j.kind.careful; else -> null }
        warn.text = w; warn.visibility = if (w == null) GONE else VISIBLE
        size.text = Judge.size(j.app.size)
        tick.on = on; tick.visibility = if (j.app.system) INVISIBLE else VISIBLE
    }
}

/** One app in detail: the advice, the reasons, how it's been used, and what can be done. */
class AppActivity : Page() {
    private val pkg by lazy { intent.getStringExtra("pkg").orEmpty() }

    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); changed() }

    override fun changed() {
        val j = Scan.apps.firstOrNull { it.app.pkg == pkg } ?: return finish()
        val a = j.app
        val c = column()
        c.addView(head(a.label, listOfNotNull(j.kind.label.takeIf { it.isNotEmpty() }?.replaceFirstChar { it.uppercase() }, a.source?.let { if (a.system) "Built in" else "From $it" } ?: "Installed from a file").joinToString(" · ")).apply { addView(ImageView(context).also { Pics.icon(it, pkg) }, lp(dp(46), dp(46))) })
        val inner = column().apply { setPadding(dp(16), 0, dp(16), dp(24)) }
        c.addView(inner)
        inner.addView(card(true).apply {
            addView(chip(j.verdict.label, Kit.verdict(j.verdict)), lp(Kit.W))
            addView(text(j.why, 19f, bold = true).apply { setLineSpacing(0f, 1.15f) }, lp(top = dp(12)))
            for (m in j.more) addView(text(m, 14.5f, Kit.MUTED).apply { setLineSpacing(0f, 1.2f) }, lp(top = dp(8)))
            for (w in j.warnings) addView(text(w, 14.5f, Kit.GOLD).apply { setLineSpacing(0f, 1.2f) }, lp(top = dp(8)))
        })
        val own = runCatching { packageManager.getApplicationInfo(pkg, 0).loadDescription(packageManager)?.toString() }.getOrNull()
        val about = About.of(pkg, own); val page = About.page(a)
        if (about != null || page != null) inner.addView(card().apply {
            addView(label("What it is"))
            addView(text(about ?: "I don't have a description of this one, but its ${a.source} page does.", 15f, if (about != null) Kit.TEXT else Kit.MUTED).apply { setLineSpacing(0f, 1.25f) }, lp(top = dp(10)))
            page?.let { (url, shop) -> addView(button("Read more in the ${a.source}", small = true) { go(Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(shop)) }, lp(top = dp(12))) }
        }, lp(top = dp(12)))
        if (a.months.any { it >= 60_000 }) inner.addView(card().apply {
            addView(label("Time you've had it open"))
            addView(Months(context, a.months, (5 downTo 0).map { LocalDate.now().minusDays(it * 30L).month.getDisplayName(TextStyle.SHORT, Locale.UK) }), lp(h = dp(130), top = dp(10)))
        }, lp(top = dp(12)))
        inner.addView(card().apply {
            addView(label("Space · ${Judge.size(a.size)}"))
            addView(line("The app itself", null, Judge.size(a.code)))
            addView(line("Your data in it", if (a.cache > 0) "${Judge.size(a.cache)} of that is temporary" else null, Judge.size(a.data)))
            if (a.net > Judge.MB) addView(line("Data used in 30 days", "Wi-Fi and mobile", Judge.size(a.net)))
        }, lp(top = dp(12)))
        if (a.access.isNotEmpty()) inner.addView(card().apply { addView(label("What it can see")); addView(text(a.access.filter { !(it == Access.LOCATION && Access.ALWAYS in a.access) }.joinToString(", ") { it.label }, 14.5f, Kit.TEXT).apply { setLineSpacing(0f, 1.25f) }, lp(top = dp(10))) }, lp(top = dp(12)))
        body.removeAllViews(); body.addView(scroll(c))
        foot.visibility = View.VISIBLE; foot.removeAllViews()
        val kept = pkg in Store.kept(this)
        if (a.system) foot.addView(button("Open its settings to disable it", true) { appInfo(pkg) })
        else {
            foot.addView(row().apply {
                addView(button("Uninstall", j.verdict != Verdict.KEEP) { val go = { startActivity(SweepActivity.intent(context, listOf(pkg), false)) }; j.kind.careful?.let { w -> ask("Uninstall ${a.label}?", w, "Carry on", go) } ?: go() }, lp(0, weight = 1f))
                if (a.archivable) addView(button("Archive") { ask("Archive ${a.label}?", "The app goes, but your data and its icon stay. Tap the icon to download it again. Frees about ${Judge.size(a.code + a.cache)}.", "Archive") { startActivity(SweepActivity.intent(context, listOf(pkg), true)) } }, lp(0, weight = 1f, start = dp(8)))
            })
            foot.addView(row().apply {
                addView(button(if (kept) "Stop keeping" else "Always keep", small = true) { Store.keep(context, pkg, !kept); Scan.rejudge(context) }, lp(0, weight = 1f))
                addView(button("App settings", small = true) { appInfo(pkg) }, lp(0, weight = 1f, start = dp(8)))
            }, lp(top = dp(8)))
        }
    }

    companion object { fun intent(c: Context, pkg: String) = Intent(c, AppActivity::class.java).putExtra("pkg", pkg) }
}

/** Removes apps one after another. Android asks about each; this moves on by itself and keeps count. */
class SweepActivity : Page() {
    private lateinit var queue: List<String>
    private var archive = false
    private var at = 0
    private var busy = false
    private val names = HashMap<String, String>(); private val sizes = HashMap<String, Long>()
    /** What became of each: true gone, false left. */
    private val out = LinkedHashMap<String, Boolean>()

    private val answer = object : BroadcastReceiver() {
        override fun onReceive(context: Context, i: Intent) {
            if (i.getStringExtra("pkg") != queue.getOrNull(at)) return
            when (i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
                PackageInstaller.STATUS_PENDING_USER_ACTION -> i.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)?.let { go(it) }
                PackageInstaller.STATUS_SUCCESS -> next(true)
                else -> next(false)
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        queue = intent.getStringArrayListExtra("apps").orEmpty(); archive = intent.getBooleanExtra("archive", false)
        for (j in Scan.apps) if (j.app.pkg in queue) { names[j.app.pkg] = j.app.label; sizes[j.app.pkg] = if (archive) j.app.code + j.app.cache else j.app.size }
        savedInstanceState?.let { s -> at = s.getInt("at"); s.getStringArrayList("gone").orEmpty().forEach { out[it] = true }; s.getStringArrayList("left").orEmpty().forEach { out[it] = false } }
        registerReceiver(answer, IntentFilter(ACTION), RECEIVER_NOT_EXPORTED)
        draw()
        if (savedInstanceState == null) ask()
    }

    override fun onSaveInstanceState(s: Bundle) { super.onSaveInstanceState(s); s.putInt("at", at); s.putStringArrayList("gone", ArrayList(out.filter { it.value }.keys)); s.putStringArrayList("left", ArrayList(out.filter { !it.value }.keys)) }
    override fun onDestroy() { unregisterReceiver(answer); super.onDestroy() }

    private fun ask() {
        val pkg = queue.getOrNull(at) ?: return
        busy = true
        val reply = PendingIntent.getBroadcast(this, at, Intent(ACTION).setPackage(packageName).putExtra("pkg", pkg), PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT).intentSender
        try {
            if (archive && Build.VERSION.SDK_INT >= 35) packageManager.packageInstaller.requestArchive(pkg, reply) else packageManager.packageInstaller.uninstall(pkg, reply)
        } catch (e: Exception) { next(false) }
    }

    private fun next(gone: Boolean) {
        val pkg = queue.getOrNull(at) ?: return
        out[pkg] = gone
        if (gone) { Store.freed(this, sizes[pkg] ?: 0); Scan.removed(pkg) }
        at++; busy = false
        draw()
        // A breath between them, so Android's last question has closed.
        if (at < queue.size) frame.postDelayed({ if (!isDestroyed && !busy) ask() }, 350) else Scan.space = Scan.space(this)
    }

    private fun draw() {
        val over = at >= queue.size
        val gone = out.filter { it.value }.keys
        val c = column()
        c.addView(head(if (over) "All done" else if (archive) "Archiving" else "Removing ${at + 1} of ${queue.size}", if (over) null else "Your phone asks you about each one. Tap OK to carry on."))
        val inner = column().apply { setPadding(dp(16), 0, dp(16), dp(24)) }; c.addView(inner)
        if (over) inner.addView(card(true).apply {
            addView(text("${Judge.size(gone.sumOf { sizes[it] ?: 0 })} freed", 27f, bold = true))
            addView(text(if (archive) "Tap an archived app's icon to get it back." else "${gone.size} app${if (gone.size == 1) "" else "s"} removed" + (out.size - gone.size).let { if (it > 0) ", $it left alone" else "" } + ".", 14.5f, Kit.MUTED), lp(top = dp(8)))
            if (!archive && gone.isNotEmpty()) {
                addView(text("Removing an app doesn't cancel a subscription. It's worth a quick look at yours.", 14.5f, Kit.GOLD).apply { setLineSpacing(0f, 1.2f) }, lp(top = dp(14)))
                addView(button("Check my subscriptions", small = true) { go(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/account/subscriptions")).setPackage("com.android.vending")) }, lp(top = dp(12)))
            }
        })
        inner.addView(card().apply {
            queue.forEachIndexed { i, p -> addView(line(names[p] ?: p, null, when { out[p] == true -> if (archive) "Archived" else "Removed"; out[p] == false -> "Left alone"; i == at -> "Waiting for you"; else -> "Next" }, when { out[p] == true -> Kit.GOOD; i == at -> Kit.GOLD; else -> Kit.FAINT })) }
        }, lp(top = dp(12)))
        body.removeAllViews(); body.addView(scroll(c))
        foot.visibility = View.VISIBLE; foot.removeAllViews()
        if (over) foot.addView(button("Done", true) { finish() })
        else foot.addView(row().apply {
            addView(button("Skip this one") { next(false) }, lp(0, weight = 1f))
            addView(button("Ask me again", true) { ask() }, lp(0, weight = 1f, start = dp(8)))
        })
    }

    companion object {
        private const val ACTION = "com.eldablos.crimsonclean.REMOVED"
        fun intent(c: Context, apps: List<String>, archive: Boolean) = Intent(c, SweepActivity::class.java).putStringArrayListExtra("apps", ArrayList(apps)).putExtra("archive", archive)
    }
}

/** Apps that aren't being used but can still see private things. */
class PrivacyActivity : Page() {
    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); changed() }

    override fun changed() {
        val c = column()
        c.addView(head("Privacy", "Apps you haven't opened in a month that can still see private things."))
        val inner = column().apply { setPadding(dp(16), 0, dp(16), dp(24)) }; c.addView(inner)
        val found = Scan.apps.mapNotNull { j -> Judge.snooping(j)?.let { j to it } }.sortedWith(compareBy({ Access.ALWAYS !in it.second }, { -it.second.size }))
        if (found.isEmpty()) inner.addView(card().apply { addView(text("Nothing to worry about here.", 15f, Kit.MUTED)) })
        for ((j, a) in found) inner.addView(card().apply {
            addView(row().apply {
                addView(ImageView(context).also { Pics.icon(it, j.app.pkg) }, lp(dp(40), dp(40)))
                addView(column().apply { addView(text(j.app.label, 16f, bold = true)); addView(text(j.why, 13f, Kit.MUTED), lp(top = dp(4))) }, lp(0, weight = 1f, start = dp(12)))
            })
            addView(text(a.joinToString(", ") { it.label }, 14.5f, if (Access.ALWAYS in a) Kit.HOT else Kit.GOLD).apply { setLineSpacing(0f, 1.2f) }, lp(top = dp(12)))
            addView(row().apply {
                addView(button("Uninstall", small = true) { startActivity(AppActivity.intent(context, j.app.pkg)) }, lp(0, weight = 1f))
                addView(button("Change access", small = true) { appInfo(j.app.pkg) }, lp(0, weight = 1f, start = dp(8)))
            }, lp(top = dp(12)))
        }, lp(top = dp(if (inner.childCount == 0) 0 else 12)))
        val y = body.getChildAt(0)?.scrollY ?: 0
        body.removeAllViews(); body.addView(scroll(c).also { s -> s.post { s.scrollTo(0, y) } })
    }
}
