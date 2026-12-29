package com.eldablos.crimsonkitchen

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import org.json.JSONArray
import org.json.JSONObject

/** Reminders and the cooking timer. They're set with Android itself, so they come even when the app is shut. */
object Bells {
    private const val MOST = 40
    private const val TIMER = 1
    private fun prefs(c: Context) = c.getSharedPreferences("bells", Context.MODE_PRIVATE)
    private fun alarms(c: Context) = c.getSystemService(AlarmManager::class.java)
    private fun notes(c: Context) = c.getSystemService(NotificationManager::class.java)

    private fun channels(c: Context) {
        val n = notes(c)
        n.createNotificationChannel(NotificationChannel("remind", "Reminders", NotificationManager.IMPORTANCE_DEFAULT).apply { description = "What to buy, when to start cooking, what to use up" })
        n.createNotificationChannel(NotificationChannel("running", "Timer running", NotificationManager.IMPORTANCE_LOW))
        n.createNotificationChannel(NotificationChannel("done", "Timer finished", NotificationManager.IMPORTANCE_HIGH).apply {
            setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 500, 300, 500)
        })
    }

    private fun bell(c: Context, code: Int, fill: Intent.() -> Unit = {}): PendingIntent =
        PendingIntent.getBroadcast(c, code, Intent(c, Bell::class.java).apply(fill), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    private fun open(c: Context, code: Int, tab: String): PendingIntent =
        PendingIntent.getActivity(c, code, Intent(c, MainActivity::class.java).putExtra("tab", tab).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    /** The coming week's reminders, replacing the ones set before. */
    @Synchronized
    fun set(c: Context, json: String, force: Boolean = false) {
        val p = prefs(c)
        if (!force && json == p.getString("list", null)) return
        val list = runCatching { JSONArray(json) }.getOrNull() ?: return
        val now = System.currentTimeMillis()
        val coming = (0 until list.length()).map { list.getJSONObject(it) }.filter { it.getLong("at") > now }.take(MOST)
        for (i in 0 until MOST) {
            val o = coming.getOrNull(i)
            if (o == null) alarms(c).cancel(bell(c, 100 + i))
            else alarms(c).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, o.getLong("at"), bell(c, 100 + i) {
                putExtra("title", o.getString("title")).putExtra("text", o.getString("text")).putExtra("tab", o.getString("tab")).putExtra("note", 100 + (o.getString("id").hashCode() and 0xffff))
            })
        }
        p.edit().putString("list", json).apply()
    }

    fun again(c: Context) {
        set(c, prefs(c).getString("list", null) ?: return, force = true)
        val t = prefs(c).getString("timer", null)?.let { JSONObject(it) } ?: return
        if (t.getLong("at") > System.currentTimeMillis()) timer(c, t.getString("step"), t.getString("dish"), t.getLong("at")) else timerOff(c)
    }

    fun timer(c: Context, step: String, dish: String, at: Long) {
        channels(c)
        alarms(c).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, bell(c, TIMER) { putExtra("step", step).putExtra("dish", dish) })
        prefs(c).edit().putString("timer", JSONObject().put("step", step).put("dish", dish).put("at", at).toString()).apply()
        val n = Notification.Builder(c, "running").setSmallIcon(R.drawable.ic_note).setColor(c.getColor(R.color.crimson)).setContentTitle(step).setContentText(dish)
            .setWhen(at).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true).setOngoing(true).setOnlyAlertOnce(true)
            .setTimeoutAfter((at - System.currentTimeMillis()).coerceAtLeast(1)).setContentIntent(open(c, TIMER, "")).build()
        notes(c).cancel(TIMER + 1)
        notes(c).notify(TIMER, n)
    }

    fun timerOff(c: Context) {
        alarms(c).cancel(bell(c, TIMER))
        prefs(c).edit().remove("timer").apply()
        notes(c).cancel(TIMER)
        notes(c).cancel(TIMER + 1)
    }

    fun ring(c: Context, i: Intent) {
        channels(c)
        val step = i.getStringExtra("step")
        if (step != null) {
            prefs(c).edit().remove("timer").apply()
            notes(c).cancel(TIMER)
            val n = Notification.Builder(c, "done").setSmallIcon(R.drawable.ic_note).setColor(c.getColor(R.color.crimson)).setContentTitle("Time's up: $step").setContentText(i.getStringExtra("dish"))
                .setCategory(Notification.CATEGORY_ALARM).setAutoCancel(true).setTimeoutAfter(90_000).setContentIntent(open(c, TIMER, "")).build()
            // Keeps ringing until you look, for a minute and a half at most
            n.flags = n.flags or Notification.FLAG_INSISTENT
            notes(c).notify(TIMER + 1, n)
            return
        }
        val note = i.getIntExtra("note", 100)
        val text = i.getStringExtra("text")
        notes(c).notify(note, Notification.Builder(c, "remind").setSmallIcon(R.drawable.ic_note).setColor(c.getColor(R.color.crimson)).setContentTitle(i.getStringExtra("title")).setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text)).setAutoCancel(true).setTimeoutAfter(10 * 3_600_000L).setContentIntent(open(c, note, i.getStringExtra("tab").orEmpty())).build())
    }
}

class Bell : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = Bells.ring(context, intent)
}

/** Android forgets alarms when the phone restarts or the clock is changed. */
class Restart : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val wait = goAsync()
        Thread { try { Bells.again(context) } finally { wait.finish() } }.start()
    }
}
