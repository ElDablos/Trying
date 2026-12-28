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
    private var rows: List<Any> = emptyList()
    private val adapter = Rows()
    private var working = false
    private class Head(val g: Group)
    private class Line(val g: Group, val picks: List<Pick>, val grid: Boolean)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val c = column()
        c.addView(head(cat.label, cat.about + if (cat.media) " Hold one to see it properly." else " Tap a name to open it."))
        c.addView(list().also { it.adapter = adapter }, lp(h = 0, weight = 1f))
        body.addView(c)
        val had = savedInstanceState?.getStringArrayList("ticked")
        ticked += had ?: Scan.files[cat].orEmpty().flatMap { it.picks }.filter { it.sure && !it.best }.map { it.item.path }
        changed()
    }

    // Only the first few thousand: more than that is too much to hand to Android at once.
    override fun onSaveInstanceState(s: Bundle) { super.onSaveInstanceState(s); if (ticked.size < 3000) s.putStringArrayList("ticked", ArrayList(ticked)) }

    override fun changed() {
        if (working) return
        groups = Scan.files[cat].orEmpty()
        ticked.retainAll(groups.flatMap { g -> g.picks.map { it.item.path } }.toSet())
        rows = groups.flatMap { g ->
            val (pics, files) = g.picks.partition { it.item.media > 0 && cat != Cat.DOWNLOADS && cat != Cat.WHATSAPP || it.item.media > 0 && it.item.let { i -> i.image || i.video } }
            listOf(Head(g)) + pics.chunked(3).map { Line(g, it, true) } + files.map { Line(g, listOf(it), false) }
        }
        adapter.notifyDataSetChanged()
        foot()
    }

    private fun foot() {
        foot.removeAllViews()
        foot.visibility = if (ticked.isEmpty()) View.GONE else View.VISIBLE
        val picks = groups.flatMap { it.picks }.filter { it.item.path in ticked }.distinctBy { it.item.path }
        foot.addView(row().apply {
            addView(button("Keep these") { Store.keepFiles(context, ticked.toSet()); Scan.forget(ticked.toSet()); say("Kept. They won't be offered again.") }, lp(Kit.W))
            addView(button("Bin ${"%,d".format(picks.size)} · ${Judge.size(picks.sumOf { it.item.size })}", true) { remove(picks) }, lp(0, weight = 1f, start = dp(8)))
        })
    }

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
                working = false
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
        val path = p.item.path
        if (!Sorter.allowed(g, ticked, path)) return say("One of these has to stay.")
        if (!ticked.remove(path)) ticked += path
        adapter.notifyDataSetChanged(); foot()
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
            is Head -> header(r.g)
            is Line -> if (r.grid) (old as? GridRow ?: GridRow(this@PickActivity)).also { v -> v.show(r.picks, ticked, { tap(r.g, it) }, { open(it.item) }) } else file(r.g, r.picks[0])
            else -> text(if (Scan.step != null) "Still looking…" else "Nothing left here.", 15f, Kit.MUTED).apply { gravity = Gravity.CENTER; setPadding(0, dp(48), 0, 0) }
        }

        private fun header(g: Group) = row().apply {
            setPadding(dp(16), dp(16), dp(10), dp(6))
            addView(column().apply { addView(text(g.title, 15.5f, bold = true).apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.MIDDLE }); addView(text(g.sub ?: "${"%,d".format(g.picks.size)} · ${Judge.size(g.picks.sumOf { it.item.size })}", 13f, Kit.MUTED), lp(top = dp(3))) }, lp(0, weight = 1f))
            val out = g.extras.map { it.item.path }
            // Everything but the best; or, once they are, none.
            val all = out.isNotEmpty() && ticked.containsAll(out)
            addView(text(if (all) "Untick" else if (g.keepOne) "Tick extras" else "Tick all", 14f, Kit.HOT, true).apply { gravity = Gravity.CENTER; minHeight = dp(44); setPadding(dp(10), 0, dp(10), 0); press {
                if (all) ticked -= out.toSet() else { ticked += if (g.keepOne && g.picks.none { it.best }) out.drop(1) else out; if (g.keepOne) g.picks.firstOrNull { it.best }?.let { ticked -= it.item.path } }
                this@Rows.notifyDataSetChanged(); foot()
            } }, lp(Kit.W, start = dp(8)))
        }

        private fun file(g: Group, k: Pick) = row().apply {
            minimumHeight = dp(64); setPadding(dp(16), dp(8), dp(6), dp(8))
            addView(text(if (k.item.dir) "DIR" else k.item.ext.take(4).uppercase().ifEmpty { "FILE" }, 11f, Kit.MUTED, true).apply { gravity = Gravity.CENTER; background = Panel(d, 0x12FFFFFF, 0x30FFFFFF, 6f) }, lp(dp(44), dp(40)))
            addView(column().apply {
                addView(text(k.item.name, 15f, bold = true).apply { maxLines = 2; ellipsize = android.text.TextUtils.TruncateAt.MIDDLE })
                addView(text(k.note, 13f, if (k.note.startsWith("Might matter")) Kit.GOLD else if (k.best) Kit.GOOD else Kit.MUTED).apply { setLineSpacing(0f, 1.15f) }, lp(top = dp(4)))
                press { open(k.item) }
            }, lp(0, weight = 1f, start = dp(12)))
            if (!k.item.dir) addView(text(Judge.size(k.item.size), 14f, bold = true), lp(Kit.W, start = dp(8)))
            addView(Tick(context).apply { on = k.item.path in ticked; contentDescription = "Tick ${k.item.name}"; setOnClickListener { tap(g, k) } }, lp(dp(48), dp(48)))
        }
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

    fun show(picks: List<Pick>, ticked: Set<String>, onTap: (Pick) -> Unit, onHold: (Pick) -> Unit) = cells.forEachIndexed { i, c ->
        val p = picks.getOrNull(i)
        c.box.visibility = if (p == null) INVISIBLE else VISIBLE
        if (p == null) return@forEachIndexed
        val on = p.item.path in ticked
        Pics.photo(c.pic, p.item)
        c.pic.alpha = if (on) .45f else 1f
        c.tick.on = on
        val s = if (p.best) p.note.substringBefore(" ·") else if (p.item.video) "${Judge.size(p.item.size)}" + (if (p.item.length > 0) " · ${Sorter.length(p.item.length)}" else "") else p.note
        c.note.text = s; c.note.visibility = if (s.isEmpty()) GONE else VISIBLE
        c.note.setTextColor(if (p.best) 0xFF06210F.toInt() else Kit.TEXT)
        c.note.setBackgroundColor(if (p.best) Kit.GOOD else 0xB0000000.toInt())
        c.box.contentDescription = p.item.name + if (on) ", ticked" else ""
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
