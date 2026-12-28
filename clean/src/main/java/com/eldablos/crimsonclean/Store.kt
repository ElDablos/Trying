package com.eldablos.crimsonclean

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import org.json.JSONObject
import kotlin.concurrent.thread

/** What's remembered between visits. */
object Store {
    val bin by lazy { Bin(FileScan.root) }
    private fun p(c: Context) = c.getSharedPreferences("clean", Context.MODE_PRIVATE)

    fun kept(c: Context): Set<String> = p(c).getStringSet("kept", null).orEmpty().toSet()
    fun keep(c: Context, pkg: String, on: Boolean) = p(c).edit().putStringSet("kept", if (on) kept(c) + pkg else kept(c) - pkg).apply()
    fun keptFiles(c: Context): Set<String> = p(c).getStringSet("kept_files", null).orEmpty().toSet()
    fun keepFiles(c: Context, paths: Set<String>) = p(c).edit().putStringSet("kept_files", keptFiles(c) + paths).apply()
    fun forgetKeptFiles(c: Context) = p(c).edit().remove("kept_files").apply()

    /** Space freed since the app was first used. */
    fun freed(c: Context): Long = p(c).getLong("freed", 0)
    fun freed(c: Context, more: Long) = p(c).edit().putLong("freed", freed(c) + more).apply()

    fun checked(c: Context): Long = p(c).getLong("checked", 0)
    fun checked(c: Context, at: Long) = p(c).edit().putLong("checked", at).apply()

    fun remind(c: Context): Boolean = p(c).getBoolean("remind", false)
    fun remind(c: Context, on: Boolean) { p(c).edit().putBoolean("remind", on).apply() }

    fun sizes(c: Context): Pair<Long, Map<String, Long>>? = runCatching { JSONObject(p(c).getString("sizes", null)!!).let { o -> p(c).getLong("sizes_at", 0) to o.keys().asSequence().associateWith { o.getLong(it) } } }.getOrNull()
    fun sizes(c: Context, now: Long, apps: List<App>) = p(c).edit().putLong("sizes_at", now).putString("sizes", JSONObject().apply { apps.forEach { put(it.pkg, it.size) } }.toString()).apply()
}

/** Once a day: empties what's been in the bin 30 days, and, if asked for, says when it's a month since the last check. */
class DailyJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        thread {
            runCatching {
                val now = System.currentTimeMillis()
                if (Scan.filesAllowed()) Store.freed(this, Store.bin.expire(now))
                val last = Store.checked(this)
                if (Store.remind(this) && last > 0 && now - last >= 30 * DAY) {
                    // One nudge, then not again for another month.
                    Store.checked(this, now)
                    val m = getSystemService(NotificationManager::class.java)
                    m.createNotificationChannel(NotificationChannel("monthly", "Monthly check", NotificationManager.IMPORTANCE_LOW))
                    val s = Scan.space(this)
                    m.notify(1, Notification.Builder(this, "monthly").setSmallIcon(R.drawable.ic_note).setColor(getColor(R.color.crimson)).setContentTitle("Time for a clean-up?")
                        .setContentText("It's been a month." + (s?.let { " You have ${Judge.size(it.free)} free." } ?: "")).setAutoCancel(true)
                        .setContentIntent(PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)).build())
                }
            }
            jobFinished(params, false)
        }
        return true
    }

    override fun onStopJob(params: JobParameters) = true

    companion object {
        fun schedule(c: Context) {
            val s = c.getSystemService(JobScheduler::class.java)
            if (s.getPendingJob(1) == null) s.schedule(JobInfo.Builder(1, ComponentName(c, DailyJob::class.java)).setPeriodic(DAY).setPersisted(true).build())
        }
    }
}
