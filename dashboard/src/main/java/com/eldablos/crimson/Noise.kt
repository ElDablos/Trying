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
 * for a few seconds at a time (a tap, or a look at the batteries), so the Galaxy Wearable app keeps working and no notification stays up.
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

    /** Battery percentages, null where there's nothing to show: a bud that's put away while the other's in use, or a case that isn't saying. */
    data class Battery(val left: Int?, val right: Int?, val case: Int?)

    /** The whole messages in [bytes], id and contents, and how many bytes they took up; the rest is still arriving. Pure. */
    fun messages(bytes: ByteArray): Pair<List<Pair<Int, ByteArray>>, Int> {
        fun at(i: Int) = bytes[i].toInt() and 0xFF
        val out = ArrayList<Pair<Int, ByteArray>>()
        var i = 0
        while (i < bytes.size) {
            if (at(i) != 0xFD) { i++; continue }
            if (i + 2 >= bytes.size) break
            val size = (at(i + 1) or (at(i + 2) shl 8)) and 0x3FF
            val end = i + size + 3
            if (size < 3) { i++; continue }
            if (end >= bytes.size) break
            if (at(end) != 0xDD) { i++; continue }
            out += at(i + 3) to bytes.copyOfRange(i + 4, end - 2)
            i = end + 1
        }
        return out to i
    }

    /** The batteries in a status message, or null if it isn't one. Pure. */
    fun battery(id: Int, p: ByteArray): Battery? {
        // The full status has one more byte in front than the short one.
        val o = when (id) { 0x61 -> 2; 0x60 -> 1; else -> return null }
        if (p.size < o + 6) return null
        fun level(i: Int) = (p[i].toInt() and 0xFF).takeIf { it in 1..100 }
        val place = p[o + 4].toInt() and 0xFF
        // Where each one is: 1 in an ear, 2 out, 3 or 4 in the case. In the case, it only counts if both are.
        fun away(n: Int) = n == 3 || n == 4
        val l = place shr 4
        val r = place and 15
        val left = level(o).takeIf { l != 0 || r == 0 }
        val right = level(o + 1).takeIf { r != 0 || l == 0 }
        return Battery(left.takeIf { !away(l) || away(r) || right == null }, right.takeIf { !away(r) || away(l) || left == null }, level(o + 5))
    }

    /** The batteries as last heard, while they're recent enough to trust. */
    fun battery(context: Context): Battery? = prefs(context).let { p ->
        fun at(k: String) = p.getInt(k, 0).takeIf { it > 0 }
        if (System.currentTimeMillis() - p.getLong("battery_at", 0) > 60 * 60_000L) null else Battery(at("left"), at("right"), at("case")).takeIf { it.left != null || it.right != null || it.case != null }
    }

    /** Takes in what the earbuds just said: their batteries, or a mode changed on the earbuds themselves. */
    fun heard(context: Context, id: Int, p: ByteArray) {
        val b = battery(id, p)
        if (b != null) {
            val new = b != battery(context)
            prefs(context).edit().putInt("left", b.left ?: 0).putInt("right", b.right ?: 0).putInt("case", b.case ?: 0).putLong("battery_at", System.currentTimeMillis()).apply()
            if (new) CrimsonWidgetProvider.refreshAll(context)
        } else if (id == 0x77 && p.isNotEmpty()) Mode.entries.firstOrNull { it.wire == p[0].toInt() }?.let { if (it != mode(context)) setMode(context, it) }
    }

    /** The earbuds have gone: their batteries go with them. */
    fun gone(context: Context) = prefs(context).edit().remove("battery_at").apply()

    /** One conversation with the earbuds at a time. */
    val line = java.util.concurrent.locks.ReentrantLock()
    /** The button's waiting: a battery check hangs up at once. */
    @Volatile var urgent = false
    @Volatile private var checked = 0L

    /** Asks the earbuds for their batteries, off the main thread, unless that was under [gap] ms ago. They say so by themselves on connecting. [after] runs when it's done. */
    fun check(context: Context, gap: Long, after: () -> Unit = {}) {
        val app = context.applicationContext
        val now = android.os.SystemClock.elapsedRealtime()
        if (!allowed(app) || now - checked < gap && checked != 0L) return after()
        checked = now
        thread(name = "buds-battery") { try { read(app) } finally { after() } }
    }

    /** Blocking. */
    fun read(context: Context) {
        val buds = buds(context)
        if (buds == null) { gone(context); return }
        if (urgent || !line.tryLock()) return
        var link: Link? = null
        try {
            link = Link.open(buds) ?: return
            var left = 40
            while (left-- > 0 && !urgent) {
                // A moment more once they've said, in case they correct themselves.
                if (link.listen(context)) left = minOf(left, 8)
                Thread.sleep(100)
            }
        } catch (e: Exception) {
            // Next time.
        } finally {
            link?.close()
            line.unlock()
        }
    }

    private fun prefs(context: Context) = context.getSharedPreferences("noise", Context.MODE_PRIVATE)

    /** The mode last set from here. Changed on the earbuds themselves, it catches up at the next tap. */
    fun mode(context: Context): Mode? = prefs(context).getString("mode", null)?.let { m -> Mode.entries.firstOrNull { it.name == m } }

    fun setMode(context: Context, mode: Mode?) {
        prefs(context).edit().putString("mode", mode?.name).apply()
        CrimsonWidgetProvider.refreshAll(context)
    }
}

/** An open line to the earbuds. */
class Link private constructor(private val socket: BluetoothSocket) {
    private var heard = ByteArray(0)

    /** Takes in whatever they've said since last time, without waiting. True if that included their batteries. */
    fun listen(context: Context): Boolean {
        val n = socket.inputStream.available()
        if (n <= 0) return false
        val chunk = ByteArray(n)
        val got = socket.inputStream.read(chunk)
        if (got <= 0) return false
        heard += chunk.copyOf(got)
        val (messages, used) = Noise.messages(heard)
        heard = heard.copyOfRange(used, heard.size)
        messages.forEach { (id, p) -> Noise.heard(context, id, p) }
        return messages.any { (id, p) -> Noise.battery(id, p) != null }
    }

    fun send(bytes: ByteArray) { socket.outputStream.write(bytes); socket.outputStream.flush() }

    fun close() { runCatching { socket.close() } }

    @SuppressLint("MissingPermission") // only used once it's allowed
    companion object {
        /** Blocking. */
        fun open(buds: BluetoothDevice): Link? {
            val has = buds.uuids?.map { it.uuid }.orEmpty()
            // Newer Buds have their own service; older ones use the plain serial port.
            for (id in listOf("2e73a4ad-332d-41fc-90e2-16bef06523f2", "00001101-0000-1000-8000-00805f9b34fb", "00001102-0000-1000-8000-00805f9b34fd").map { UUID.fromString(it) }.sortedByDescending { it in has }) {
                val s = runCatching { buds.createRfcommSocketToServiceRecord(id) }.getOrNull() ?: continue
                if (runCatching { s.connect() }.isSuccess) return Link(s)
                runCatching { s.close() }
            }
            return null
        }
    }
}

/** One tap of the button: connects, sets the next mode, waits a moment for more taps and lets go. */
@SuppressLint("MissingPermission") // only started once it's allowed
class NoiseService : Service() {
    private val main = Handler(Looper.getMainLooper())
    @Volatile private var wanted: Noise.Mode? = null
    @Volatile private var worker: Thread? = null
    @Volatile private var before: Noise.Mode? = null
    @Volatile private var line: Link? = null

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
        var link: Link? = null
        var ok = false
        Noise.urgent = true
        Noise.line.lock()
        Noise.urgent = false
        try {
            link = Link.open(buds)
            line = link
            if (link != null) {
                var quiet = 0
                // A little longer after the last tap, so quick taps don't reconnect each time.
                while (quiet < 12) {
                    val mode = wanted
                    wanted = null
                    if (mode != null) { link.send(Noise.message(mode, buds.name.orEmpty())); before = mode; quiet = 0 } else quiet++
                    Thread.sleep(250)
                    // Not while a tap's waiting: what they say now is about the mode before it.
                    if (wanted == null) link.listen(this)
                }
                ok = true
            }
        } catch (e: Exception) {
            ok = false
        } finally {
            link?.close()
            Noise.line.unlock()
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

    override fun onDestroy() {
        line?.close()
        super.onDestroy()
    }
}

/** Earphones came or went: the button and batteries come and go with them. */
class EarphonesReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == BluetoothDevice.ACTION_ACL_CONNECTED || intent.action == BluetoothDevice.ACTION_ACL_DISCONNECTED) {
            if (Noise.buds(context) == null) Noise.gone(context)
            CrimsonWidgetProvider.refreshAll(context)
            if (intent.action == BluetoothDevice.ACTION_ACL_CONNECTED && Noise.buds(context) != null) {
                val pending = goAsync()
                Noise.check(context, 0) { pending.finish() }
            }
        }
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
