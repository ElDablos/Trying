package com.eldablos.crimson

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import com.eldablos.crimson.OpenAppActivity.Companion.component
import com.eldablos.crimson.core.SysLog

/**
 * Asks where a newly installed app should go: a notification with the two likeliest home-screen folders (App
 * Strips) as buttons, and a sheet with all of them. Games aren't asked about, as the Arcade picks them up by
 * itself. Android tells [MusicListener] (always running) the moment something's installed; the quarter-hourly
 * refresh catches anything missed.
 */
object NewApps {
    /** A home-screen folder: its widget, name and the packages in it. */
    class Folder(val id: Int, val name: String, val packages: List<String>)

    private const val CHANNEL = "new_apps"
    private const val TAG_PREFIX = "new_app:"
    private const val NOTE_ID = 71
    private const val RECENT_MS = 2L * 24 * 60 * 60 * 1000

    private fun prefs(c: Context) = c.getSharedPreferences("new_apps", Context.MODE_PRIVATE)

    fun on(c: Context) = prefs(c).getBoolean("on", true)
    fun setOn(c: Context, on: Boolean) = prefs(c).edit().putBoolean("on", on).apply()

    /** The folders on the home screen, in the order they were added. */
    fun folders(c: Context): List<Folder> {
        val ids = AppWidgetManager.getInstance(c)?.getAppWidgetIds(ComponentName(c, StripWidgetProvider::class.java)) ?: return emptyList()
        return ids.sorted().mapIndexed { i, id ->
            Folder(id, StripStore.name(c, id).ifEmpty { "FOLDER ${i + 1}" }, StripStore.spots(c, id).mapNotNull { it?.packageName })
        }
    }

    // --- Which folder suits an app ---

    private val AI = Regex("chatgpt|openai|claude|anthropic|gemini|copilot|perplexity|grok|mistral|deepseek|\\bai\\b|\\bgpt")
    private val WORK = Regex("slack|\\bteams\\b|outlook|nory|\\bzoom\\b|\\boffice\\b|microsoft 365|\\bexcel\\b|powerpoint|trello|asana|notion|\\brota\\b|deputy|linkedin|pleo|workday")

    /** [folders], the likeliest home for the app first. Pure, for tests. */
    fun rank(pkg: String, label: String, folders: List<Folder>): List<Folder> {
        val text = "$label $pkg".lowercase()
        // "com.spotify.music" and "com.spotify.lite" share a maker; "com.android…" says nothing.
        val maker = pkg.split('.').take(2).joinToString(".").takeIf { it.count { ch -> ch == '.' } == 1 && it != "com.android" }
        fun score(f: Folder): Double {
            val name = f.name.uppercase()
            var s = 0.0
            if (name == "AI" && AI.containsMatchIn(text)) s += 12
            if ("WORK" in name && WORK.containsMatchIn(text)) s += 11
            if ("SAMSUNG" in name && (pkg.startsWith("com.samsung.") || pkg.startsWith("com.sec."))) s += 10
            if ("GOOGLE" in name && (pkg.startsWith("com.google.") || pkg == "com.android.chrome" || pkg == "com.android.vending")) s += 10
            if (maker != null) s += minOf(3, f.packages.count { it.startsWith("$maker.") })
            // Nothing else to go on: the general folders.
            if (name == "APPS") s += .5 else if (name == "MAIN") s += .25
            return s
        }
        return folders.sortedByDescending { score(it) }
    }

    // --- Noticing ---

    /** Follows installs and removals for as long as [c] (the notification listener) lives; unregister what it returns. */
    fun watch(c: Context): BroadcastReceiver {
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                // An update is a removal and an install; it isn't a new app, but its icon may have changed.
                Arcade.changed()
                if (intent.getBooleanExtra(Intent.EXTRA_REPLACING, false)) return
                val app = context.applicationContext
                val pkg = intent.data?.schemeSpecificPart
                Thread {
                    try {
                        if (intent.action == Intent.ACTION_PACKAGE_FULLY_REMOVED) {
                            if (pkg != null) forget(app, pkg)
                        } else check(app)
                        // A removed app leaves its folder; one that's back takes its old spot again.
                        AppWidgetManager.getInstance(app)?.let { StripWidgetProvider.refresh(app, it) }
                        ArcadeWidgetProvider.refresh(app)
                    } catch (e: Exception) {
                        SysLog.error("New apps", "${e.javaClass.simpleName}: ${e.message.orEmpty().take(100)}")
                    }
                }.start()
            }
        }
        c.registerReceiver(receiver, IntentFilter().apply {
            addAction(Intent.ACTION_PACKAGE_ADDED)
            addAction(Intent.ACTION_PACKAGE_FULLY_REMOVED)
            addDataScheme("package")
        }, Context.RECEIVER_NOT_EXPORTED)
        return receiver
    }

    @Synchronized
    private fun forget(c: Context, pkg: String) {
        val known = prefs(c).getStringSet("known", null) ?: return
        prefs(c).edit().putStringSet("known", known - pkg).apply()
        c.getSystemService(NotificationManager::class.java)?.cancel(TAG_PREFIX + pkg, NOTE_ID)
    }

    /** Looks for apps installed since last time and asks about them. The first look only takes note of what's there. */
    @Synchronized
    fun check(c: Context) {
        val apps = OpenAppActivity.launcherApps(c).distinctBy { it.activityInfo.packageName }
        val now = apps.map { it.activityInfo.packageName }.toSet()
        val known = prefs(c).getStringSet("known", null)
        prefs(c).edit().putStringSet("known", known.orEmpty() + now).apply()
        if (known == null || !on(c)) return
        val folders = folders(c)
        if (folders.isEmpty()) return
        val filed = folders.flatMap { it.packages }.toSet()
        val fresh = apps.filter { info ->
            val pkg = info.activityInfo.packageName
            pkg !in known && pkg !in filed && !pkg.startsWith("com.eldablos.") && !isGame(info.activityInfo.applicationInfo) &&
                System.currentTimeMillis() - installed(c, pkg) < RECENT_MS
        }
        // A batch (a new phone restoring itself) gets one notification, not twenty.
        if (fresh.size > 3) askBatch(c, fresh.map { it.component() })
        else fresh.forEach { ask(c, it.component(), OpenAppActivity.appLabel(c.packageManager, it), folders) }
    }

    private fun installed(c: Context, pkg: String): Long = try {
        c.packageManager.getPackageInfo(pkg, 0).firstInstallTime
    } catch (e: Exception) {
        0L
    }

    @Suppress("DEPRECATION")
    fun isGame(app: ApplicationInfo) = app.category == ApplicationInfo.CATEGORY_GAME || app.flags and ApplicationInfo.FLAG_IS_GAME != 0

    /** Packages installed in the last fortnight. */
    fun recent(c: Context): Set<String> = OpenAppActivity.launcherApps(c).map { it.activityInfo.packageName }
        .filter { System.currentTimeMillis() - installed(c, it) < 7 * RECENT_MS }.toSet()

    /** Apps in no folder (games aside), newest first. */
    fun unfiled(c: Context): List<ComponentName> {
        val filed = folders(c).flatMap { it.packages }.toSet()
        return OpenAppActivity.launcherApps(c).distinctBy { it.activityInfo.packageName }
            .filter { it.activityInfo.packageName !in filed && !isGame(it.activityInfo.applicationInfo) }
            .sortedByDescending { installed(c, it.activityInfo.packageName) }
            .map { it.component() }
    }

    // --- Asking ---

    private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

    private fun builder(c: Context): Notification.Builder {
        c.getSystemService(NotificationManager::class.java)?.createNotificationChannel(
            NotificationChannel(CHANNEL, "New apps", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "Asks which home-screen folder a new app should go in"
                setSound(null, null)
            })
        return Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_folder).setAutoCancel(true)
    }

    private fun action(c: Context, what: String, app: ComponentName, folder: Int): PendingIntent =
        PendingIntent.getBroadcast(c, 0, Intent(c, NewAppReceiver::class.java).setAction(what)
            // The data keeps each app-and-folder pair its own intent.
            .setData(android.net.Uri.parse("crimson://folder/$folder/${app.packageName}"))
            .putExtra("app", app.flattenToString()).putExtra("folder", folder), FLAGS)

    private fun sheet(c: Context, apps: List<ComponentName>): PendingIntent =
        PendingIntent.getActivity(c, apps.hashCode(), FolderActivity.intent(c, apps), FLAGS)

    private fun ask(c: Context, app: ComponentName, label: String, folders: List<Folder>) {
        val best = rank(app.packageName, label, folders)
        val note = builder(c)
            .setContentTitle("Add $label to a folder?")
            .setContentText("Tap to see all your folders")
            .setContentIntent(sheet(c, listOf(app)))
        IconPack.load(c).icon(c, app, 144)?.let { note.setLargeIcon(it) }
        best.take(2).forEach { f -> note.addAction(Notification.Action.Builder(null, f.name, action(c, NewAppReceiver.ADD, app, f.id)).build()) }
        if (best.size > 2) note.addAction(Notification.Action.Builder(null, "All folders", sheet(c, listOf(app))).build())
        c.getSystemService(NotificationManager::class.java)?.notify(TAG_PREFIX + app.packageName, NOTE_ID, note.build())
    }

    private fun askBatch(c: Context, apps: List<ComponentName>) {
        val note = builder(c).setContentTitle("${apps.size} new apps").setContentText("Tap to sort them into your folders").setContentIntent(sheet(c, apps))
        c.getSystemService(NotificationManager::class.java)?.notify(TAG_PREFIX, NOTE_ID, note.build())
    }

    /** Puts [app] in the folder from its notification, which then says so, with Undo, for a few seconds. */
    fun added(c: Context, app: ComponentName, folder: Int) {
        val name = folders(c).firstOrNull { it.id == folder }?.name
        val done = name != null && StripStore.add(c, folder, app)
        if (done) StripWidgetProvider.update(c, AppWidgetManager.getInstance(c), folder)
        val note = builder(c).setContentTitle(if (done) "Added to $name" else if (name == null) "That folder isn't there any more" else "$name is full").setTimeoutAfter(8_000)
        if (done) note.addAction(Notification.Action.Builder(null, "Undo", action(c, NewAppReceiver.UNDO, app, folder)).build())
        else note.setContentText("Tap to pick another").setContentIntent(sheet(c, listOf(app)))
        c.getSystemService(NotificationManager::class.java)?.notify(TAG_PREFIX + app.packageName, NOTE_ID, note.build())
    }

    fun undo(c: Context, app: ComponentName, folder: Int) {
        StripStore.take(c, folder, app)
        StripWidgetProvider.update(c, AppWidgetManager.getInstance(c), folder)
        dismiss(c, app)
    }

    fun dismiss(c: Context, app: ComponentName) {
        c.getSystemService(NotificationManager::class.java)?.cancel(TAG_PREFIX + app.packageName, NOTE_ID)
    }
}

/** The folder buttons on a new app's notification. */
class NewAppReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val app = intent.getStringExtra("app")?.let(ComponentName::unflattenFromString) ?: return
        val folder = intent.getIntExtra("folder", 0)
        try {
            when (intent.action) {
                ADD -> NewApps.added(context, app, folder)
                UNDO -> NewApps.undo(context, app, folder)
            }
        } catch (e: Exception) {
            SysLog.error("New apps", "${e.javaClass.simpleName}: ${e.message.orEmpty().take(100)}")
        }
    }

    companion object {
        const val ADD = "com.eldablos.crimson.newapp.ADD"
        const val UNDO = "com.eldablos.crimson.newapp.UNDO"
    }
}
