package com.eldablos.hexwake

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.os.UserManager
import android.provider.Settings
import android.system.ErrnoException
import android.system.OsConstants
import java.io.File
import java.io.IOException
import java.net.ConnectException
import java.net.HttpURLConnection
import java.net.NoRouteToHostException
import java.net.SocketTimeoutException
import java.net.URL
import java.net.UnknownHostException
import javax.net.ssl.SSLException
import kotlin.concurrent.thread

/**
 * Downloads the newest build and hands it to Android to install over this one. Runs only when the player asks;
 * [look] just checks whether there is one.
 * Android itself refuses anything that isn't signed with the same key as this app.
 *
 * [tell] reports how it is going: ready (a newer one is out), checking, loading (with a percentage), installing, latest,
 * or failed with a reason the page explains: offline, server, secure, cut, broken, space, permission, forbidden, autoblock, blocked,
 * restricted, signature, unsupported, interrupted, cancelled or unknown. `detail` is what Android or the server said, for when the reason isn't enough.
 */
class Updater(private val activity: Activity, private val tell: (state: String, percent: Int, reason: String, detail: String) -> Unit) {

    private class Failure(val reason: String, detail: String = "") : Exception(detail)

    private val file = File(activity.cacheDir, "update.apk")
    private val done = activity.packageName + ".UPDATE"
    private var busy = false
    private var waitingForPermission = false
    @Volatile private var session = -1
    private var quiet = true   // try without Android's question first, where that is possible
    private var confirm: Intent? = null   // Android's own question, still to be shown
    private var visible = true

    private val result = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
            val said = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "status $status"
            val from = intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, session)
            if (session == -1 || from != session) return   // an older attempt, which was dropped for a newer one
            when (status) {
                PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                    @Suppress("DEPRECATION")
                    confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT)
                    if (confirm == null) fail("unknown", said) else if (visible) ask()
                }
                PackageInstaller.STATUS_SUCCESS -> end("installing")
                else -> {
                    val reason = reasonFor(status, said)
                    // Some phones refuse an update that asks nothing. Do it once more, this time with Android's own question.
                    if (quiet && Build.VERSION.SDK_INT >= 31 && reason in listOf("blocked", "restricted", "interrupted", "unknown") && file.exists()) {
                        quiet = false
                        install()
                    } else {
                        fail(reason, said)
                    }
                }
            }
        }
    }

    /**
     * Android uses the same number for very different things: a Samsung whose Auto Blocker steps in reports it as "aborted",
     * exactly like somebody who pressed Cancel. Only the words that come with it tell them apart.
     */
    private fun reasonFor(status: Int, said: String): String {
        val words = said.lowercase()
        return when {
            "unknown source" in words || "auto blocker" in words || "autoblocker" in words -> "autoblock"
            "user_restricted" in words -> "restricted"
            "verification" in words -> "blocked"
            status == PackageInstaller.STATUS_FAILURE_CONFLICT || "update_incompatible" in words -> "signature"
            status == PackageInstaller.STATUS_FAILURE_INCOMPATIBLE -> "unsupported"
            status == PackageInstaller.STATUS_FAILURE_INVALID -> "broken"
            status == PackageInstaller.STATUS_FAILURE_STORAGE -> "space"
            status == PackageInstaller.STATUS_FAILURE_BLOCKED || "block" in words -> "blocked"
            "reject" in words || "denied" in words || "cancel" in words -> "cancelled"
            status == PackageInstaller.STATUS_FAILURE_ABORTED -> "interrupted"
            else -> "unknown"
        }
    }

    init {
        val filter = IntentFilter(done)
        if (Build.VERSION.SDK_INT >= 33) {
            activity.registerReceiver(result, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            activity.registerReceiver(result, filter)
        }
    }

    fun close() = activity.unregisterReceiver(result)

    /** Asks quietly, once per start of the app, whether a newer version is out. Offline, nothing happens. */
    fun look() {
        thread {
            try {
                if (newest() > installed()) tell("ready", 0, "", "")
            } catch (e: Exception) {
                // No connection. The button still works later, and says what is wrong.
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun installed() = activity.packageManager.getPackageInfo(activity.packageName, 0).versionCode

    fun start() {
        if (busy) return
        busy = true
        quiet = true
        tell("checking", 0, "", "")
        work {
            if (newest() <= installed()) {
                activity.runOnUiThread { end("latest") }
            } else {
                activity.runOnUiThread { if (!forbidden()) fetch() }
            }
        }
    }

    private fun trusted() = activity.packageManager.canRequestPackageInstalls()

    private fun forbidden(): Boolean {
        if (trusted()) return false
        // Not every phone shows the permission in the same place, and some don't list it for the app at all. So don't stop here:
        // Android's own question leads straight to the right switch. It can't be skipped then, so don't try.
        quiet = false
        val limits = activity.getSystemService(UserManager::class.java)
        val forbidden = limits.hasUserRestriction(UserManager.DISALLOW_INSTALL_UNKNOWN_SOURCES) ||
            limits.hasUserRestriction(UserManager.DISALLOW_INSTALL_APPS) ||
            Build.VERSION.SDK_INT >= 29 && limits.hasUserRestriction(UserManager.DISALLOW_INSTALL_UNKNOWN_SOURCES_GLOBALLY)
        if (forbidden) fail("forbidden")
        return forbidden
    }

    private fun fetch() = work {
        download()
        verify()
        activity.runOnUiThread { install() }
    }

    /** Opens the Android page where the player can fix what stopped the update. */
    fun fix(reason: String) {
        val self = Uri.parse("package:" + activity.packageName)
        val pages = when (reason) {
            "permission" -> listOf(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, self), Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES), Intent(Settings.ACTION_SECURITY_SETTINGS))
            "space" -> listOf(Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS))
            "offline" -> listOf(Intent(Settings.ACTION_WIRELESS_SETTINGS))
            else -> listOf(Intent(Settings.ACTION_SECURITY_SETTINGS))
        } + Intent(Settings.ACTION_SETTINGS)
        for (page in pages) {
            try {
                activity.startActivity(page)
                waitingForPermission = reason == "permission"
                return
            } catch (e: Exception) {
                // This phone doesn't have that page. Try the next one.
            }
        }
    }

    fun pause() {
        visible = false
    }

    /** Back in the game, perhaps from the settings page or from Android's own question. */
    fun resume() {
        visible = true
        if (confirm != null) ask()
        if (!waitingForPermission) return
        waitingForPermission = false
        if (trusted()) start() else fail("permission")
    }

    private fun ask() {
        val question = confirm ?: return
        confirm = null
        busy = false   // if the question gets lost, the button works again
        try {
            activity.startActivity(question)
        } catch (e: Exception) {
            fail("unknown", e.toString())
        }
    }

    private fun end(state: String) {
        busy = false
        tell(state, 0, "", "")
    }

    private fun fail(reason: String, detail: String = "") {
        busy = false
        // Whatever Android calls it, without the permission that is the thing to fix.
        if (reason in listOf("cancelled", "interrupted", "blocked", "restricted", "unknown", "permission") && !trusted()) {
            tell("failed", 0, "permission", listOf("${Build.MANUFACTURER} ${Build.MODEL}, Android ${Build.VERSION.RELEASE}", detail).filter { it.isNotEmpty() }.joinToString(". "))
        } else {
            tell("failed", 0, reason, detail)
        }
    }

    /** Runs a step off the main thread and turns whatever goes wrong into a reason. */
    private fun work(step: () -> Unit) {
        thread {
            try {
                step()
            } catch (e: Exception) {
                val reason = when {
                    e is Failure -> e.reason
                    e is IOException && generateSequence<Throwable>(e) { it.cause }.any { (it as? ErrnoException)?.errno == OsConstants.ENOSPC } -> "space"
                    e is UnknownHostException || e is ConnectException || e is NoRouteToHostException || e is SocketTimeoutException -> "offline"
                    e is SSLException -> "secure"
                    e is IOException -> "cut"
                    else -> "unknown"
                }
                activity.runOnUiThread { fail(reason, if (e is Failure) e.message.orEmpty() else e.toString()) }
            }
        }
    }

    private fun <T> open(address: String, use: (HttpURLConnection) -> T): T {
        val link = URL(address).openConnection() as HttpURLConnection
        link.connectTimeout = 15_000
        link.readTimeout = 20_000
        link.useCaches = false
        try {
            val code = link.responseCode
            if (code != 200) throw Failure("server", "$code")
            return use(link)
        } finally {
            link.disconnect()
        }
    }

    private fun newest(): Int = open(VERSION) { link ->
        val text = link.inputStream.bufferedReader().use { it.readText() }.trim()
        // A hotel or café network that wants you to sign in answers with a page of its own.
        text.toIntOrNull() ?: throw Failure("server", text.take(60))
    }

    private fun download() = open(APK) { link ->
        val size = link.contentLength
        file.delete()
        // Once for the download, and about twice more for Android to install it.
        if (size > 0 && activity.cacheDir.usableSpace < size * 3L) throw Failure("space", "${size * 3L / 1_000_000} MB")
        var got = 0L
        var shown = -1
        link.inputStream.use { from ->
            file.outputStream().use { to ->
                val part = ByteArray(32 * 1024)
                while (true) {
                    val n = from.read(part)
                    if (n < 0) break
                    to.write(part, 0, n)
                    got += n
                    val percent = if (size > 0) (got * 100 / size).toInt() else 0
                    if (percent != shown) {
                        shown = percent
                        tell("loading", percent, "", "")
                    }
                }
            }
        }
        if (size > 0 && got != size.toLong()) throw Failure("cut", "$got / $size")
    }

    private fun verify() {
        val fresh = activity.packageManager.getPackageArchiveInfo(file.path, 0)
        if (fresh?.packageName != activity.packageName) throw Failure("broken", fresh?.packageName ?: "unreadable")
        val needs = fresh.applicationInfo?.minSdkVersion ?: 0
        if (needs > Build.VERSION.SDK_INT) throw Failure("unsupported", "Android API $needs, here ${Build.VERSION.SDK_INT}")
    }

    private fun install() {
        tell("installing", 0, "", "")
        work {
            val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
            params.setAppPackageName(activity.packageName)
            // Once this app has installed itself, newer Androids let it update without asking again.
            if (Build.VERSION.SDK_INT >= 31 && quiet) {
                params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
            }
            val installer = activity.packageManager.packageInstaller
            session = -1
            for (old in installer.mySessions) {   // what earlier attempts left behind
                try {
                    installer.abandonSession(old.sessionId)
                } catch (e: Exception) {
                    // Already gone.
                }
            }
            session = installer.createSession(params)
            installer.openSession(session).use { open ->
                open.openWrite("hexwake", 0, file.length()).use { to ->
                    file.inputStream().use { it.copyTo(to) }
                    open.fsync(to)
                }
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                    if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
                val report = PendingIntent.getBroadcast(
                    activity, 0, Intent(done).setPackage(activity.packageName), flags
                )
                open.commit(report.intentSender)
            }
        }
    }

    private companion object {
        const val RELEASE = "https://github.com/ElDablos/Trying/releases/download/hexwake-latest"
        const val APK = "$RELEASE/Hexwake.apk"
        const val VERSION = "$RELEASE/version.txt"
    }
}
