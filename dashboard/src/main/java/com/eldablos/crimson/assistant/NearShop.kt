package com.eldablos.crimson.assistant

import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.location.LocationRequest
import android.os.IBinder
import com.eldablos.crimson.Place
import com.eldablos.crimson.R
import com.eldablos.crimson.core.SysLog
import com.eldablos.crimson.weather.Where
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.util.concurrent.Executors
import kotlin.math.roundToInt

/**
 * "Remind me when I'm near a shop." Android only lets an app notice that in time if it's visibly running, so a small
 * notification shows while such a reminder waits, on its day only, and goes with it. Where the shops are comes from
 * OpenStreetMap (free, no key), asked with your position rounded to about a kilometre. There's always a time too, so a
 * reminder is never lost to a missing signal or permission.
 */
object NearShop {
    const val ANY = "any"
    private const val OPEN_FROM = 7

    class Shop(val name: String, val at: Place)

    // --- What was asked for. Pure. ---

    /** The shop to look for: a chain's name, or any food shop. */
    fun wanted(said: String): String {
        val s = said.lowercase().replace(Regex("[^\\p{L}\\p{N} &']"), " ").replace(Regex("(?<!\\p{L})(a|an|any|the|my|some|near|nearby|nearest|closest|local|food|grocery|groceries|super|shops?|stores?|supermarkets?|markets?|parduotuv\\p{L}*)(?!\\p{L})"), " ").replace(Regex(" +"), " ").trim()
        return if (s.length < 2 || s == ANY) ANY else s.take(30)
    }
    fun called(near: String) = if (near == ANY) "a food shop" else near.split(' ').joinToString(" ") { w -> w.replaceFirstChar { it.uppercase() } }

    /** When to remind anyway if no shop was passed: this evening, or a while from now if it's late already. */
    fun fallback(now: LocalDateTime): LocalDateTime = when {
        now.hour < 18 -> now.toLocalDate().atTime(20, 0)
        now.hour < 21 -> now.plusHours(2).withSecond(0).withNano(0)
        else -> now.toLocalDate().plusDays(1).atTime(20, 0)
    }

    /** Is [r] to be watched for at [now]? On its own day, in shop hours. */
    fun live(r: Reminders.Reminder, now: LocalDateTime) = r.near != null && r.repeat != "rung" && r.time.toLocalDate() == now.toLocalDate() && now.hour >= OPEN_FROM && now.isBefore(r.time)

    fun query(near: String, at: Place): String {
        val lat = (at.lat * 100).roundToInt() / 100.0
        val lon = (at.lon * 100).roundToInt() / 100.0
        // Only letters, digits and spaces go into the pattern; anything else in the name matches any character
        return if (near == ANY) "[out:json][timeout:20];nwr(around:$ANY_M,$lat,$lon)[shop~\"^(supermarket|convenience)$\"];out tags center 600;"
        else "[out:json][timeout:20];nwr(around:$NAMED_M,$lat,$lon)[shop][name~\"${near.map { if (it.isLetterOrDigit() || it == ' ') it else '.' }.joinToString("")}\",i];out tags center 300;"
    }

    fun parse(json: String): List<Shop> {
        val a = JSONObject(json).getJSONArray("elements")
        return (0 until a.length()).map { a.getJSONObject(it) }.mapNotNull { e ->
            val p = e.optJSONObject("center") ?: e
            if (!p.has("lat")) return@mapNotNull null
            val t = e.optJSONObject("tags")
            Shop(t?.optString("name").orEmpty().ifBlank { t?.optString("brand").orEmpty() }.ifBlank { "A food shop" }.take(40), Place("", p.getDouble("lat"), p.getDouble("lon")))
        }
    }

    /**
     * Decides when you've come to a shop. Ones you're beside to start with (a shop under your flat) don't count until
     * you've been away from them; neither does one you're riding past. Pure.
     */
    class Watch(val shops: List<Shop>, before: Watch? = null) {
        // The same area looked up again: it carries on from [before]
        private val beside: HashSet<Shop> = HashSet<Shop>().apply { before?.beside?.forEach { b -> addAll(shops.filter { Where.km(it.at, b.at) < .005 }) } }
        private var started: Boolean = before?.started == true

        /** The shop you've just come near, and how far it is in metres. */
        fun at(here: Place, accuracyM: Float, speedMs: Float = 0f): Pair<Shop, Int>? {
            if (accuracyM > ROUGH_M) return null
            val near = shops.map { it to (Where.km(it.at, here) * 1000).roundToInt() }.filter { it.second <= AWAY_M }
            if (!started) {
                started = true
                beside += near.map { it.first }
                return null
            }
            val close = near.map { it.first }.toSet()
            beside.retainAll { it in close }
            if (speedMs > RIDING_MS) return null
            return near.filter { it.second <= NEAR_M && it.first !in beside }.minByOrNull { it.second }
        }

        /** Seconds until the next look: often near shops, seldom far from any. */
        fun wait(here: Place): Long = ((shops.minOfOrNull { Where.km(it.at, here) * 1000 } ?: 5_000.0).minus(NEAR_M).coerceAtLeast(0.0) / 12).toLong().coerceIn(20, 240)
    }

    const val ANY_M = 4_000
    const val NAMED_M = 12_000
    private const val NEAR_M = 180
    private const val AWAY_M = 320
    private const val ROUGH_M = 200f
    private const val RIDING_MS = 9f

    // --- Running it ---

    fun waiting(c: Context, now: LocalDateTime = LocalDateTime.now()) = Reminders.all(c).filter { live(it, now) }

    /** What's in the way of noticing shops, in words; null if nothing is. */
    fun problem(c: Context, later: Boolean = false): String? = when {
        !Where.allowed(c) -> "I need your location for the shop part: allow it when asked."
        !Where.on(c) -> "Turn your phone's location on for the shop part."
        later && !Where.always(c) -> "For another day, set Crimson's location to \"Allow all the time\" in the phone's settings."
        else -> null
    }

    /** Starts or stops watching to match the reminders there are, and wakes up again for ones on another day. */
    fun arm(c: Context) {
        val now = LocalDateTime.now()
        val i = Intent(c, NearShopService::class.java)
        try {
            if (waiting(c, now).isEmpty()) c.stopService(i) else if (Where.allowed(c) && Where.on(c)) c.startForegroundService(i)
        } catch (e: Exception) {
            // Not allowed from the background: the next time Jarvis is opened it starts, and the time still stands
            SysLog.warn("Reminders", "Can't watch for shops now: ${e.javaClass.simpleName}")
        }
        val next = Reminders.all(c).filter { it.near != null && it.repeat != "rung" }.map { it.time.toLocalDate().atTime(OPEN_FROM, 0) }.filter { it.isAfter(now) }.minOrNull()
        val pi = PendingIntent.getBroadcast(c, 0, Intent(c, ReminderReceiver::class.java).setAction(ReminderReceiver.WATCH), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val am = c.getSystemService(AlarmManager::class.java) ?: return
        if (next == null) am.cancel(pi) else try {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(), pi)
        } catch (e: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(), pi)
        }
    }

    /** The shops round [at]. Kept for a month, so the same area is only asked for once. Blocking; throws if it can't. */
    fun shops(c: Context, near: String, at: Place): List<Shop> {
        val p = c.getSharedPreferences("shops", Context.MODE_PRIVATE)
        val month = LocalDate.now().toEpochDay() / 30
        val key = "$month $near ${(at.lat * 100).roundToInt()} ${(at.lon * 100).roundToInt()}"
        p.getString(key, null)?.let { return parse(it) }
        val list = try {
            fromMap(near, at)
        } catch (e: Exception) {
            // The phone's own place search knows fewer, but doesn't go down with the map
            fromPhone(c, near, at).ifEmpty { throw e }.also { SysLog.info("Reminders", "Shops from the phone's search (${e.javaClass.simpleName}): ${it.size}") }
        }
        val slim = JSONObject().put("elements", JSONArray(list.map { JSONObject().put("lat", it.at.lat).put("lon", it.at.lon).put("tags", JSONObject().put("name", it.name)) }))
        p.edit().apply { p.all.keys.filter { !it.startsWith("$month ") }.forEach { remove(it) }; if (p.all.size > 30) clear() }.putString(key, slim.toString()).apply()
        return list
    }

    private fun fromPhone(c: Context, near: String, at: Place): List<Shop> {
        if (!android.location.Geocoder.isPresent()) return emptyList()
        val g = android.location.Geocoder(c, java.util.Locale.getDefault())
        val r = (if (near == ANY) ANY_M else NAMED_M) / 111_000.0
        val rx = r / Math.cos(Math.toRadians(at.lat)).coerceAtLeast(.2)
        return (if (near == ANY) listOf("supermarket", "grocery store") else listOf(near)).flatMap { q ->
            val got = java.util.concurrent.atomic.AtomicReference<List<android.location.Address>>(emptyList())
            val done = java.util.concurrent.CountDownLatch(1)
            g.getFromLocationName(q, 20, at.lat - r, at.lon - rx, at.lat + r, at.lon + rx, object : android.location.Geocoder.GeocodeListener {
                override fun onGeocode(a: MutableList<android.location.Address>) { got.set(a); done.countDown() }
                override fun onError(errorMessage: String?) = done.countDown()
            })
            done.await(8, java.util.concurrent.TimeUnit.SECONDS)
            got.get().filter { it.hasLatitude() && it.hasLongitude() }.map { Shop((it.featureName?.takeIf { n -> n.any(Char::isLetter) } ?: if (near == ANY) "A food shop" else called(near)).take(40), Place("", it.latitude, it.longitude)) }
        }.filter { Where.km(it.at, at) * 1000 < NAMED_M * 1.2 }
    }

    private fun fromMap(near: String, at: Place): List<Shop> {
        val h = URL("https://overpass-api.de/api/interpreter").openConnection() as HttpURLConnection
        return parse(try {
            h.connectTimeout = 10_000
            h.readTimeout = 25_000
            h.doOutput = true
            h.setRequestProperty("User-Agent", "ShopReminder/1.0")
            h.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
            h.outputStream.use { it.write(("data=" + URLEncoder.encode(query(near, at), "UTF-8")).toByteArray()) }
            if (h.responseCode != 200) error("HTTP ${h.responseCode}")
            h.inputStream.bufferedReader().use { it.readText() }
        } finally {
            h.disconnect()
        })
    }
}

/** Looks out for shops while a reminder waits for one. */
class NearShopService : Service() {
    private val lm by lazy { getSystemService(LocationManager::class.java) }
    private val pool = Executors.newSingleThreadExecutor()
    private var listening = false
    private var every = 0L
    /** For each kind of shop wanted: what's being watched, and where it was looked up. */
    private val watches = HashMap<String, Pair<NearShop.Watch, Place>>()
    private var asking = false
    private var askAgain = 0L
    private var fails = 0

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        try {
            startForeground(ID, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
        } catch (e: Exception) {
            SysLog.warn("Reminders", "Not allowed to watch for shops from the background: ${e.javaClass.simpleName}")
            stopSelf()
            return START_NOT_STICKY
        }
        if (intent?.action == STOP) {
            NearShop.waiting(this).forEach { Reminders.onlyTime(this, it.id) }
            stopSelf()
            return START_NOT_STICKY
        }
        if (NearShop.waiting(this).isEmpty() || !Where.allowed(this)) stopSelf() else listen(20)
        return START_STICKY
    }

    private fun note(): Notification {
        val nm = getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CHANNEL) == null) nm.createNotificationChannel(NotificationChannel(CHANNEL, "Watching for a shop", NotificationManager.IMPORTANCE_LOW).apply {
            description = "Shown only while a reminder waits for you to pass a shop"
            setShowBadge(false)
        })
        val r = NearShop.waiting(this)
        val f = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        return Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_alarm)
            .setContentTitle("Watching for ${r.firstOrNull()?.near?.let { NearShop.called(it) } ?: "a shop"}")
            .setContentText(r.joinToString(", ") { it.text }.ifEmpty { "Finishing" })
            .setOngoing(true)
            .setContentIntent(PendingIntent.getActivity(this, ID, Intent(this, AssistantActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), f))
            .addAction(Notification.Action.Builder(null, "Just use the time", PendingIntent.getForegroundService(this, ID, Intent(this, NearShopService::class.java).setAction(STOP), f)).build())
            .build()
    }

    private val ear = object : LocationListener {
        override fun onLocationChanged(l: Location) = moved(l)
        override fun onProviderDisabled(provider: String) {}
        override fun onProviderEnabled(provider: String) {}
    }

    /** Wi-Fi and masts rather than GPS where they'll do, and nothing at all while the phone lies still. */
    @SuppressLint("MissingPermission")
    private fun listen(seconds: Long) {
        if (listening && seconds == every) return
        val from = listOf(LocationManager.FUSED_PROVIDER, LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER).firstOrNull { runCatching { lm.isProviderEnabled(it) }.getOrDefault(false) } ?: return
        try {
            lm.removeUpdates(ear)
            lm.requestLocationUpdates(from, LocationRequest.Builder(seconds * 1000).setQuality(LocationRequest.QUALITY_BALANCED_POWER_ACCURACY).setMinUpdateDistanceMeters(if (watches.isEmpty()) 0f else 25f).build(), mainExecutor, ear)
            listening = true
            every = seconds
        } catch (e: Exception) {
            SysLog.warn("Reminders", "No location: ${e.javaClass.simpleName}")
        }
    }

    private fun moved(l: Location) {
        val waiting = NearShop.waiting(this)
        if (waiting.isEmpty()) return stopSelf()
        val here = Place("", l.latitude, l.longitude)
        val kinds = waiting.mapNotNull { it.near }.toSet()
        // Looked up again once you've gone most of the way out of the area
        val missing = kinds.filter { k -> watches[k]?.let { Where.km(it.second, here) * 1000 > (if (k == NearShop.ANY) NearShop.ANY_M else NearShop.NAMED_M) * .6 } ?: true }
        if (missing.isNotEmpty() && !asking && System.currentTimeMillis() > askAgain) look(missing, here)
        for ((k, w) in watches) {
            val (shop, m) = w.first.at(here, l.accuracy, if (l.hasSpeed()) l.speed else 0f) ?: continue
            waiting.filter { it.near == k }.forEach { r -> Reminders.ring(this, r.id, "${shop.name} is about ${(m / 10).coerceAtLeast(2) * 10} m away") }
        }
        if (NearShop.waiting(this).isEmpty()) return stopSelf()
        // In steps, so it isn't set up afresh at every reading
        if (watches.isNotEmpty()) watches.values.minOf { it.first.wait(here) }.let { s -> listen(listOf(20L, 45L, 90L, 180L, 240L).last { it <= s }) }
    }

    private fun look(kinds: List<String>, here: Place) {
        asking = true
        pool.execute {
            val got = runCatching { kinds.associateWith { NearShop.shops(applicationContext, it, here) } }
            mainExecutor.execute {
                asking = false
                got.onSuccess { m ->
                    fails = 0
                    m.forEach { (k, l) ->
                        watches[k] = NearShop.Watch(l, watches[k]?.first) to here
                        if (l.isEmpty()) SysLog.info("Reminders", "No shops found near for \"$k\"")
                    }
                    listening = false
                    listen(20)
                }.onFailure {
                    askAgain = System.currentTimeMillis() + minOf(15, 1 shl fails++) * 60_000L
                    SysLog.warn("Reminders", "Couldn't look up shops: ${it.javaClass.simpleName} ${it.message.orEmpty().take(60)}")
                }
            }
        }
    }

    override fun onDestroy() {
        runCatching { lm.removeUpdates(ear) }
        pool.shutdown()
        super.onDestroy()
    }

    companion object {
        private const val ID = 7_401
        private const val CHANNEL = "near_shop"
        const val STOP = "com.eldablos.crimson.near.STOP"
    }
}
