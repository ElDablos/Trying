package com.eldablos.crimsonclean

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.storage.StorageManager
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout

/** The front page: what's using the phone's space, how much could go, and the best place to start. */
class MainActivity : Page() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        DailyJob.schedule(this)
        changed()
    }

    override fun onResume() {
        super.onResume()
        val now = Scan.usageAllowed(this) to Scan.filesAllowed()
        // Checks by itself on opening, and again once something new's been allowed.
        if (Scan.step == null && (now.first || now.second) && now != Scan.with) Scan.start(this)
        changed()
    }

    override fun changed() {
        // The screen stays on while it's looking, so it isn't cut short.
        if (Scan.step != null) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val y = body.getChildAt(0)?.scrollY ?: 0
        val c = column().apply { setPadding(0, 0, 0, dp(28)) }
        val usage = Scan.usageAllowed(this); val filesOk = Scan.filesAllowed()
        c.addView(head("Crimson Clean", null, back = false).apply { if (Scan.step == null && (usage || filesOk)) addView(button("Check again", small = true) { Scan.start(this@MainActivity) }, lp(Kit.W)) })
        val inner = column().apply { setPadding(dp(16), 0, dp(16), 0) }
        c.addView(inner)
        if (!usage || !filesOk) inner.addView(setup(usage, filesOk), lp(top = dp(4)))
        if (usage || filesOk) {
            inner.addView(space(), lp(top = dp(if (!usage || !filesOk) 12 else 4)))
            Scan.step?.let { s -> inner.addView(row().apply { addView(android.widget.ProgressBar(context).apply { isIndeterminate = true }, lp(dp(22), dp(22))); addView(text(s, 14f, Kit.MUTED), lp(0, weight = 1f, start = dp(12))) }, lp(top = dp(14))) }
            Scan.problem?.let { inner.addView(text("The check stopped early ($it). Tap Check again to carry on.", 14f, Kit.GOLD), lp(top = dp(14))) }
            tips()?.let { inner.addView(it, lp(top = dp(12))) }
            inner.addView(places(), lp(top = dp(12)))
            if (Scan.grown.isNotEmpty()) inner.addView(card().apply {
                addView(label("What's grown since ${Judge.date(Scan.grownSince, System.currentTimeMillis())}"))
                for ((a, by) in Scan.grown) addView(line(a.label, "Now ${Judge.size(a.size)}", "+${Judge.size(by)}", Kit.GOLD) { startActivity(AppActivity.intent(context, a.pkg)) })
            }, lp(top = dp(12)))
            inner.addView(more(), lp(top = dp(12)))
        }
        body.removeAllViews()
        body.addView(scroll(c).also { s -> s.post { s.scrollTo(0, y) } })
    }

    private fun setup(usage: Boolean, files: Boolean) = card(true).apply {
        addView(text("Two things to allow", 18f, bold = true))
        addView(text("Everything stays on your phone. This app can't use the internet.", 14f, Kit.MUTED).apply { setLineSpacing(0f, 1.2f) }, lp(top = dp(6)))
        fun step(title: String, why: String, done: Boolean, open: () -> Unit) = addView(row().apply {
            addView(column().apply { addView(text(title, 15.5f, bold = true)); addView(text(why, 13f, Kit.MUTED).apply { setLineSpacing(0f, 1.15f) }, lp(top = dp(4))) }, lp(0, weight = 1f))
            addView(if (done) chip("Allowed", Kit.GOOD) else button("Allow", true, true, open), lp(Kit.W, start = dp(12)))
        }, lp(top = dp(16)))
        step("Usage access", "To see which apps you open. Find Crimson Clean in the list and switch it on.", usage) {
            // Straight to this app's own switch where the phone has one.
            try { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:$packageName"))) } catch (e: Exception) { go(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }
        }
        step("All files access", "To find copies, old downloads and big files.", files) {
            try { startActivity(Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:$packageName"))) } catch (e: Exception) { go(Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION)) }
        }
    }

    private fun space() = card(true).apply {
        val s = Scan.space ?: Scan.space(context) ?: return@apply
        val used = s.total - s.free
        addView(row().apply {
            addView(column().apply { addView(text("${Judge.size(s.free)} free", 27f, bold = true)); addView(text("${Judge.size(used)} of ${Judge.size(s.total)} used", 13.5f, Kit.MUTED), lp(top = dp(5))) }, lp(0, weight = 1f))
            val could = Scan.tips(Scan.apps, Scan.files).sumOf { it.bytes }
            if (could > 0) addView(column().apply { gravity = Gravity.END; addView(text(Judge.size(could), 27f, Kit.HOT, true)); addView(text("to look through", 13.5f, Kit.MUTED), lp(Kit.W, top = dp(5))) }, lp(Kit.W))
        })
        val apps = Scan.apps.sumOf { it.app.size }
        val parts = listOf("Apps" to apps to Kit.RED, "Photos" to Scan.photos to Kit.GOLD, "Videos" to Scan.videos to Kit.PLUM, "Files" to Scan.others to Kit.SKY)
        val rest = (used - parts.sumOf { it.first.second }).coerceAtLeast(0)
        val all = parts + ("System" to rest to Kit.STONE)
        addView(Bar(context, all.map { it.first.second.toFloat() / s.total to it.second }), lp(h = dp(14), top = dp(16)))
        val shown = all.filter { it.first.second > 0 }
        for (line in shown.chunked(3)) addView(row().apply {
            for (i in 0 until 3) addView(line.getOrNull(i)?.let { (what, color) -> row().apply {
                addView(View(context).apply { background = android.graphics.drawable.GradientDrawable().apply { shape = android.graphics.drawable.GradientDrawable.OVAL; setColor(color) } }, lp(dp(8), dp(8)))
                addView(column().apply { addView(text(what.first, 12.5f, Kit.MUTED)); addView(text(Judge.size(what.second), 14f, bold = true), lp(top = dp(3))) }, lp(Kit.W, start = dp(8)))
            } } ?: View(context), lp(0, weight = 1f))
        }, lp(top = dp(13)))
    }

    private fun tips(): LinearLayout? {
        val tips = Scan.tips(Scan.apps, Scan.files).ifEmpty { return if (Scan.step == null && Scan.finished > 0) card().apply { addView(label("Best things to do first")); addView(text("Nothing much to clean up. Your phone's in good shape.", 14.5f, Kit.MUTED), lp(top = dp(10))) } else null }
        return card().apply {
            addView(label("Best things to do first"))
            for (t in tips.take(5)) addView(line(t.title, t.detail, Judge.size(t.bytes), if (t.sure) Kit.GOOD else Kit.TEXT) { startActivity(if (t.apps) Intent(context, AppsActivity::class.java) else PickActivity.intent(context, t.cat!!)) })
        }
    }

    private fun places() = card().apply {
        fun n(c: Collection<Cat>) = c.sumOf { k -> Scan.files[k].orEmpty().sumOf { it.extras.size } }
        fun b(c: Collection<Cat>) = c.sumOf { k -> Scan.files[k].orEmpty().sumOf { g -> g.extras.sumOf { it.item.size } } }
        addView(label("Everything"))
        val go = Scan.apps.count { it.verdict == Verdict.REMOVE }; val call = Scan.apps.count { it.verdict == Verdict.CALL }
        addView(line("Apps", if (Scan.apps.isEmpty()) "Needs usage access" else "$go to remove, $call to decide on, ${Scan.apps.size} in all") { startActivity(Intent(context, AppsActivity::class.java)) })
        val media = Cat.entries.filter { it.media }; val rest = Cat.entries - media.toSet()
        addView(line("Photos and videos", "${"%,d".format(n(media))} to look at", Judge.size(b(media))) { startActivity(FilesActivity.intent(context, true)) })
        addView(line("Files", "${"%,d".format(n(rest))} to look at", Judge.size(b(rest))) { startActivity(FilesActivity.intent(context, false)) })
        val snoop = Scan.apps.count { Judge.snooping(it) != null }
        addView(line("Privacy", if (snoop == 0) "No unused apps with access to anything private" else "$snoop app${if (snoop == 1) "" else "s"} you don't use can still see private things") { startActivity(Intent(context, PrivacyActivity::class.java)) })
        val bin = if (Scan.filesAllowed()) Store.bin.entries() else emptyList()
        addView(line("Bin", if (bin.isEmpty()) "Empty" else "${"%,d".format(bin.size)} file${if (bin.size == 1) "" else "s"}, kept for 30 days", if (bin.isEmpty()) null else Judge.size(bin.sumOf { it.size })) { startActivity(Intent(context, BinActivity::class.java)) })
    }

    private fun more() = card().apply {
        addView(label("More"))
        val cache = Scan.apps.sumOf { it.app.cache }
        if (cache > 0 && Scan.filesAllowed()) addView(line("Clear temporary app files", "Apps build these up again, so only worth it when you're short of space", Judge.size(cache)) {
            try { @Suppress("DEPRECATION") startActivityForResult(Intent(StorageManager.ACTION_CLEAR_APP_CACHE), 2) } catch (e: Exception) { say("Your phone couldn't open that.") }
        })
        val on = Store.remind(context)
        addView(line("Monthly reminder", "A quiet notification when it's been a month", if (on) "On" else "Off", if (on) Kit.GOOD else Kit.MUTED) {
            Store.remind(context, !on)
            if (!on) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
            changed()
        })
        val kept = Store.keptFiles(context).size
        if (kept > 0) addView(line("Files you've kept", "Offer them again next time", "$kept") { ask("Offer these again?", "The $kept files you said to keep will be checked again next time.", "Yes") { Store.forgetKeptFiles(context); changed() } })
        Store.freed(context).takeIf { it > 0 }?.let { addView(line("Cleared so far", null, Judge.size(it), Kit.GOOD)) }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == 2 && resultCode == RESULT_OK) { say("Temporary files cleared."); Scan.start(this) }
    }
}
