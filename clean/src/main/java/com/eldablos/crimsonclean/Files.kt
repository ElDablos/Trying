package com.eldablos.crimsonclean

import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.MimeTypeMap
import android.widget.BaseAdapter
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import kotlin.concurrent.thread

/** The sorts of photos (or files) that could go. */
class FilesActivity : Page() {
    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); changed() }

    override fun changed() {
        val media = intent.getBooleanExtra("media", true)
        val c = column()
        c.addView(head(if (media) "Photos and videos" else "Files", "Nothing goes until you say so."))
        val inner = column().apply { setPadding(dp(16), 0, dp(16), dp(24)) }; c.addView(inner)
        for (cat in Cat.entries.filter { it.media == media }) {
            val picks = Scan.files[cat].orEmpty().flatMap { it.extras }
            inner.addView(card().apply {
                addView(row().apply { addView(text(cat.label, 17f, if (picks.isEmpty()) Kit.MUTED else Kit.TEXT, true), lp(0, weight = 1f)); addView(text(if (picks.isEmpty()) (if (cat !in Scan.files && Scan.step != null) "Still looking" else "None") else Judge.size(picks.sumOf { it.item.size }), 16f, if (picks.isEmpty()) Kit.FAINT else Kit.HOT, true), lp(Kit.W)) })
                if (picks.isEmpty()) return@apply
                addView(text("${"%,d".format(picks.size)} · ${cat.about}", 13.5f, Kit.MUTED).apply { setLineSpacing(0f, 1.2f) }, lp(top = dp(6)))
                val pics = picks.filter { it.item.media > 0 }.take(5)
                if (media && pics.size >= 3) addView(row().apply { for (i in 0 until 5) addView(pics.getOrNull(i)?.let { p -> ImageView(context).apply { scaleType = ImageView.ScaleType.CENTER_CROP; setBackgroundColor(0x14FFFFFF); Pics.photo(this, p.item) } } ?: View(context), lp(0, dp(58), 1f, start = if (i > 0) dp(5) else 0)) }, lp(top = dp(12)))
                press { startActivity(PickActivity.intent(context, cat)) }
            }, lp(top = dp(if (inner.childCount == 0) 0 else 10)))
        }
        val y = body.getChildAt(0)?.scrollY ?: 0
        body.removeAllViews(); body.addView(scroll(c).also { s -> s.post { s.scrollTo(0, y) } })
    }

    companion object { fun intent(c: Context, media: Boolean) = Intent(c, FilesActivity::class.java).putExtra("media", media) }
}

/** Choosing what goes from one sort of thing: photos in a grid, files in a list, in their groups. */
class PickActivity : Page() {
    private val cat by lazy { Cat.valueOf(intent.getStringExtra("cat")!!) }
    private val ticked = HashSet<String>()
    private var groups: List<Group> = emptyList()
    /** The very list on screen, to tell whether a new one is any different. */
    private var shown: List<Group>? = null
    private var rows: List<Any> = emptyList()
    private var all: Map<String, Pick> = emptyMap()
    private var advised: Set<String> = emptySet()
    private val adapter = Rows()
    private lateinit var list: android.widget.ListView
    private val top by lazy { Recommended(this) { if (ticked.containsAll(advised)) ticked.clear() else for (g in groups) { ticked += g.extras.map { it.item.path }.filter { it in advised }; spare(g) }; show() } }
    private val bar by lazy { TickBar(this, { s, main, tap -> button(s, main, onClick = tap) }, { Store.keepFiles(this, ticked.toSet()); Scan.forget(ticked.toSet()); say("Kept. They won't be offered again.") }) { remove(ticked.mapNotNull { all[it] }) } }
    private var working = false
    private class Head(val g: Group)
    private class Line(val g: Group, val picks: List<Pick>, val grid: Boolean)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val c = column()
        c.addView(head(cat.label, cat.about + " Tap to tick, hold to open."))
        c.addView(top)
        list = list().also { it.adapter = adapter }
        c.addView(list, lp(h = 0, weight = 1f))
        body.addView(c)
        val had = savedInstanceState?.getStringArrayList("ticked")
        ticked += had ?: Scan.files[cat].orEmpty().flatMap { it.picks }.filter { it.sure && !it.best }.map { it.item.path }
        changed()
    }

    // Only the first few thousand: more than that is too much to hand to Android at once.
    override fun onSaveInstanceState(s: Bundle) { super.onSaveInstanceState(s); if (ticked.size < 3000) s.putStringArrayList("ticked", ArrayList(ticked)) }

    /** The check going on in the background says so often; the list is only laid out again when it's really different, and stays where it was. */
    override fun changed() {
        if (working) return
        val now = Scan.files[cat].orEmpty()
        if (now === shown && now.isNotEmpty()) return
        val first = list.firstVisiblePosition
        val at = rows.drop(first).firstNotNullOfOrNull { r -> (r as? Line)?.picks?.firstOrNull()?.item?.path?.let { it to rows.indexOf(r) } }
        val y = at?.let { list.getChildAt(it.second - first)?.top }
        shown = now; groups = now
        all = groups.flatMap { it.picks }.associateBy { it.item.path }
        advised = Sorter.recommended(cat, groups)
        ticked.retainAll(all.keys)
        rows = groups.flatMap { g ->
            val (pics, files) = g.picks.partition { it.item.media > 0 && cat != Cat.DOWNLOADS && cat != Cat.WHATSAPP || it.item.media > 0 && it.item.let { i -> i.image || i.video } }
            listOf(Head(g)) + pics.chunked(3).map { Line(g, it, true) } + files.map { Line(g, listOf(it), false) }
        }
        adapter.notifyDataSetChanged()
        if (at != null && y != null) rows.indexOfFirst { r -> r is Line && r.picks.any { it.item.path == at.first } }.let { if (it >= 0) list.setSelectionFromTop(it, y) }
        show()
    }

    /** The ticks on screen, and the bars above and below. Nothing is laid out again, so nothing moves. */
    private fun show() {
        for (i in 0 until list.childCount) (rows.getOrNull(list.firstVisiblePosition + i))?.let { r ->
            when (val v = list.getChildAt(i)) { is GridRow -> v.mark(ticked); is FileRow -> v.mark(ticked); is HeadRow -> if (r is Head) v.mark(r.g) }
        }
        val size = advised.sumOf { all[it]?.item?.size ?: 0 }
        top.show("${"%,d".format(advised.size)} recommended · ${Judge.size(size)}", if (advised.isEmpty()) (if (ticked.isEmpty()) null else "Untick all") else if (ticked.containsAll(advised)) "Untick all" else "Tick all")
        foot()
    }

    private fun foot() {
        if (foot.getChildAt(0) !== bar) { foot.removeAllViews(); foot.addView(bar) }
        foot.visibility = if (groups.isEmpty()) View.GONE else View.VISIBLE
        bar.show(ticked.size, if (ticked.isEmpty()) "Nothing ticked" else "Bin ${"%,d".format(ticked.size)} · ${Judge.size(ticked.sumOf { all[it]?.item?.size ?: 0 })}")
    }

    /** Of versions of one thing, one always stays. */
    private fun spare(g: Group) { if (g.keepOne && g.picks.all { it.item.path in ticked }) ticked -= (g.picks.firstOrNull { it.best } ?: g.picks[0]).item.path }

    private fun remove(picks: List<Pick>) {
        val matter = picks.filter { Sorter.important(it.item.name) && cat != Cat.COPIES && cat != Cat.APKS }
        val run = { sweep() }
        if (matter.isNotEmpty()) ask("These might matter", matter.take(8).joinToString("\n") { it.item.name } + (if (matter.size > 8) "\nand ${matter.size - 8} more" else "") + "\n\nThey'll be in the bin for 30 days if you need them back.", "Bin them", run) else run()
    }

    private fun sweep() {
        working = true
        val total = ticked.size; val from = groups; val go = ticked.toSet()
        val note = text("Moving to the bin…", 15.5f, bold = true).apply { gravity = Gravity.CENTER; minHeight = dp(52) }
        foot.removeAllViews(); foot.addView(note)
        val app = applicationContext
        thread {
            val done = Scan.remove(app, from, go) { n -> if (n % 10 == 0) runOnUiThread { note.text = "Moving to the bin · $n of $total" } }
            runOnUiThread {
                working = false; shown = null
                if (isDestroyed) return@runOnUiThread
                ticked.clear(); changed()
                if (done.failed > 0) say("${done.failed} couldn't be moved, or had changed since the check, so they were left alone.")
                if (done.entries.isEmpty()) { if (done.count > 0) say("Cleared."); return@runOnUiThread }
                foot.visibility = View.VISIBLE; foot.removeAllViews()
                foot.addView(row().apply {
                    addView(text("${Judge.size(done.bytes)} in the bin. Empty it to free the space.", 14f).apply { setLineSpacing(0f, 1.15f) }, lp(0, weight = 1f))
                    addView(button("Undo", small = true) { undo(done.entries) }, lp(Kit.W, start = dp(8)))
                    addView(button("Open bin", true, true) { startActivity(Intent(context, BinActivity::class.java)) }, lp(Kit.W, start = dp(8)))
                })
            }
        }
    }

    private fun undo(e: List<Bin.Entry>) = BinActivity.restore(this, e) { back -> say("$back put back."); Scan.start(this); foot.visibility = View.GONE }

    private fun tap(g: Group, p: Pick) {
        val next = Sorter.tap(g, ticked, p.item.path)
        if (next.size == ticked.size) say("One has to stay, so I've kept the other.")
        ticked.retainAll(next); ticked += next
        list.performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK)
        show()
    }

    private fun open(i: Item) {
        thread {
            // The gallery knows most files by path, not only photos.
            val u: Uri? = if (i.media > 0) FileScan.uri(i) else runCatching { MediaStore.Files.getContentUri("external").let { all -> contentResolver.query(all, arrayOf("_id"), "_data=?", arrayOf(i.path), null)?.use { if (it.moveToFirst()) ContentUris.withAppendedId(all, it.getLong(0)) else null } } }.getOrNull()
            val type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(i.ext) ?: if (i.video) "video/*" else if (i.image) "image/*" else "*/*"
            runOnUiThread { if (u == null || i.dir || i.ext == "apk") say(i.path.removePrefix(FileScan.root.path + "/")) else go(Intent(Intent.ACTION_VIEW).setDataAndType(u, type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }
        }
    }

    private inner class Rows : BaseAdapter() {
        override fun getCount() = maxOf(rows.size, 1)
        override fun getItem(p: Int) = rows.getOrNull(p)
        override fun getItemId(p: Int) = p.toLong()
        override fun getViewTypeCount() = 4
        override fun getItemViewType(p: Int) = when (val r = rows.getOrNull(p)) { null -> 3; is Head -> 0; is Line -> if (r.grid) 1 else 2; else -> 3 }
        override fun isEnabled(p: Int) = false

        override fun getView(p: Int, old: View?, parent: ViewGroup): View = when (val r = rows.getOrNull(p)) {
            is Head -> (old as? HeadRow ?: HeadRow()).also { it.show(r.g) }
            is Line -> if (r.grid) (old as? GridRow ?: GridRow(this@PickActivity)).also { v -> v.show(r.picks, ticked, { tap(r.g, it) }, { open(it.item) }) } else (old as? FileRow ?: FileRow()).also { it.show(r.g, r.picks[0]) }
            else -> text(if (Scan.step != null) "Still looking…" else "Nothing left here.", 15f, Kit.MUTED).apply { gravity = Gravity.CENTER; setPadding(0, dp(48), 0, 0) }
        }
    }

    /** A group's name, and its own tick-all. */
    private inner class HeadRow : LinearLayout(this) {
        private val name = text("", 15.5f, bold = true).apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.MIDDLE }
        private val sub = text("", 13f, Kit.MUTED)
        private val act = text("", 14f, Kit.HOT, true).apply { gravity = Gravity.CENTER; minHeight = dp(44); minWidth = dp(92); setPadding(dp(10), 0, dp(10), 0) }
        init {
            gravity = Gravity.CENTER_VERTICAL; setPadding(dp(16), dp(16), dp(10), dp(6))
            addView(column().apply { addView(name); addView(sub, lp(top = dp(3))) }, lp(0, weight = 1f)); addView(act, lp(Kit.W, start = dp(8)))
        }

        fun show(g: Group) {
            name.text = g.title; sub.text = g.sub ?: "${"%,d".format(g.picks.size)} · ${Judge.size(g.picks.sumOf { it.item.size })}"
            val out = g.extras.map { it.item.path }
            // Everything but the best; or, once they are, none.
            act.press {
                if (out.isNotEmpty() && ticked.containsAll(out)) ticked -= out.toSet() else { ticked += out; if (g.keepOne) g.picks.firstOrNull { it.best }?.let { ticked -= it.item.path }; spare(g) }
                show()
            }
            mark(g)
        }
        fun mark(g: Group) { val s = if (g.extras.isNotEmpty() && g.extras.all { it.item.path in ticked }) "Untick" else if (g.keepOne) "Tick extras" else "Tick all"; if (act.text.toString() != s) act.text = s }
        private fun show() = this@PickActivity.show()
    }

    /** One file. The whole line ticks it; holding opens it. */
    private inner class FileRow : LinearLayout(this) {
        private val kind = text("", 11f, Kit.MUTED, true).apply { gravity = Gravity.CENTER; background = Panel(d, 0x12FFFFFF, 0x30FFFFFF, 6f) }
        private val name = text("", 15f, bold = true).apply { maxLines = 2; ellipsize = android.text.TextUtils.TruncateAt.MIDDLE }
        private val note = text("", 13f, Kit.MUTED).apply { setLineSpacing(0f, 1.15f) }
        private val size = text("", 14f, bold = true)
        private val tick = Tick(this@PickActivity)
        private var path = ""
        init {
            gravity = Gravity.CENTER_VERTICAL; minimumHeight = dp(64); setPadding(dp(16), dp(8), dp(6), dp(8))
            addView(kind, lp(dp(44), dp(40)))
            addView(column().apply { addView(name); addView(note, lp(top = dp(4))) }, lp(0, weight = 1f, start = dp(12)))
            addView(size, lp(Kit.W, start = dp(8))); addView(tick, lp(dp(48), dp(48)))
        }

        fun show(g: Group, k: Pick) {
            path = k.item.path
            kind.text = if (k.item.dir) "DIR" else k.item.ext.take(4).uppercase().ifEmpty { "FILE" }
            name.text = k.item.name
            note.text = k.note; note.setTextColor(if (k.note.startsWith("Might matter")) Kit.GOLD else if (k.best) Kit.GOOD else Kit.MUTED)
            size.text = Judge.size(k.item.size); size.visibility = if (k.item.dir) View.GONE else View.VISIBLE
            press { tap(g, k) }
            setOnLongClickListener { open(k.item); true }
            mark(ticked)
        }
        fun mark(ticked: Set<String>) { tick.on = path in ticked; contentDescription = "${name.text}, ${if (tick.on) "ticked" else "not ticked"}" }
    }

    companion object { fun intent(c: Context, cat: Cat) = Intent(c, PickActivity::class.java).putExtra("cat", cat.name) }
}

/** Three photos across. */
class GridRow(context: Context) : LinearLayout(context) {
    private class Cell(val box: FrameLayout, val pic: ImageView, val tick: Tick, val note: android.widget.TextView)
    private val cells = List(3) { n ->
        val pic = ImageView(context).apply { scaleType = ImageView.ScaleType.CENTER_CROP; setBackgroundColor(0x14FFFFFF) }
        val tick = Tick(context).apply { over = true }
        val note = context.text("", 12f, bold = true).apply { setPadding(context.dp(6), context.dp(4), context.dp(6), context.dp(4)); maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END }
        val box = object : FrameLayout(context) { override fun onMeasure(w: Int, h: Int) = super.onMeasure(w, MeasureSpec.makeMeasureSpec(MeasureSpec.getSize(w), MeasureSpec.EXACTLY)) }
        box.addView(pic); box.addView(tick, FrameLayout.LayoutParams(context.dp(38), context.dp(38), Gravity.TOP or Gravity.END)); box.addView(note, FrameLayout.LayoutParams(Kit.W, Kit.W, Gravity.BOTTOM or Gravity.START))
        addView(box, lp(0, weight = 1f, start = if (n > 0) context.dp(4) else 0))
        Cell(box, pic, tick, note)
    }

    init { setPadding(context.dp(16), context.dp(2), context.dp(16), context.dp(2)) }

    private var picks: List<Pick> = emptyList()

    /** Just the ticks, for the same photos. */
    fun mark(ticked: Set<String>) = cells.forEachIndexed { i, c ->
        val p = picks.getOrNull(i) ?: return@forEachIndexed
        val on = p.item.path in ticked
        c.pic.alpha = if (on) .45f else 1f
        c.tick.on = on
        c.box.contentDescription = p.item.name + if (on) ", ticked" else ""
    }

    fun show(picks: List<Pick>, ticked: Set<String>, onTap: (Pick) -> Unit, onHold: (Pick) -> Unit) { this.picks = picks; bind(picks, onTap, onHold); mark(ticked) }

    private fun bind(picks: List<Pick>, onTap: (Pick) -> Unit, onHold: (Pick) -> Unit) = cells.forEachIndexed { i, c ->
        val p = picks.getOrNull(i)
        c.box.visibility = if (p == null) INVISIBLE else VISIBLE
        if (p == null) return@forEachIndexed
        Pics.photo(c.pic, p.item)
        val s = if (p.best) p.note.substringBefore(" ·") else if (p.item.video) "${Judge.size(p.item.size)}" + (if (p.item.length > 0) " · ${Sorter.length(p.item.length)}" else "") else p.note
        c.note.text = s; c.note.visibility = if (s.isEmpty()) GONE else VISIBLE
        c.note.setTextColor(if (p.best) 0xFF06210F.toInt() else Kit.TEXT)
        c.note.setBackgroundColor(if (p.best) Kit.GOOD else 0xB0000000.toInt())
        c.box.setOnClickListener { onTap(p) }
        c.box.setOnLongClickListener { onHold(p); true }
    }
}

/** What's been removed in the last 30 days. */
class BinActivity : Page() {
    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); changed() }

    override fun changed() {
        val all = if (Scan.filesAllowed()) Store.bin.entries().sortedByDescending { it.at } else emptyList()
        val now = System.currentTimeMillis()
        val c = column()
        c.addView(head("Bin", if (all.isEmpty()) "Files you remove wait here for 30 days." else "${"%,d".format(all.size)} files, ${Judge.size(all.sumOf { it.size })}. They still take up space until they're gone."))
        c.addView(list().also { l -> l.adapter = object : BaseAdapter() {
            override fun getCount() = all.size
            override fun getItem(p: Int) = all[p]
            override fun getItemId(p: Int) = p.toLong()
            override fun getView(p: Int, old: View?, parent: ViewGroup): View {
                val e = all[p]; val left = Bin.DAYS - ((now - e.at) / DAY).toInt()
                return row().apply {
                    minimumHeight = dp(66); setPadding(dp(16), dp(8), dp(12), dp(8))
                    addView(column().apply { addView(text(e.name, 15f, bold = true).apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.MIDDLE }); addView(text("${Judge.size(e.size)} · ${if (left <= 1) "goes tomorrow" else "goes in $left days"}", 13f, Kit.MUTED), lp(top = dp(4))) }, lp(0, weight = 1f))
                    addView(button("Put back", small = true) { restore(this@BinActivity, listOf(e)) { n -> say(if (n > 0) "Put back in ${java.io.File(e.path).parentFile?.name}." else "That couldn't be put back."); changed() } }, lp(Kit.W, start = dp(10)))
                }
            }
        } }, lp(h = 0, weight = 1f))
        body.removeAllViews(); body.addView(c)
        foot.removeAllViews(); foot.visibility = if (all.isEmpty()) View.GONE else View.VISIBLE
        foot.addView(row().apply {
            addView(button("Put all back") { restore(this@BinActivity, all) { n -> say("$n put back."); Scan.start(this@BinActivity); changed() } }, lp(0, weight = 1f))
            addView(button("Empty · ${Judge.size(all.sumOf { it.size })}", true) { ask("Empty the bin?", "${"%,d".format(all.size)} files will be gone for good.", "Empty it") { empty(all) } }, lp(0, weight = 1f, start = dp(8)))
        })
    }

    private fun empty(all: List<Bin.Entry>) {
        val app = applicationContext
        thread { val b = Store.bin.empty(all); Store.freed(app, b); Scan.space = Scan.space(app); runOnUiThread { if (!isDestroyed) { say("${Judge.size(b)} freed."); changed() } } }
    }

    companion object {
        /** Puts files back and tells the gallery, off the main thread. */
        fun restore(a: android.app.Activity, e: List<Bin.Entry>, after: (Int) -> Unit) {
            val app = a.applicationContext
            thread {
                val back = e.mapNotNull { Store.bin.back(it) }
                if (back.isNotEmpty()) android.media.MediaScannerConnection.scanFile(app, back.toTypedArray(), null, null)
                a.runOnUiThread { if (!a.isDestroyed) after(back.size) }
            }
        }
    }
}
