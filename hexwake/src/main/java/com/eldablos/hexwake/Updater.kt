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
import android.provider.Settings
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Downloads the newest build and hands it to Android to install over this one. Runs only when the player asks;
 * [look] just checks whether there is one.
 * Android itself refuses anything that isn't signed with the same key as this app.
 *
 * [tell] reports how it is going: ready (a newer one is out), checking, loading (with a percentage), allow, installing, latest or failed.
 */
class Updater(private val activity: Activity, private val tell: (state: String, percent: Int) -> Unit) {

    private val file = File(activity.cacheDir, "update.apk")
    private val done = activity.packageName + ".UPDATE"
    private var busy = false
    private var waitingForPermission = false

    private val result = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
                PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                    @Suppress("DEPRECATION")
                    val confirm = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                    if (confirm == null) end("failed") else activity.startActivity(confirm)
                }
                PackageInstaller.STATUS_SUCCESS -> end("installing")
                PackageInstaller.STATUS_FAILURE_ABORTED -> end("")   // the player said no
                else -> end("failed")
            }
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
                val link = URL(VERSION).openConnection() as HttpURLConnection
                link.connectTimeout = 8_000
                link.readTimeout = 8_000
                val newest = try {
                    check(link.responseCode == 200)
                    link.inputStream.bufferedReader().use { it.readText() }.trim().toInt()
                } finally {
                    link.disconnect()
                }
                if (newest > installed()) tell("ready", 0)
            } catch (e: Exception) {
                // No connection. The button still works later.
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun installed() = activity.packageManager.getPackageInfo(activity.packageName, 0).versionCode

    fun start() {
        if (busy) return
        busy = true
        tell("checking", 0)
        thread {
            val next = try {
                download()
                if (isNewer()) "install" else "latest"
            } catch (e: Exception) {
                "failed"
            }
            activity.runOnUiThread { if (next == "install") askThenInstall() else end(next) }
        }
    }

    /** Back from the settings page where the player allows this app to install updates. */
    fun resume() {
        if (!waitingForPermission) return
        waitingForPermission = false
        if (activity.packageManager.canRequestPackageInstalls()) install() else end("allow")
    }

    private fun end(state: String) {
        busy = false
        tell(state, 0)
    }

    private fun download() {
        val link = URL(APK).openConnection() as HttpURLConnection
        link.connectTimeout = 15_000
        link.readTimeout = 20_000
        try {
            check(link.responseCode == 200)
            val size = link.contentLength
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
                            tell("loading", percent)
                        }
                    }
                }
            }
            check(size <= 0 || got == size.toLong())
        } finally {
            link.disconnect()
        }
    }

    @Suppress("DEPRECATION")
    private fun isNewer(): Boolean {
        val packages = activity.packageManager
        val fresh = checkNotNull(packages.getPackageArchiveInfo(file.path, 0))
        check(fresh.packageName == activity.packageName)
        return fresh.versionCode > installed()
    }

    private fun askThenInstall() {
        if (activity.packageManager.canRequestPackageInstalls()) {
            install()
            return
        }
        tell("allow", 0)
        try {
            activity.startActivity(
                Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName))
            )
            waitingForPermission = true
        } catch (e: Exception) {
            end("failed")
        }
    }

    private fun install() {
        tell("installing", 0)
        thread {
            try {
                val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
                params.setAppPackageName(activity.packageName)
                // Once this app has installed itself, newer Androids let it update without asking again.
                if (Build.VERSION.SDK_INT >= 31) {
                    params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
                }
                val installer = activity.packageManager.packageInstaller
                installer.openSession(installer.createSession(params)).use { session ->
                    session.openWrite("hexwake", 0, file.length()).use { to ->
                        file.inputStream().use { it.copyTo(to) }
                        session.fsync(to)
                    }
                    val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                        if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
                    val report = PendingIntent.getBroadcast(
                        activity, 0, Intent(done).setPackage(activity.packageName), flags
                    )
                    session.commit(report.intentSender)
                }
            } catch (e: Exception) {
                activity.runOnUiThread { end("failed") }
            }
        }
    }

    private companion object {
        const val RELEASE = "https://github.com/ElDablos/Trying/releases/download/hexwake-latest"
        const val APK = "$RELEASE/Hexwake.apk"
        const val VERSION = "$RELEASE/version.txt"
    }
}
