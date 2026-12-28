package com.eldablos.crimson

import android.content.Context
import android.content.SharedPreferences
import java.time.LocalDate

/** Settings and the last fetched weather and steps, so the widget can draw instantly. */
object DashboardStore {
    private const val DEFAULT_GOAL = 10_000
    private const val DEFAULT_OPACITY = 90

    fun prefs(context: Context): SharedPreferences =
        context.getSharedPreferences("dashboard", Context.MODE_PRIVATE)

    fun place(context: Context): Place? {
        val p = prefs(context)
        if (!p.contains("lat")) return null
        return Place(
            p.getString("place", null) ?: "",
            Double.fromBits(p.getLong("lat", 0)),
            Double.fromBits(p.getLong("lon", 0)),
        )
    }

    fun setPlace(context: Context, place: Place) {
        prefs(context).edit()
            .putString("place", place.name)
            .putLong("lat", place.lat.toRawBits())
            .putLong("lon", place.lon.toRawBits())
            .remove("weather_code")
            .apply()
    }

    fun weather(context: Context): WeatherNow? {
        val p = prefs(context)
        if (!p.contains("weather_code")) return null
        return WeatherNow(
            temp = p.getInt("weather_temp", 0),
            code = p.getInt("weather_code", 0),
            isDay = p.getBoolean("weather_day", true),
            high = p.getInt("weather_high", 0),
            low = p.getInt("weather_low", 0),
        )
    }

    fun setWeather(context: Context, weather: WeatherNow) {
        prefs(context).edit()
            .putInt("weather_temp", weather.temp)
            .putInt("weather_code", weather.code)
            .putBoolean("weather_day", weather.isDay)
            .putInt("weather_high", weather.high)
            .putInt("weather_low", weather.low)
            .apply()
    }

    /** Today's steps, or null if they haven't been read yet today. */
    fun steps(context: Context): Long? {
        val p = prefs(context)
        if (p.getLong("steps_day", -1) != LocalDate.now().toEpochDay()) return null
        return p.getLong("steps", 0)
    }

    fun setSteps(context: Context, steps: Long) {
        prefs(context).edit()
            .putLong("steps", steps)
            .putLong("steps_day", LocalDate.now().toEpochDay())
            .apply()
    }

    /** Months away from the current one that the widget's calendar is showing. An hour after you last turned the page it's back on this month. */
    fun monthOffset(context: Context): Int = prefs(context).let { if (System.currentTimeMillis() - it.getLong("month_at", 0) > 60 * 60_000L) 0 else it.getInt("month_offset", 0) }

    fun setMonthOffset(context: Context, offset: Int) {
        prefs(context).edit().putInt("month_offset", offset).putLong("month_at", System.currentTimeMillis()).apply()
    }

    /** Widget background opacity, 0 (see-through) to 100 (solid). */
    fun opacity(context: Context): Int = prefs(context).getInt("opacity", DEFAULT_OPACITY)

    fun setOpacity(context: Context, percent: Int) {
        prefs(context).edit().putInt("opacity", percent.coerceIn(0, 100)).apply()
    }

    /** The app the widget's weather tap opens, as a flattened component name, if the user picked one. */
    fun weatherApp(context: Context): String? = prefs(context).getString("weather_app", null)

    fun setWeatherApp(context: Context, component: String) {
        prefs(context).edit().putString("weather_app", component).apply()
    }

    fun goal(context: Context): Int = prefs(context).getInt("goal", DEFAULT_GOAL)

    fun setGoal(context: Context, goal: Int) {
        prefs(context).edit().putInt("goal", goal).apply()
    }
}
