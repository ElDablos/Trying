package com.eldablos.blipkin

import android.app.AlarmManager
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
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.AtomicFile
import android.util.Base64
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.IOException

/**
 * Looks after the pet while the app is closed. When the player leaves, the game works out exactly what
 * will happen next and hands over the plan. One alarm at a time fires at the next planned moment.
 * Some phones delay or drop alarms, so a brief hourly job reads the same plan and catches anything missed.
 */
object Care {
    private const val CHANNEL = "care"
    private const val JOB = 7
    const val TEST = "com.eldablos.blipkin.TEST"

    private fun file(c: Context) = AtomicFile(File(c.filesDir, "outside.json"))

    fun plan(c: Context): JSONObject? = try {
        JSONObject(file(c).readFully().toString(Charsets.UTF_8))
    } catch (e: IOException) { null } catch (e: JSONException) { null }

    @Synchronized fun publish(c: Context, json: String) {
        val f = file(c)
        val out = f.startWrite()
        try { out.write(json.toByteArray()); f.finishWrite(out) } catch (e: IOException) { f.failWrite(out) }
        c.getSharedPreferences("shell", Context.MODE_PRIVATE).edit().putLong("told", System.currentTimeMillis()).apply()
        schedule(c)
        PetWidget.refresh(c)
    }

    private fun alarm(c: Context) = PendingIntent.getBroadcast(c, 1, Intent(c, CareReceiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    private fun nextUp(c: Context, plan: JSONObject): JSONObject? {
        val told = c.getSharedPreferences("shell", Context.MODE_PRIVATE).getLong("told", 0)
        val out = plan.optJSONArray("out") ?: return null
        return (0 until out.length()).map { out.getJSONObject(it) }.filter { it.getLong("at") > told }.minByOrNull { it.getLong("at") }
    }

    fun schedule(c: Context) {
        val alarms = c.getSystemService(AlarmManager::class.java)
        val jobs = c.getSystemService(JobScheduler::class.java)
        alarms.cancel(alarm(c))
        val plan = plan(c)
        if (plan == null || !plan.optBoolean("notify")) { jobs.cancel(JOB); return }
        if (jobs.getPendingJob(JOB) == null) jobs.schedule(JobInfo.Builder(JOB, ComponentName(c, CareJob::class.java)).setPeriodic(3_600_000L).setPersisted(true).build())
        val next = nextUp(c, plan)?.getLong("at") ?: return
        // Inexact is fine here, and needs no special permission.
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm(c))
    }

    fun allowed(c: Context): Boolean {
        val nm = c.getSystemService(NotificationManager::class.java)
        return nm.areNotificationsEnabled() && nm.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
    }

    /** What the phone check in Settings shows. */
    fun health(c: Context): String {
        val prefs = c.getSharedPreferences("shell", Context.MODE_PRIVATE)
        val next = plan(c)?.takeIf { it.optBoolean("notify") }?.let { nextUp(c, it) }
        return JSONObject().put("allowed", allowed(c)).put("shown", prefs.getLong("shown", 0)).put("next", next?.optLong("at") ?: 0).put("text", next?.optString("text") ?: "").toString()
    }

    /** Goes through a real alarm, so it proves the whole route and not only the drawing. */
    fun test(c: Context) {
        val i = PendingIntent.getBroadcast(c, 2, Intent(c, CareReceiver::class.java).setAction(TEST), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        c.getSystemService(AlarmManager::class.java).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 5_000, i)
    }

    fun showTest(c: Context) {
        val plan = plan(c) ?: JSONObject()
        val name = plan.optString("name").ifEmpty { c.getString(R.string.app_name) }
        show(c, plan, JSONObject().put("key", "trip").put("text", "Testing, testing. $name can reach you."))
    }

    /** Shows the newest thing that is due, then waits for the one after. */
    @Synchronized fun due(c: Context) {
        val now = System.currentTimeMillis()
        val prefs = c.getSharedPreferences("shell", Context.MODE_PRIVATE)
        val told = prefs.getLong("told", 0)
        val plan = plan(c)
        val out = plan?.optJSONArray("out")
        if (plan != null && out != null && plan.optBoolean("notify") && !MainActivity.visible) {
            (0 until out.length()).map { out.getJSONObject(it) }.lastOrNull { it.getLong("at") in (told + 1)..now }?.let { show(c, plan, it) }
        }
        prefs.edit().putLong("told", now).apply()
        schedule(c)
        PetWidget.refresh(c)
    }

    private fun show(c: Context, plan: JSONObject, item: JSONObject) {
        val nm = c.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, c.getString(R.string.channel), NotificationManager.IMPORTANCE_DEFAULT))
        val key = item.optString("key")
        val face = when { key == "sick" -> "sick"; key == "lights" -> "asleep"; key.startsWith("need") -> "sad"; key == "trip" || key == "garden" || key == "evolve" -> "good"; else -> "okay" }
        nm.notify(1, Notification.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_egg)
            .setColor(0xFFFF6B5E.toInt())
            .setContentTitle(plan.optString("name"))
            .setContentText(item.optString("text"))
            .setStyle(Notification.BigTextStyle().bigText(item.optString("text")))
            .setLargeIcon(picture(plan, face))
            .setContentIntent(open(c))
            .setAutoCancel(true)
            .build())
        if (allowed(c)) c.getSharedPreferences("shell", Context.MODE_PRIVATE).edit().putLong("shown", System.currentTimeMillis()).apply()
    }

    fun clear(c: Context) = c.getSystemService(NotificationManager::class.java).cancelAll()

    fun open(c: Context): PendingIntent = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)

    /** The game draws the pictures; here they are cropped square and enlarged without blurring. */
    fun picture(plan: JSONObject, face: String): Bitmap? {
        val code = plan.optJSONObject("art")?.optString(face).orEmpty()
        if (code.isEmpty()) return null
        val bytes = try { Base64.decode(code, Base64.DEFAULT) } catch (e: IllegalArgumentException) { return null }
        val b = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
        val side = minOf(b.width, b.height, 80)
        return Bitmap.createScaledBitmap(Bitmap.createBitmap(b, (b.width - side) / 2, b.height - side, side, side), side * 4, side * 4, false)
    }
}

class CareReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) = if (i.action == Care.TEST) Care.showTest(c) else Care.due(c)
}

/** The hourly safety net. */
class CareJob : JobService() {
    override fun onStartJob(p: JobParameters): Boolean { Care.due(this); return false }
    override fun onStopJob(p: JobParameters) = false
}

/** Alarms are lost when the phone restarts. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == Intent.ACTION_BOOT_COMPLETED || i.action == Intent.ACTION_MY_PACKAGE_REPLACED) Care.due(c)
    }
}
