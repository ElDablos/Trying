package com.eldablos.crimson.core

import android.app.ActivityManager
import android.app.usage.StorageStatsManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import android.os.BatteryManager
import android.os.Build
import android.os.Environment
import android.os.PowerManager
import android.os.Process
import android.os.StatFs
import android.os.SystemClock
import com.eldablos.crimson.Arcade
import com.eldablos.crimson.OpenAppActivity
import java.util.Locale
import java.util.concurrent.TimeUnit

/**
 * A look over the phone: battery, storage, memory, which apps are used and which aren't, and how Crimson
 * itself is doing. Read-only, and never messages, photos, files, accounts or numbers. Nothing leaves the
 * phone unless you share the report.
 */
object Checkup {
    class App(val pkg: String, val label: String, val bytes: Long, val lastUsed: Long, val week: Long, val installed: Long, val system: Boolean)

    class Report(
        val battery: Int, val charging: Boolean, val temperature: Float, val health: String,
        val storageFree: Long, val storageTotal: Long, val memoryFree: Long, val memoryTotal: Long, val uptime: Long,
        val apps: List<App>, val usage: Boolean, val batteryFree: Boolean, val errors: List<SysLog.Entry>, val version: String,
    )

    /** Reads it all. Blocking: call off the main thread. */
    fun read(context: Context): Report {
        val b = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val scale = b?.getIntExtra(BatteryManager.EXTRA_SCALE, 100)?.takeIf { it > 0 } ?: 100
        val disk = StatFs(Environment.getDataDirectory().path)
        val mem = ActivityManager.MemoryInfo().also { context.getSystemService(ActivityManager::class.java)?.getMemoryInfo(it) }
        val usage = Arcade.hasUsageAccess(context)
        val now = System.currentTimeMillis()
        val um = context.getSystemService(UsageStatsManager::class.java)
        val year = if (usage) um?.queryAndAggregateUsageStats(now - TimeUnit.DAYS.toMillis(365), now).orEmpty() else emptyMap()
        val week = if (usage) um?.queryAndAggregateUsageStats(now - TimeUnit.DAYS.toMillis(7), now).orEmpty() else emptyMap()
        val sizes = context.getSystemService(StorageStatsManager::class.java)
        val pm = context.packageManager
        val apps = OpenAppActivity.launcherApps(context).distinctBy { it.activityInfo.packageName }.filter { it.activityInfo.packageName != context.packageName }.map { r ->
            val pkg = r.activityInfo.packageName
            val info = r.activityInfo.applicationInfo
            val bytes = if (usage) runCatching { sizes!!.queryStatsForPackage(info.storageUuid, pkg, Process.myUserHandle()).let { it.appBytes + it.dataBytes } }.getOrDefault(0L) else 0L
            App(pkg, OpenAppActivity.appLabel(pm, r), bytes, year[pkg]?.lastTimeUsed ?: 0L, week[pkg]?.totalTimeInForeground ?: 0L,
                runCatching { pm.getPackageInfo(pkg, 0).firstInstallTime }.getOrDefault(0L), info.flags and ApplicationInfo.FLAG_SYSTEM != 0)
        }
        return Report(
            battery = (b?.getIntExtra(BatteryManager.EXTRA_LEVEL, 0) ?: 0) * 100 / scale,
            charging = (b?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0,
            temperature = (b?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0) / 10f,
            health = when (b?.getIntExtra(BatteryManager.EXTRA_HEALTH, 0)) {
                BatteryManager.BATTERY_HEALTH_GOOD -> "good"; BatteryManager.BATTERY_HEALTH_OVERHEAT -> "too hot"; BatteryManager.BATTERY_HEALTH_COLD -> "cold"
                BatteryManager.BATTERY_HEALTH_DEAD, BatteryManager.BATTERY_HEALTH_UNSPECIFIED_FAILURE -> "failing"; else -> "not reported"
            },
            storageFree = disk.availableBytes, storageTotal = disk.totalBytes, memoryFree = mem.availMem, memoryTotal = mem.totalMem, uptime = SystemClock.elapsedRealtime(),
            apps = apps, usage = usage, batteryFree = context.getSystemService(PowerManager::class.java)?.isIgnoringBatteryOptimizations(context.packageName) == true,
            errors = SysLog.all(context).filter { it.level != 'I' }, version = runCatching { pm.getPackageInfo(context.packageName, 0).versionName }.getOrNull() ?: "?",
        )
    }

    /** Your own apps not opened for [days] days (and there at least that long), biggest first. Pure. */
    fun unused(apps: List<App>, now: Long, days: Int = 60): List<App> {
        val since = now - TimeUnit.DAYS.toMillis(days.toLong())
        return apps.filter { !it.system && it.lastUsed < since && it.installed in 1 until since }.sortedByDescending { it.bytes }
    }

    /** What's worth doing something about, plainest first. Pure. */
    fun advice(r: Report, now: Long): List<String> {
        val out = ArrayList<String>()
        if (r.storageTotal > 0 && r.storageFree < r.storageTotal / 10) out += "Storage is nearly full: only ${size(r.storageFree)} left. That slows a phone down."
        if (r.temperature >= 42f) out += "The battery is hot (${"%.0f".format(Locale.UK, r.temperature)}°). Let it cool before charging."
        if (r.health == "failing") out += "Android says the battery is failing. Worth a trip to a repair shop."
        if (r.uptime > TimeUnit.DAYS.toMillis(10)) out += "It's been on for ${TimeUnit.MILLISECONDS.toDays(r.uptime)} days. A restart often clears up slowness."
        val old = unused(r.apps, now)
        if (r.usage && old.size >= 3) out += "${old.size} apps haven't been opened in two months" + old.sumOf { it.bytes }.let { if (it > 100_000_000) ", using ${size(it)}." else "." }
        if (!r.batteryFree) out += "Android may put Crimson to sleep, which can delay alarms and widget updates. Allow it to run freely."
        val crashes = r.errors.count { it.source == "Crash" && it.at > now - TimeUnit.DAYS.toMillis(7) }
        if (crashes > 0) out += "Crimson crashed $crashes time${if (crashes == 1) "" else "s"} this week. Share this report so it can be fixed."
        return out
    }

    fun size(b: Long): String = if (b >= 1_000_000_000) "%.1f GB".format(Locale.UK, b / 1e9) else "${b / 1_000_000} MB"

    /** The whole report in words, exactly what gets shared. Pure but for the phone's name. */
    fun text(r: Report, now: Long): String = buildString {
        append("CRIMSON PHONE CHECK-UP\n${Build.MANUFACTURER} ${Build.MODEL}, Android ${Build.VERSION.RELEASE}, Crimson ${r.version}\n\n")
        append("Battery ${r.battery}%${if (r.charging) " (charging)" else ""}, ${"%.0f".format(Locale.UK, r.temperature)}°, health ${r.health}\n")
        append("Storage ${size(r.storageFree)} free of ${size(r.storageTotal)}\nMemory ${size(r.memoryFree)} free of ${size(r.memoryTotal)}\nOn for ${TimeUnit.MILLISECONDS.toHours(r.uptime)} hours\n")
        append("Crimson free to run in the background: ${if (r.batteryFree) "yes" else "no"}\n")
        advice(r, now).takeIf { it.isNotEmpty() }?.let { a -> append("\nWORTH DOING\n"); a.forEach { append("- $it\n") } }
        if (r.usage) {
            append("\nMOST USED THIS WEEK\n")
            r.apps.filter { it.week > 60_000 }.sortedByDescending { it.week }.take(12).forEach { append("- ${it.label}: ${time(it.week)}\n") }
            append("\nNOT OPENED IN TWO MONTHS\n")
            unused(r.apps, now).forEach { append("- ${it.label}${if (it.bytes > 0) " (${size(it.bytes)})" else ""}\n") }
        }
        append("\nALL ${r.apps.size} APPS\n${r.apps.map { it.label }.sortedBy { it.lowercase() }.joinToString(", ")}\n")
        append("\nCRIMSON'S RECENT PROBLEMS\n")
        if (r.errors.isEmpty()) append("None\n") else r.errors.take(25).forEach { append("- ${it.source}: ${it.text}\n") }
    }

    fun time(ms: Long): String = (ms / 60_000).let { if (it >= 60) "${it / 60}h ${it % 60}m" else "${it}m" }
}
