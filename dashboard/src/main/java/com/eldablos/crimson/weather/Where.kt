package com.eldablos.crimson.weather

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Address
import android.location.Geocoder
import android.location.Location
import android.location.LocationManager
import android.os.CancellationSignal
import android.os.SystemClock
import com.eldablos.crimson.DashboardStore
import com.eldablos.crimson.Place
import com.eldablos.crimson.core.SysLog
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlin.math.roundToInt

/**
 * Where the weather is for: a city you picked, or wherever you are. Following means it's checked again each time the
 * weather is opened (and with the forecast, in the background, if you allowed location all the time).
 */
object Where {
    enum class Found { MOVED, SAME, NOT_ALLOWED, OFF, NOT_FOUND }

    private const val HERE = "My location"
    /** A reading older than this may be from the last town. */
    private const val STALE_MS = 10 * 60_000L
    private const val GOOD_M = 3_000f
    private const val WAIT_S = 14L
    private const val MOVED_KM = 3.0
    private val pool = Executors.newCachedThreadPool()

    private fun has(c: Context, p: String) = c.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED
    fun allowed(c: Context) = has(c, Manifest.permission.ACCESS_COARSE_LOCATION) || has(c, Manifest.permission.ACCESS_FINE_LOCATION)
    fun always(c: Context) = allowed(c) && has(c, Manifest.permission.ACCESS_BACKGROUND_LOCATION)
    fun on(c: Context) = c.getSystemService(LocationManager::class.java)?.isLocationEnabled == true

    fun following(c: Context) = DashboardStore.prefs(c).getBoolean("place_follow", false)
    /** When it was last checked. */
    fun checkedAt(c: Context) = DashboardStore.prefs(c).getLong("place_checked", 0)

    /** A city you picked: it stays until you pick another or go back to your location. */
    fun choose(c: Context, place: Place) {
        DashboardStore.prefs(c).edit().putBoolean("place_follow", false).apply()
        remember(c, place)
        set(c, place)
    }

    private fun set(c: Context, place: Place) {
        DashboardStore.setPlace(c, place)
        // Never the last city's forecast under this one's name
        c.getSharedPreferences("forecast", Context.MODE_PRIVATE).edit().clear().apply()
        c.getSharedPreferences("refresh", Context.MODE_PRIVATE).edit().remove("weather_at").apply()
    }

    fun recent(c: Context): List<Place> = runCatching {
        val a = JSONArray(DashboardStore.prefs(c).getString("place_recent", "[]"))
        (0 until a.length()).map { a.getJSONObject(it) }.map { Place(it.getString("n"), it.getDouble("a"), it.getDouble("o")) }
    }.getOrDefault(emptyList())

    fun remember(c: Context, place: Place) {
        if (place.name.isBlank() || place.name == HERE) return
        val a = JSONArray()
        with(place, recent(c)).forEach { a.put(JSONObject().put("n", it.name).put("a", it.lat).put("o", it.lon)) }
        DashboardStore.prefs(c).edit().putString("place_recent", a.toString()).apply()
    }

    /** [place] first, then the others, each town once, six at most. */
    fun with(place: Place, others: List<Place>): List<Place> = (listOf(place) + others.filter { it.name.substringBefore(',') != place.name.substringBefore(',') || km(it, place) > 30 }).take(6)

    fun km(a: Place, b: Place): Double {
        val la = Math.toRadians(a.lat); val lb = Math.toRadians(b.lat)
        val s = Math.sin((lb - la) / 2).let { it * it } + Math.cos(la) * Math.cos(lb) * Math.sin(Math.toRadians(b.lon - a.lon) / 2).let { it * it }
        return 12_742 * Math.asin(Math.sqrt(s.coerceIn(0.0, 1.0)))
    }

    /** Blocking, up to about 20 seconds: finds you and moves the weather there. Call off the main thread. */
    @Synchronized
    fun follow(c: Context): Found {
        if (!allowed(c)) return Found.NOT_ALLOWED
        if (!on(c)) return Found.OFF
        val l = find(c) ?: return Found.NOT_FOUND.also { SysLog.warn("Weather", "No location in ${WAIT_S}s") }
        // About a kilometre: all the weather needs, and all it sends.
        val at = Place(HERE, (l.latitude * 100).roundToInt() / 100.0, (l.longitude * 100).roundToInt() / 100.0)
        val was = DashboardStore.place(c)
        val first = !following(c)
        DashboardStore.prefs(c).edit().putBoolean("place_follow", true).putLong("place_checked", System.currentTimeMillis()).apply()
        if (!first && was != null && was.name != HERE && km(was, at) < MOVED_KM) return Found.SAME
        val name = town(c, at)
        // Couldn't be named this time, and hasn't moved: nothing new
        if (name == null && was != null && !first && km(was, at) < MOVED_KM) return Found.SAME
        val place = at.copy(name = name ?: HERE)
        if (was != null) remember(c, was)
        remember(c, place)
        set(c, place)
        SysLog.info("Weather", "Now for ${place.name} (${l.provider}, within ${l.accuracy.roundToInt()} m)")
        return Found.MOVED
    }

    /** Asks every source at once: the first good, fresh reading wins, else the best there is when time's up. */
    private fun find(c: Context): Location? {
        val lm = c.getSystemService(LocationManager::class.java) ?: return null
        val sources = listOf(LocationManager.FUSED_PROVIDER, LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER)
            .filter { runCatching { lm.isProviderEnabled(it) }.getOrDefault(false) }
        if (sources.isEmpty()) return null
        val got = java.util.Collections.synchronizedList(ArrayList<Location>())
        val good = CountDownLatch(1)
        val waiting = java.util.concurrent.atomic.AtomicInteger(sources.size)
        val stop = CancellationSignal()
        for (s in sources) try {
            lm.getCurrentLocation(s, stop, pool) { l ->
                if (l != null) got += l
                if ((l != null && usable(age(l), l.accuracy)) || waiting.decrementAndGet() == 0) good.countDown()
            }
        } catch (e: Exception) {
            if (waiting.decrementAndGet() == 0) good.countDown()
        }
        good.await(WAIT_S, TimeUnit.SECONDS)
        stop.cancel()
        return synchronized(got) { got.toList() }.filter { age(it) < STALE_MS }.minByOrNull { it.accuracy }
    }

    private fun age(l: Location) = (SystemClock.elapsedRealtimeNanos() - l.elapsedRealtimeNanos) / 1_000_000
    fun usable(ageMs: Long, accuracyM: Float) = ageMs < STALE_MS && accuracyM <= GOOD_M

    private fun town(c: Context, at: Place): String? {
        if (!Geocoder.isPresent()) return null
        val done = CountDownLatch(1)
        var name: String? = null
        try {
            Geocoder(c, Locale.getDefault()).getFromLocation(at.lat, at.lon, 3, object : Geocoder.GeocodeListener {
                override fun onGeocode(addresses: MutableList<Address>) { name = label(addresses.map { listOf(it.locality, it.subAdminArea, it.adminArea) to it.countryName }); done.countDown() }
                override fun onError(errorMessage: String?) = done.countDown()
            })
            done.await(6, TimeUnit.SECONDS)
        } catch (e: Exception) {
            return null
        }
        return name
    }

    /** "Porto, Portugal": the town if any answer has one, else the district, else the county. */
    fun label(found: List<Pair<List<String?>, String?>>): String? {
        for (level in 0..2) for ((names, country) in found) {
            val n = names.getOrNull(level)
            if (!n.isNullOrBlank()) return listOfNotNull(n, country?.takeIf { it.isNotBlank() }).joinToString(", ")
        }
        return null
    }
}
