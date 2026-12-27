package com.eldablos.crimson.assistant

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.widget.Toast
import com.eldablos.crimson.core.Checkup
import com.eldablos.crimson.core.SysLog
import com.eldablos.crimson.core.Ui
import java.util.concurrent.TimeUnit

/** The phone check-up: what's worth doing, battery and storage, unused apps, and a report you read before sharing. */
class CheckupActivity : Page() {
    private var run = 0
    /** The report's been opened out to read. */
    private var full = false

    override fun onResume() {
        super.onResume()
        check()
    }

    private fun check() {
        val mine = ++run
        if (page.childCount == 0) { head("Phone check-up", "Having a look…") { finish() } }
        Thread {
            val r = try { Checkup.read(applicationContext) } catch (e: Exception) { SysLog.error("Check-up", "${e.javaClass.simpleName}: ${e.message.orEmpty().take(100)}"); null }
            runOnUiThread { if (!isDestroyed && mine == run) if (r != null) show(r) else Toast.makeText(this, "Couldn't finish the check-up", Toast.LENGTH_LONG).show() }
        }.start()
    }

    internal fun show(r: Checkup.Report) {
        val now = System.currentTimeMillis()
        val at = scroller.scrollY
        page.removeAllViews()
        head("Phone check-up", "Nothing leaves your phone unless you share it") { finish() }
        val advice = Checkup.advice(r, now)
        section("Worth doing", if (advice.isEmpty()) "Nothing. Your phone's in good shape." else null).apply {
            advice.forEach { addView(Ui.text(context, "•  $it", 14.5f, Ui.TEXT).apply { setLineSpacing(0f, 1.25f) }, Ui.lp(top = dp(10))) }
            if (!r.batteryFree) buttons(Ui.button(context, "Let Crimson run freely", primary = true) { open(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))) })
        }
        section("Phone").apply {
            line("Battery", "${r.battery}%${if (r.charging) ", charging" else ""} · ${r.temperature.toInt()}°", if (r.temperature >= 42f || r.battery < 15) Ui.WARN else Ui.GOOD)
            line("Storage free", "${Checkup.size(r.storageFree)} of ${Checkup.size(r.storageTotal)}", if (r.storageFree < r.storageTotal / 10) Ui.WARN else Ui.GOOD) { open(Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS)) }
            line("Memory free", "${Checkup.size(r.memoryFree)} of ${Checkup.size(r.memoryTotal)}")
            line("Since last restart", TimeUnit.MILLISECONDS.toDays(r.uptime).let { if (it == 0L) "today" else if (it == 1L) "1 day" else "$it days" })
        }
        if (!r.usage) section("Apps you don't use", "With usage access, this shows which apps you never open and how much space they take.").apply {
            buttons(Ui.button(context, "Allow usage access", primary = true) { open(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) })
        } else {
            val old = Checkup.unused(r.apps, now)
            section("Not opened in two months", if (old.isEmpty()) "None: you use everything you've got." else "Tap one to see it, or to uninstall it.").apply {
                old.take(8).forEach { a -> line(a.label, if (a.bytes > 0) Checkup.size(a.bytes) else "") { open(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", a.pkg, null))) } }
                if (old.size > 8) addView(Ui.text(context, "and ${old.size - 8} more, in the report below", 13f, Ui.MUTED), Ui.lp(top = dp(8)))
            }
            val top = r.apps.filter { it.week > 60_000 }.sortedByDescending { it.week }.take(5)
            if (top.isNotEmpty()) section("Most used this week").apply { top.forEach { line(it.label, Checkup.time(it.week)) } }
        }
        val text = Checkup.text(r, now)
        section("Share the report", "The report lists the names of your apps, how much you use them, and any problems Crimson has had. No messages, photos, files, accounts or passwords. Read it first, then share it with Claude to get suggestions made for your phone.").apply {
            buttons(Ui.button(context, if (full) "Hide it" else "Read it") { full = !full; show(r) }, Ui.button(context, "Copy it", primary = true) {
                getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("Phone check-up", text))
                Toast.makeText(context, "Copied. Paste it into the chat with Claude.", Toast.LENGTH_LONG).show()
            })
            buttons(Ui.button(context, "Share it another way") { open(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Share the check-up")) })
            if (full) addView(Ui.text(context, text, 12f, Ui.MUTED, android.graphics.Typeface.MONOSPACE).apply { setLineSpacing(0f, 1.3f); setTextIsSelectable(true) }, Ui.lp(top = dp(14)))
        }
        scroller.post { scroller.scrollTo(0, at) }
    }

    private fun open(i: Intent) = try { startActivity(i) } catch (e: Exception) { Toast.makeText(this, "Couldn't open that page", Toast.LENGTH_SHORT).show() }
}
