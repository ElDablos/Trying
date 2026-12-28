package com.eldablos.crimson.assistant

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.MediaStore
import android.widget.Toast
import com.eldablos.crimson.R
import com.eldablos.crimson.core.DocText
import com.eldablos.crimson.core.Pay
import com.eldablos.crimson.core.Savings
import com.eldablos.crimson.core.SysLog
import java.time.LocalDate

/**
 * Notices a screenshot of Nory (Samsung puts the app's name in the file's) and asks what it is: the rota, a
 * payslip, or nothing. Also notices the payslip PDF Nory downloads, which the phone reads by itself. Only names are looked at. The picture itself is read, and sent to the AI, only once you
 * tap one of the buttons.
 */
object NoryShots {
    private const val CHANNEL = "nory_shots"
    const val NOTE = 6201
    const val SLIP = 6206
    private const val JOB = 62
    private val FILES: Uri get() = MediaStore.Files.getContentUri(MediaStore.VOLUME_EXTERNAL)
    /** Screenshots this close together are one rota, scrolled. */
    private const val TOGETHER = 10 * 60_000L

    private fun prefs(context: Context) = context.getSharedPreferences("nory_shots", Context.MODE_PRIVATE)
    fun on(context: Context) = prefs(context).getBoolean("on", true)
    fun setOn(context: Context, on: Boolean) {
        prefs(context).edit().putBoolean("on", on).putLong("seen", System.currentTimeMillis()).apply()
        if (on) watch(context) else { context.getSystemService(JobScheduler::class.java)?.cancel(JOB); clear(context); clear(context, SLIP) }
    }

    /** "Screenshot_20261228_101500_Nory Team.jpg". Pure. */
    fun isNory(name: String): Boolean = name.contains("screenshot", true) && Regex("(?<![a-z])nory", RegexOption.IGNORE_CASE).containsMatchIn(name.substringAfter('_', ""))

    /** What Nory downloads: "payslip-Fortnightly (2).pdf", or any PDF with payslip in its name. Pure. */
    fun isPayslip(name: String): Boolean = Regex("pay[ _-]?slip.*\\.pdf$", RegexOption.IGNORE_CASE).containsMatchIn(name.trim())

    /** Has Android wake [NoryShotJob] when a picture's added (each time it fires it has to be set again). */
    fun watch(context: Context) {
        if (!on(context)) return
        val js = context.getSystemService(JobScheduler::class.java) ?: return
        if (js.getPendingJob(JOB) != null) return
        if (!prefs(context).contains("seen")) prefs(context).edit().putLong("seen", System.currentTimeMillis()).apply()
        runCatching {
            js.schedule(JobInfo.Builder(JOB, ComponentName(context, NoryShotJob::class.java))
                .addTriggerContentUri(JobInfo.TriggerContentUri(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, JobInfo.TriggerContentUri.FLAG_NOTIFY_FOR_DESCENDANTS))
                .addTriggerContentUri(JobInfo.TriggerContentUri(FILES, JobInfo.TriggerContentUri.FLAG_NOTIFY_FOR_DESCENDANTS))
                .setTriggerContentUpdateDelay(1500).setTriggerContentMaxDelay(5000).build())
        }.onFailure { SysLog.warn("Nory", "Can't watch for screenshots: ${it.javaClass.simpleName}") }
    }

    /** Looks for new Nory screenshots since last time and asks about them. Blocking. */
    @Synchronized
    fun check(context: Context) {
        if (!on(context)) return
        val p = prefs(context)
        val now = System.currentTimeMillis()
        // An hour back at most, and never from before it was switched on; what's been asked about is remembered.
        val since = maxOf(p.getLong("seen", now), now - 60 * 60_000L)
        val known = p.getString("known", "").orEmpty().split(',').mapNotNull { it.toLongOrNull() }
        val shots = ArrayList<Long>()
        val slips = ArrayList<Long>()
        try {
            context.contentResolver.query(FILES, arrayOf(MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME),
                "${MediaStore.MediaColumns.DATE_ADDED} >= ?", arrayOf("${since / 1000}"), "${MediaStore.MediaColumns._ID} ASC")?.use { c ->
                while (c.moveToNext()) {
                    val id = c.getLong(0)
                    val name = c.getString(1).orEmpty()
                    if (id in known) continue
                    if (isNory(name)) shots += id else if (isPayslip(name)) slips += id
                }
            }
        } catch (e: Exception) {
            return
        }
        if (shots.isEmpty() && slips.isEmpty()) return
        val e = p.edit().putString("known", (known + shots + slips).takeLast(60).joinToString(","))
        // Downloaded twice, it's still one payslip: the newest.
        slips.lastOrNull()?.let { e.putLong("slip", it) }
        val all = if (shots.isEmpty()) emptyList() else ((if (now - p.getLong("asked", 0) < TOGETHER) waiting(context) else emptyList()) + shots).distinct().takeLast(5)
        if (all.isNotEmpty()) e.putString("waiting", all.joinToString(",")).putLong("asked", now)
        e.apply()
        if (all.isNotEmpty()) ask(context, all)
        if (slips.isNotEmpty()) askSlip(context, slips.last())
    }

    private fun waiting(context: Context) = prefs(context).getString("waiting", "").orEmpty().split(',').mapNotNull { it.toLongOrNull() }
    private fun uri(id: Long): Uri = ContentUris.withAppendedId(FILES, id)

    fun clear(context: Context, note: Int = NOTE) {
        prefs(context).edit().remove(if (note == SLIP) "slip" else "waiting").apply()
        context.getSystemService(NotificationManager::class.java)?.cancel(note)
    }

    /** A payslip's been downloaded: save it and check the hours? */
    private fun askSlip(context: Context, id: Long) {
        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        channel(nm)
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        fun act(label: String, action: String, code: Int) = Notification.Action.Builder(null, label, PendingIntent.getBroadcast(context, code, Intent(context, NoryShotReceiver::class.java).setAction(action), flags)).build()
        val open = PendingIntent.getActivity(context, 6209, Intent(context, AssistantActivity::class.java).setAction(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri(id)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags)
        val text = "Tap Save and check: it goes into Money, and the hours are checked against your shifts."
        runCatching {
            nm.notify(SLIP, Notification.Builder(context, CHANNEL).setSmallIcon(R.drawable.ic_alarm).setContentTitle("New payslip downloaded")
                .setContentText(text).setStyle(Notification.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true)
                .addAction(act("Save and check", NoryShotReceiver.SLIP, 6207)).addAction(act("Not now", NoryShotReceiver.SLIP_NO, 6208)).build())
        }
    }

    private fun channel(nm: NotificationManager) {
        if (nm.getNotificationChannel(CHANNEL) == null) nm.createNotificationChannel(NotificationChannel(CHANNEL, "Rota and payslips from Nory", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Asks about a Nory screenshot or a payslip you've downloaded"
        })
    }

    private fun ask(context: Context, ids: List<Long>) {
        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        channel(nm)
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        fun act(label: String, action: String, code: Int) = Notification.Action.Builder(null, label, PendingIntent.getBroadcast(context, code, Intent(context, NoryShotReceiver::class.java).setAction(action), flags)).build()
        // Tapping the words opens Jarvis with the picture attached and nothing sent.
        val open = PendingIntent.getActivity(context, 6205, Intent(context, AssistantActivity::class.java).setAction(Intent.ACTION_SEND).setType("image/*").putExtra(Intent.EXTRA_STREAM, uri(ids.last())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags)
        val who = Agent.assistantName(context)
        val text = "Tap Add shifts and $who reads ${if (ids.size == 1) "the screenshot" else if (ids.size == 2) "both screenshots" else "all ${ids.size} screenshots"} and saves your shifts, alarms and calendar."
        runCatching {
            nm.notify(NOTE, Notification.Builder(context, CHANNEL).setSmallIcon(R.drawable.ic_alarm)
                .setContentTitle(if (ids.size == 1) "Is this your new rota?" else "Is this your new rota? (${ids.size} screenshots)")
                .setContentText(text).setStyle(Notification.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true)
                .addAction(act("Add shifts", NoryShotReceiver.ROTA, 6202)).addAction(act("It's a payslip", NoryShotReceiver.PAYSLIP, 6203)).addAction(act("Neither", NoryShotReceiver.NO, 6204)).build())
        }
    }

    /** You tapped a button: the pictures go to Jarvis with what they are, and he works in the background. Blocking. */
    fun send(context: Context, ask: String, note: Int = NOTE): Boolean {
        if (AgentRunner.busy) return false
        val ids = if (note == SLIP) listOfNotNull(prefs(context).getLong("slip", 0).takeIf { it > 0 }) else waiting(context)
        val files = ids.mapNotNull { DocText.copy(context, uri(it), if (note == SLIP) "application/pdf" else "image/*") }
        if (files.isEmpty()) { clear(context, note); return true }
        Chat.load(context)
        // A chat of its own, unless you're in one right now.
        val open = AgentRunner.ui != null
        if (!open) Chat.archive(context)
        Chat.add(org.json.JSONObject().put("t", "me").put("text", files.joinToString("\n") { "📎 ${it.name}" } + "\n" + ask).put("at", System.currentTimeMillis()))
        if (!AgentRunner.start(context, ask, files, files)) return false
        clear(context, note)
        if (open) runCatching { context.startActivity(Intent(context, AssistantActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra(AssistantActivity.EXTRA_RESUME, true)) }
        return true
    }
}

/** A picture's been added somewhere: see if it's a Nory screenshot, then go back to waiting. */
class NoryShotJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        Thread {
            try { NoryShots.check(applicationContext) } catch (e: Exception) { SysLog.warn("Nory", "Screenshot check: ${e.javaClass.simpleName}") }
            jobFinished(params, false)
            NoryShots.watch(applicationContext)
        }.start()
        return true
    }

    override fun onStopJob(params: JobParameters) = true
}

/** The buttons on the screenshot question, on payday's savings reminder, and Undo on Jarvis's answers. */
class NoryShotReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val app = context.applicationContext
        fun toast(s: String) = android.os.Handler(android.os.Looper.getMainLooper()).post { Toast.makeText(app, s, Toast.LENGTH_LONG).show() }
        val wait = goAsync()
        Thread {
            try {
                when (intent.action) {
                    ROTA, PAYSLIP -> {
                        val ask = if (intent.action == ROTA) "This is my rota from Nory: save every shift on it." else "This is my payslip: save it."
                        if (!NoryShots.send(app, ask)) toast("Still finishing the last thing: tap it again in a moment")
                    }
                    NO -> NoryShots.clear(app)
                    SLIP -> if (!NoryShots.send(app, "This is my payslip: save it.", NoryShots.SLIP)) toast("Still finishing the last thing: tap it again in a moment")
                    SLIP_NO -> NoryShots.clear(app, NoryShots.SLIP)
                    UNDO -> { AgentRunner.cancelNotification(); toast(Tools.undo(intent.getStringExtra("undo").orEmpty())) }
                    SAVED, SKIP -> {
                        app.getSystemService(NotificationManager::class.java)?.cancel(PayDay.NOTE)
                        PayDay.answer(app, LocalDate.parse(intent.getStringExtra("payday")), if (intent.action == SAVED) intent.getDoubleExtra("put", 0.0) else 0.0)?.let { toast(it) }
                    }
                }
            } catch (e: Exception) {
                SysLog.error("Nory", "${intent.action}: ${e.javaClass.simpleName}")
            } finally {
                runCatching { wait?.finish() }
            }
        }.start()
    }

    companion object {
        const val ROTA = "com.eldablos.crimson.shot.ROTA"
        const val PAYSLIP = "com.eldablos.crimson.shot.PAYSLIP"
        const val NO = "com.eldablos.crimson.shot.NO"
        const val SLIP = "com.eldablos.crimson.slip.SAVE"
        const val SLIP_NO = "com.eldablos.crimson.slip.NO"
        const val UNDO = "com.eldablos.crimson.shot.UNDO"
        const val SAVED = "com.eldablos.crimson.savings.SAVED"
        const val SKIP = "com.eldablos.crimson.savings.SKIP"
    }
}

/** Payday's "put £83 aside" and what you answer. */
object PayDay {
    const val NOTE = 6210

    fun check(context: Context) {
        val n = Savings.ask(context) ?: return
        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        if (nm.getNotificationChannel("savings") == null) nm.createNotificationChannel(NotificationChannel("savings", "Savings goal", NotificationManager.IMPORTANCE_HIGH).apply { description = "On payday, how much to put aside" })
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        fun act(label: String, action: String, code: Int) = Notification.Action.Builder(null, label, PendingIntent.getBroadcast(context, code,
            Intent(context, NoryShotReceiver::class.java).setAction(action).putExtra("payday", n.payday.toString()).putExtra("put", n.put), flags)).build()
        val open = PendingIntent.getActivity(context, 6213, Intent(context, SavingsActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags)
        val text = if (n.parts.size > 1) n.parts.joinToString(", ") { (g, x) -> "${Savings.pounds(x.put)} for ${g.title}" } + "."
        else n.parts[0].let { (g, x) -> "You've saved ${Savings.pounds(g.saved)} of ${Savings.pounds(g.amount)}${if (g.name.isNotBlank()) " for ${g.name}" else ""}. " +
            if (x.paydays == 1) "This is the last payday before your date." else "${x.paydays} paydays to go, counting today." }
        runCatching {
            nm.notify(NOTE, Notification.Builder(context, "savings").setSmallIcon(R.drawable.ic_alarm).setContentTitle("Payday: put ${Savings.pounds(n.put)} aside")
                .setContentText(text).setStyle(Notification.BigTextStyle().bigText(text)).setContentIntent(open)
                .addAction(act("Done, it's saved", NoryShotReceiver.SAVED, 6211)).addAction(act("Skip this one", NoryShotReceiver.SKIP, 6212)).build())
        }
    }

    /** Dealt with somewhere else (in chat, or on the goals page): the question goes away. */
    fun settle(context: Context) {
        val today = LocalDate.now()
        if (Savings.due(Savings.all(context), today, Pay.setup(context))?.payday != today) context.getSystemService(NotificationManager::class.java)?.cancel(NOTE)
    }

    /** You've put the shares for [payday] aside (or skipped it, with [put] nothing): counts it and says where that leaves you. */
    fun answer(context: Context, payday: LocalDate, put: Double): String? {
        val setup = Pay.setup(context)
        val goals = Savings.all(context).map { g -> Savings.next(g, payday, setup)?.takeIf { it.payday == payday }?.let { g.answered(payday, if (put > 0) it.put else 0.0) } ?: g }
        if (goals.isEmpty()) return null
        Savings.save(context, goals)
        val saved = "${Savings.pounds(goals.sumOf { it.saved })} of ${Savings.pounds(goals.sumOf { it.amount })} saved"
        val next = Savings.due(goals, LocalDate.now(), setup)
        return when {
            goals.all { it.done } -> "That's it: ${Savings.pounds(goals.sumOf { it.amount })} saved. Well done."
            next == null -> "$saved, and no paydays left before your date."
            put > 0 -> "$saved. Next payday: ${Savings.pounds(next.put)}."
            else -> "Skipped. It's now ${Savings.pounds(next.put)} next payday."
        }
    }
}
