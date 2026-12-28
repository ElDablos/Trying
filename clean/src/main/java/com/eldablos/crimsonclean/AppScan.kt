package com.eldablos.crimsonclean

import android.Manifest.permission as P
import android.app.usage.NetworkStats
import android.app.usage.NetworkStatsManager
import android.app.usage.StorageStatsManager
import android.app.usage.UsageStats
import android.app.usage.UsageStatsManager
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.os.Build
import android.os.Process
import android.os.storage.StorageManager
import android.provider.Settings

/** Finds out everything the phone will say about each app. Blocking. */
object AppScan {
    class Result(val apps: List<App>, /** How far back the phone's record of use goes. */ val known: Long)

    fun run(context: Context, now: Long, step: (String) -> Unit): Result {
        val pm = context.packageManager
        val usm = context.getSystemService(UsageStatsManager::class.java)
        fun stats(kind: Int, days: Long): List<UsageStats> = runCatching { usm.queryUsageStats(kind, now - days * DAY, now) }.getOrNull().orEmpty()
        step("Reading how you use your apps")
        val months = stats(UsageStatsManager.INTERVAL_MONTHLY, 185)
        val weeks = stats(UsageStatsManager.INTERVAL_WEEKLY, 28)
        val all = stats(UsageStatsManager.INTERVAL_YEARLY, 730) + months + weeks + stats(UsageStatsManager.INTERVAL_DAILY, 7)
        val floor = now - 730 * DAY
        val known = all.map { it.firstTimeStamp }.filter { it > floor }.minOrNull() ?: now
        // Only times it was really on screen: apps that merely ran don't count as opened.
        val last = HashMap<String, Long>(); val ran = HashMap<String, Long>()
        for (s in all) {
            if (s.totalTimeInForeground > 0 || s.totalTimeVisible > 0) maxOf(s.lastTimeUsed, s.lastTimeVisible).let { if (it in floor..now) last.merge(s.packageName, it, ::maxOf) }
            if (s.lastTimeForegroundServiceUsed in floor..now) ran.merge(s.packageName, s.lastTimeForegroundServiceUsed, ::maxOf)
        }
        val recent = weeks.filter { it.lastTimeStamp > now - 28 * DAY }.groupBy { it.packageName }.mapValues { (_, l) -> l.sumOf { it.totalTimeInForeground } }
        val monthly = months.groupBy { it.packageName }.mapValues { (_, l) -> LongArray(6).also { a -> l.forEach { s -> val i = 5 - ((now - s.lastTimeStamp) / (30 * DAY)).toInt(); if (i in 0..5) a[i] += s.totalTimeInForeground } }.toList() }

        step("Checking data use")
        val net = data(context, now)
        val roles = roles(context)
        val widgets = runCatching { AppWidgetManager.getInstance(context).installedProviders.map { it.provider.packageName }.toSet() }.getOrNull().orEmpty()
        val icons = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), PackageManager.MATCH_DISABLED_COMPONENTS).map { it.activityInfo.packageName }.toSet()
        val storage = context.getSystemService(StorageStatsManager::class.java)
        val list = pm.getInstalledPackages(PackageManager.GET_PERMISSIONS)
        val apps = list.mapIndexedNotNull { i, p ->
            if (i % 20 == 0) step("Looking at app $i of ${list.size}")
            val info = p.applicationInfo ?: return@mapIndexedNotNull null
            if (p.packageName == context.packageName) return@mapIndexedNotNull null
            val system = info.flags and ApplicationInfo.FLAG_SYSTEM != 0
            val icon = p.packageName in icons
            // The hundreds of parts Android is made of aren't anyone's to clean up.
            if (system && !icon) return@mapIndexedNotNull null
            val size = runCatching { storage.queryStatsForPackage(StorageManager.UUID_DEFAULT, p.packageName, Process.myUserHandle()) }.getOrNull()
            val from = runCatching { pm.getInstallSourceInfo(p.packageName).installingPackageName }.getOrNull()
            App(
                p.packageName, info.loadLabel(pm).toString(), system, icon, p.firstInstallTime, p.lastUpdateTime,
                last[p.packageName] ?: 0, recent[p.packageName] ?: 0, monthly[p.packageName] ?: List(6) { 0L }, ran[p.packageName] ?: 0,
                size?.appBytes ?: 0, size?.dataBytes ?: 0, size?.cacheBytes ?: 0, net[info.uid] ?: 0,
                when { system -> "Your phone"; from == "com.android.vending" -> "Play Store"; from == "com.sec.android.app.samsungapps" -> "Galaxy Store"; from == null || "packageinstaller" in from || from.startsWith("com.sec.android.app.myfiles") || from == "com.android.shell" -> null; else -> runCatching { pm.getApplicationLabel(pm.getApplicationInfo(from, 0)).toString() }.getOrNull() },
                access(p), roles[p.packageName] ?: (if (system && core(p.packageName)) "Part of your phone" else null),
                info.category == ApplicationInfo.CATEGORY_GAME, p.packageName in widgets,
                Build.VERSION.SDK_INT >= 35 && !system && runCatching { pm.isAppArchivable(p.packageName) }.getOrDefault(false), info.enabled,
            )
        }
        return Result(apps, known)
    }

    /** Built-in apps that are never worth switching off. */
    private fun core(pkg: String) = Regex("settings|dialer|contacts|messaging|camera|gallery|clock|vending|samsungapps|myfiles|systemui|launcher|incallui|calendar|calculator|gms|webview|quicksearch").containsMatchIn(pkg)

    private fun access(p: PackageInfo): Set<Access> {
        val flags = p.requestedPermissionsFlags ?: return emptySet()
        val on = p.requestedPermissions.orEmpty().filterIndexed { i, _ -> flags[i] and PackageInfo.REQUESTED_PERMISSION_GRANTED != 0 }.toSet()
        return listOf(
            Access.LOCATION to setOf(P.ACCESS_FINE_LOCATION, P.ACCESS_COARSE_LOCATION), Access.ALWAYS to setOf(P.ACCESS_BACKGROUND_LOCATION), Access.CAMERA to setOf(P.CAMERA), Access.MIC to setOf(P.RECORD_AUDIO),
            Access.CONTACTS to setOf(P.READ_CONTACTS), Access.SMS to setOf(P.READ_SMS, P.RECEIVE_SMS), Access.CALLS to setOf(P.READ_CALL_LOG, P.CALL_PHONE), Access.PHOTOS to setOf(P.READ_MEDIA_IMAGES, P.READ_MEDIA_VIDEO),
            Access.CALENDAR to setOf(P.READ_CALENDAR), Access.BODY to setOf(P.BODY_SENSORS),
        ).filter { (_, p) -> p.any { it in on } }.map { it.first }.toSet()
    }

    /** Bytes by app in the last 30 days, over Wi-Fi and mobile. */
    private fun data(context: Context, now: Long): Map<Int, Long> {
        val out = HashMap<Int, Long>()
        val m = context.getSystemService(NetworkStatsManager::class.java) ?: return out
        for (type in listOf(ConnectivityManager.TYPE_WIFI, ConnectivityManager.TYPE_MOBILE)) runCatching {
            @Suppress("DEPRECATION") val s = m.querySummary(type, null, now - 30 * DAY, now)
            val b = NetworkStats.Bucket()
            while (s.hasNextBucket()) { s.getNextBucket(b); out.merge(b.uid, b.rxBytes + b.txBytes, Long::plus) }
            s.close()
        }
        return out
    }

    /** Apps doing a job for the phone right now, whether or not they're ever opened. */
    private fun roles(context: Context): Map<String, String> {
        val out = HashMap<String, String>()
        val pm = context.packageManager
        val cr = context.contentResolver
        fun setting(name: String) = runCatching { Settings.Secure.getString(cr, name) }.getOrNull().orEmpty()
        fun each(list: String, why: String) = list.split(':').map { it.substringBefore('/') }.filter { '.' in it }.forEach { out.putIfAbsent(it, why) }
        each(setting(Settings.Secure.DEFAULT_INPUT_METHOD), "Your keyboard")
        runCatching { pm.resolveActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName?.let { out.putIfAbsent(it, "Your home screen") } }
        runCatching { context.getSystemService(android.telecom.TelecomManager::class.java).defaultDialerPackage?.let { out.putIfAbsent(it, "Your phone app") } }
        runCatching { android.provider.Telephony.Sms.getDefaultSmsPackage(context)?.let { out.putIfAbsent(it, "Your messages app") } }
        runCatching { android.app.WallpaperManager.getInstance(context).wallpaperInfo?.packageName?.let { out.putIfAbsent(it, "Your live wallpaper") } }
        runCatching { context.getSystemService(android.app.admin.DevicePolicyManager::class.java).activeAdmins?.forEach { out.putIfAbsent(it.packageName, "Set as a device admin app") } }
        each(setting(Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES), "Switched on in Accessibility")
        each(setting("enabled_notification_listeners"), "Reads your notifications for another feature")
        each(setting("autofill_service"), "Fills in your passwords")
        return out
    }
}
