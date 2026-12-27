package com.eldablos.crimson

import android.app.AlarmManager
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.provider.AlarmClock
import android.text.format.DateFormat
import android.widget.RemoteViews
import java.util.Locale

/**
 * Crimson Glance: a slim one-row widget for the lock screen (or home screen) showing weather, steps,
 * and the next alarm. Shares data and refreshes with the
 * main Crimson widget.
 */
class CrimsonGlanceProvider : AppWidgetProvider() {
    override fun onEnabled(context: Context) {
        RefreshJob.schedule(context)
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { manager.updateAppWidget(it, buildViews(context, StripWidgetProvider.sizeDp(manager, it))) }
        RefreshJob.schedule(context)
    }

    /** Resized: the frame is drawn again to fit. */
    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: android.os.Bundle) =
        manager.updateAppWidget(id, buildViews(context, StripWidgetProvider.sizeDp(manager, id)))

    companion object {
        fun refresh(context: Context, manager: AppWidgetManager) {
            val ids = manager.getAppWidgetIds(ComponentName(context, CrimsonGlanceProvider::class.java))
            ids.forEach { manager.updateAppWidget(it, buildViews(context, StripWidgetProvider.sizeDp(manager, it))) }
        }

        private fun buildViews(context: Context, size: Pair<Float, Float>): RemoteViews {
            val views = RemoteViews(context.packageName, R.layout.widget_glance)
            WidgetTheme.panel(context, views, R.id.glance_bg, size)
            WidgetTheme.apply(
                context, views,
                images = intArrayOf(
                    R.id.glance_weather_icon, R.id.theme_glance_divider_1, R.id.theme_glance_steps_icon,
                    R.id.theme_glance_divider_3, R.id.theme_glance_alarm_icon,
                ),
                bars = intArrayOf(R.id.glance_steps_bar),
            )
            val locale = Locale.getDefault()
            views.setInt(R.id.glance_bg, "setImageAlpha", DashboardStore.opacity(context) * 255 / 100)

            // Weather.
            val place = DashboardStore.place(context)
            val weather = DashboardStore.weather(context)
            if (weather != null && place != null) {
                val condition = Weather.describe(weather.code, weather.isDay)
                views.setImageViewResource(R.id.glance_weather_icon, CrimsonWidgetProvider.iconFor(condition.icon))
                views.setTextViewText(R.id.glance_temp, "${weather.temp}°")
                views.setTextViewText(R.id.glance_weather_sub, place.name.substringBefore(","))
            } else {
                views.setImageViewResource(R.id.glance_weather_icon, R.drawable.ic_weather_cloud)
                views.setTextViewText(R.id.glance_temp, "--°")
                views.setTextViewText(R.id.glance_weather_sub, "Weather")
            }
            views.setOnClickPendingIntent(
                R.id.glance_weather,
                CrimsonWidgetProvider.activity(context, 4, android.content.Intent(context, com.eldablos.crimson.weather.WeatherActivity::class.java)),
            )

            // Steps.
            val goal = DashboardStore.goal(context)
            val steps = DashboardStore.steps(context)
            views.setTextViewText(R.id.glance_steps, if (steps == null) "--" else Format.number(steps, locale))
            views.setProgressBar(R.id.glance_steps_bar, 100, Format.stepsPercent(steps ?: 0, goal), false)
            CrimsonWidgetProvider.launchIntent(context, Steps.SAMSUNG_HEALTH)?.let {
                views.setOnClickPendingIntent(R.id.glance_steps_area, CrimsonWidgetProvider.activity(context, 5, it))
            }

            // Next alarm.
            val alarm = com.eldablos.crimson.alarm.Alarms.next(context)
            views.setTextViewText(
                R.id.glance_alarm,
                if (alarm != null) Format.alarm(alarm.due(), Format.now(), DateFormat.is24HourFormat(context), locale)
                else "Off",
            )
            views.setOnClickPendingIntent(
                R.id.glance_alarm_area,
                CrimsonWidgetProvider.activity(context, 1, android.content.Intent(context, com.eldablos.crimson.alarm.AlarmsActivity::class.java)),
            )
            return views
        }
    }
}
