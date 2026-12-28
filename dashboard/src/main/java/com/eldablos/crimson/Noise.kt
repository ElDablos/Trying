package com.eldablos.crimson

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.widget.Toast
import java.util.UUID
import kotlin.concurrent.thread

/**
 * The main card's noise control button for Galaxy Buds: each tap goes to the next mode. It speaks to the earbuds only
 * for the few seconds that takes, so the Galaxy Wearable app keeps working and no notification stays up.
 */
object Noise {
    enum class Mode(val wire: Int, val label: String) { OFF(0, "Off"), ANC(1, "ANC"), AMBIENT(2, "Ambient") }

    fun allowed(context: Context) = context.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED

    private fun name(d: BluetoothDevice): String = runCatching { d.name }.getOrNull().orEmpty()

    /** The Galaxy Buds that are connected to the phone now. */
    fun buds(context: Context): BluetoothDevice? {
        if (!allowed(context)) return null
        return runCatching { context.getSystemService(BluetoothManager::class.java)?.adapter?.bondedDevices.orEmpty() }.getOrDefault(emptySet())
            .filter { name(it).contains("buds", ignoreCase = true) }
            // isConnected() can be called but isn't in the public SDK.
            .firstOrNull { runCatching { BluetoothDevice::class.java.getMethod("isConnected").invoke(it) as Boolean }.getOrDefault(false) }
    }

    /** Whether to show the button. Before Bluetooth's allowed, any wireless earphones in use will do: the tap asks for it. */
    fun show(context: Context): Boolean = if (allowed(context)) buds(context)?.let { modes(name(it)).size > 1 } == true
    else context.getSystemService(AudioManager::class.java)?.getDevices(AudioManager.GET_DEVICES_OUTPUTS).orEmpty().any { it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || it.type == AudioDeviceInfo.TYPE_BLE_HEADSET }

    /** What the earbuds called [name] can do, in the order the button goes through them. Pure. */
    fun modes(name: String): List<Mode> = name.lowercase().trim().let {
        when {
            "live" in it -> listOf(Mode.ANC, Mode.OFF)
            "buds+" in it || "buds plus" in it -> listOf(Mode.AMBIENT, Mode.OFF)
            // The first Buds speak an older language.
            it == "galaxy buds" || it.startsWith("galaxy buds (") -> listOf(Mode.OFF)
            else -> listOf(Mode.ANC, Mode.AMBIENT, Mode.OFF)
        }
    }

    /** The mode after [now]; noise cancelling first if it isn't known. Pure. */
    fun next(now: Mode?, modes: List<Mode>): Mode = modes[(modes.indexOf(now) + 1) % modes.size]

    /** The message that sets [mode] on the earbuds called [name]. Pure. */
    fun message(mode: Mode, name: String): ByteArray = when (modes(name).size) {
        3 -> frame(0x78, mode.wire)
        else -> if (Mode.ANC in modes(name)) frame(0x98, if (mode == Mode.ANC) 1 else 0) else frame(0x80, if (mode == Mode.AMBIENT) 1 else 0)
    }

    /** Galaxy Buds framing, as the open-source GalaxyBudsClient documents it: start, size, id, value, CRC16 (XModem) of the last two, end. */
    private fun frame(id: Int, value: Int): ByteArray {
        var crc = 0
        for (b in intArrayOf(id, value)) {
            crc = crc xor (b shl 8)
            repeat(8) { crc = if (crc and 0x8000 != 0) (crc shl 1) xor 0x1021 else crc shl 1 }
            crc = crc and 0xFFFF
        }
        return intArrayOf(0xFD, 4, 0, id, value, crc and 0xFF, crc shr 8, 0xDD).map { it.toByte() }.toByteArray()
    }

    private fun prefs(context: Context) = context.getSharedPreferences("noise", Context.MODE_PRIVATE)

    /** The mode last set from here. Changed on the earbuds themselves, it catches up at the next tap. */
    fun mode(context: Context): Mode? = prefs(context).getString("mode", null)?.let { m -> Mode.entries.firstOrNull { it.name == m } }

    fun setMode(context: Context, mode: Mode?) {
        prefs(context).edit().putString("mode", mode?.name).apply()
        CrimsonWidgetProvider.refreshAll(context)
    }
}

/** One tap of the button: connects, sets the next mode, waits a moment for more taps and lets go. */
@SuppressLint("MissingPermission") // only started once it's allowed
class NoiseService : Service() {
    private val main = Handler(Looper.getMainLooper())
    @Volatile private var wanted: Noise.Mode? = null
    @Volatile private var worker: Thread? = null
    @Volatile private var before: Noise.Mode? = null
    @Volatile private var socket: BluetoothSocket? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        try {
            getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel("noise", "Noise control", NotificationManager.IMPORTANCE_LOW))
            // Android wants a notification; deferred, it only shows if this takes over ten seconds.
            startForeground(7, Notification.Builder(this, "noise").setSmallIcon(R.drawable.ic_noise).setContentTitle("Changing noise control")
                .setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_DEFERRED).build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        } catch (e: Exception) {
            stopSelf()
            return START_NOT_STICKY
        }
        val buds = Noise.buds(this)
        if (buds == null) {
            CrimsonWidgetProvider.refreshAll(this)
            if (worker == null) stopSelf()
            return START_NOT_STICKY
        }
        if (worker == null) before = Noise.mode(this)
        val mode = Noise.next(Noise.mode(this), Noise.modes(buds.name.orEmpty()))
        wanted = mode
        Noise.setMode(this, mode)
        if (worker == null) worker = thread(name = "noise") { run(buds) }
        return START_NOT_STICKY
    }

    private fun run(buds: BluetoothDevice) {
        val ok = try {
            val s = connect(buds)
            if (s != null) {
                var quiet = 0
                // A little longer after the last tap, so quick taps don't reconnect each time.
                while (quiet < 12) {
                    val mode = wanted
                    wanted = null
                    if (mode != null) { s.outputStream.write(Noise.message(mode, buds.name.orEmpty())); s.outputStream.flush(); before = mode; quiet = 0 } else quiet++
                    Thread.sleep(250)
                }
            }
            s != null
        } catch (e: Exception) {
            false
        } finally {
            runCatching { socket?.close() }
        }
        main.post {
            worker = null
            if (!ok) {
                wanted = null
                Noise.setMode(this, before)
                Toast.makeText(this, "Couldn't reach your Buds. If Galaxy Wearable is open, close it and try again.", Toast.LENGTH_LONG).show()
            } else if (wanted != null) {
                // Tapped just as it was letting go.
                worker = thread(name = "noise") { run(buds) }
                return@post
            }
            stopSelf()
        }
    }

    private fun connect(buds: BluetoothDevice): BluetoothSocket? {
        val has = buds.uuids?.map { it.uuid }.orEmpty()
        // Newer Buds have their own service; older ones use the plain serial port.
        for (id in listOf("2e73a4ad-332d-41fc-90e2-16bef06523f2", "00001101-0000-1000-8000-00805f9b34fb", "00001102-0000-1000-8000-00805f9b34fd").map { UUID.fromString(it) }.sortedByDescending { it in has }) {
            val s = runCatching { buds.createRfcommSocketToServiceRecord(id) }.getOrNull() ?: continue
            if (runCatching { s.connect() }.isSuccess) return s.also { socket = it }
            runCatching { s.close() }
        }
        return null
    }

    override fun onDestroy() {
        runCatching { socket?.close() }
        super.onDestroy()
    }
}

/** Earphones came or went: the button comes and goes with them. */
class EarphonesReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == BluetoothDevice.ACTION_ACL_CONNECTED || intent.action == BluetoothDevice.ACTION_ACL_DISCONNECTED) CrimsonWidgetProvider.refreshAll(context)
    }
}

/** Nothing but Android's own "allow nearby devices" question, over the home screen. */
class AllowNoiseActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) requestPermissions(arrayOf(Manifest.permission.BLUETOOTH_CONNECT), 1)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (!Noise.allowed(this)) Toast.makeText(this, "The button needs Nearby devices: Settings, Apps, Crimson, Permissions.", Toast.LENGTH_LONG).show()
        CrimsonWidgetProvider.refreshAll(this)
        finish()
    }
}
