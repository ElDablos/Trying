package com.eldablos.crimson

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.util.Log
import com.eldablos.crimson.weather.Where

/** Refreshes weather and steps every 15 minutes, the shortest interval Android allows. */
class RefreshJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        Thread {
            try {
                refresh(applicationContext, background = true)
            } finally {
                jobFinished(params, false)
            }
        }.start()
        return true
    }

    override fun onStopJob(params: JobParameters) = true

    companion object {
        private const val TAG = "CrimsonRefresh"
        private const val JOB_ID = 1
        private const val INTERVAL_MS = 15L * 60 * 1000
        private const val WEATHER_MS = 30L * 60 * 1000 - 60_000

        fun schedule(context: Context) {
            val scheduler = context.getSystemService(JobScheduler::class.java) ?: return
            if (scheduler.getPendingJob(JOB_ID) != null) return
            val job = JobInfo.Builder(JOB_ID, ComponentName(context, RefreshJob::class.java))
                .setPeriodic(INTERVAL_MS)
                .setPersisted(true)
                .build()
            scheduler.schedule(job)
        }

        fun cancel(context: Context) {
            context.getSystemService(JobScheduler::class.java)?.cancel(JOB_ID)
        }

        /**
         * Blocking: fetches weather and steps, then redraws the widget. Call off the main thread. In the
         * [background] the weather is only fetched every half hour and when there's a connection, so the
         * radio isn't woken for nothing; steps still update every time.
         */
        fun refresh(context: Context, background: Boolean = false) {
            val prefs = context.getSharedPreferences("refresh", Context.MODE_PRIVATE)
            val now = System.currentTimeMillis()
            val online = context.getSystemService(android.net.ConnectivityManager::class.java)?.activeNetwork != null
            val due = !background || (online && now - prefs.getLong("weather_at", 0) >= WEATHER_MS)
            // Following you, and allowed to with the app closed: the place first, then its weather.
            if (due && Where.following(context) && Where.always(context) && now - Where.checkedAt(context) > 10 * 60_000L) runCatching { Where.follow(context) }
            if (due) DashboardStore.place(context)?.let { place ->
                try {
                    // One fetch for both: now, and the next hours. If the full forecast won't come, just the basics.
                    val f = Forecast.fetch(context)
                    val day = f?.today
                    val w = if (f != null && day != null) WeatherNow(f.temp, f.code, f.isDay, day.high, day.low) else Weather.fetch(place.lat, place.lon)
                    // Unless the place was changed meanwhile: that brings its own refresh.
                    if (DashboardStore.place(context) == place) DashboardStore.setWeather(context, w)
                    prefs.edit().putLong("weather_at", now).apply()
                } catch (e: Exception) {
                    Log.w(TAG, "Weather fetch failed", e)
                }
            }
            // Each on its own, so one failing never stops the others (or the app).
            fun step(name: String, run: () -> Unit) = try {
                run()
            } catch (e: Exception) {
                Log.w(TAG, "$name failed", e)
                com.eldablos.crimson.core.SysLog.error("Refresh", "$name: ${e.javaClass.simpleName} ${e.message.orEmpty().take(100)}")
            }
            step("Steps") { if (Steps.hasPermission(context)) Steps.readToday(context)?.let { DashboardStore.setSteps(context, it) } }
            step("Earbuds") { if (Noise.allowed(context)) Noise.read(context) }
            step("Clock widget") { CrimsonWidgetProvider.refreshAll(context) }
            // Newly installed apps: asks which folder they go in, if that wasn't noticed at the time.
            step("New apps") { NewApps.check(context) }
            // Picks up newly installed games and fresh playtime.
            step("Arcade") { ArcadeWidgetProvider.refresh(context) }
            // Weekly uni kept a term ahead in the calendar.
            if (background) {
                step("Shifts calendar") { com.eldablos.crimson.core.Shifts.sync(context) }
                step("Uni calendar") { com.eldablos.crimson.core.Uni.sync(context) }
            }
            // A weekly backup of your shifts, pay settings and what the assistant knows, by itself.
            step("Backup") { com.eldablos.crimson.core.Backup.weekly(context) }
            // The Money widget: payday countdown, hours done, today's outline.
            step("Money widget") { com.eldablos.crimson.money.MoneyWidget.refresh(context) }
            step("Ask widget") { com.eldablos.crimson.assistant.AskWidget.refresh(context) }
            // Alarms: shifts coming into the next week get theirs; everything stays set.
            step("Alarms") { com.eldablos.crimson.alarm.Alarms.syncWork(context) }
            // Nory screenshots: still watching for them, and anything the watch missed; payday's savings.
            step("Nory screenshots") { com.eldablos.crimson.assistant.NoryShots.check(context); com.eldablos.crimson.assistant.NoryShots.watch(context) }
            step("Savings") { com.eldablos.crimson.assistant.PayDay.check(context) }
            // Reminders stay armed (a no-op when they already are).
            if (background) step("Reminders") { com.eldablos.crimson.assistant.Reminders.arm(context) }
        }
    }
}
