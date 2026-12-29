package com.eldablos.crimson

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.ResolveInfo
import android.provider.AlarmClock
import android.provider.CalendarContract
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.format.DateFormat
import android.text.style.ForegroundColorSpan
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.time.temporal.WeekFields
import java.util.Locale

class CrimsonWidgetProvider : AppWidgetProvider() {
    override fun onEnabled(context: Context) {
        RefreshJob.schedule(context)
    }

    override fun onDisabled(context: Context) {
        // Only when no other widget still needs the refresh (Money, Glance and Arcade share it).
        val manager = AppWidgetManager.getInstance(context)
        val others = listOf(com.eldablos.crimson.money.MoneyWidget::class.java, CrimsonGlanceProvider::class.java, ArcadeWidgetProvider::class.java)
            .any { c -> runCatching { manager.getAppWidgetIds(android.content.ComponentName(context, c)).isNotEmpty() }.getOrDefault(false) }
        if (!others) RefreshJob.cancel(context)
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { manager.updateAppWidget(it, buildViews(context, frameSize(manager, it))) }
        RefreshJob.schedule(context)
        refreshInBackground(context)
    }

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ACTION_NOTHING -> Unit
            ACTION_REFRESH -> refreshInBackground(context)
            ACTION_PREV_MONTH -> changeMonth(context, DashboardStore.monthOffset(context) - 1)
            ACTION_NEXT_MONTH -> changeMonth(context, DashboardStore.monthOffset(context) + 1)
            ACTION_THIS_MONTH -> changeMonth(context, 0)
            ACTION_MUSIC_PREVIOUS -> NowPlaying.control(context, NowPlaying.Control.PREVIOUS)
            ACTION_MUSIC_PLAY_PAUSE -> NowPlaying.control(context, NowPlaying.Control.PLAY_PAUSE)
            ACTION_MUSIC_NEXT -> NowPlaying.control(context, NowPlaying.Control.NEXT)
            ACTION_MUSIC_SHUFFLE -> NowPlaying.control(context, NowPlaying.Control.SHUFFLE)
            ACTION_MUSIC_REPEAT -> NowPlaying.control(context, NowPlaying.Control.REPEAT)
            AlarmManager.ACTION_NEXT_ALARM_CLOCK_CHANGED -> refreshAll(context)
            else -> super.onReceive(context, intent)
        }
    }

    private fun changeMonth(context: Context, offset: Int) {
        DashboardStore.setMonthOffset(context, offset)
        refreshAll(context)
    }

    private fun refreshInBackground(context: Context) {
        val pending = goAsync()
        Thread {
            try {
                RefreshJob.refresh(context.applicationContext)
            } finally {
                pending.finish()
            }
        }.start()
    }

    /** Resized: the frame is drawn again to fit. */
    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: android.os.Bundle) =
        manager.updateAppWidget(id, buildViews(context, frameSize(manager, id)))

    companion object {
        private const val ACTION_NOTHING = "com.eldablos.crimson.NOTHING"
        private const val ACTION_REFRESH = "com.eldablos.crimson.REFRESH"
        private const val SAMSUNG_CLOCK = "com.sec.android.app.clockpackage"
        private const val SAMSUNG_CALENDAR = "com.samsung.android.calendar"
        const val GOOGLE_CALENDAR = "com.google.android.calendar"
        internal val WEATHER_APPS = listOf(
            "com.sec.android.daemonapp", "com.samsung.android.weather", "com.google.android.apps.weather",
        )
        private const val ACTION_PREV_MONTH = "com.eldablos.crimson.PREV_MONTH"
        private const val ACTION_NEXT_MONTH = "com.eldablos.crimson.NEXT_MONTH"
        private const val ACTION_THIS_MONTH = "com.eldablos.crimson.THIS_MONTH"
        private const val ACTION_MUSIC_PREVIOUS = "com.eldablos.crimson.MUSIC_PREVIOUS"
        private const val ACTION_MUSIC_PLAY_PAUSE = "com.eldablos.crimson.MUSIC_PLAY_PAUSE"
        private const val ACTION_MUSIC_NEXT = "com.eldablos.crimson.MUSIC_NEXT"
        private const val ACTION_MUSIC_SHUFFLE = "com.eldablos.crimson.MUSIC_SHUFFLE"
        private const val ACTION_MUSIC_REPEAT = "com.eldablos.crimson.MUSIC_REPEAT"
        private const val DAY_REQUEST_CODE_BASE = 100

        /** Redraws every Crimson widget: this one and the slim Glance widget. */
        fun refreshAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context) ?: return
            val ids = manager.getAppWidgetIds(ComponentName(context, CrimsonWidgetProvider::class.java))
            ids.forEach { manager.updateAppWidget(it, buildViews(context, frameSize(manager, it))) }
            CrimsonGlanceProvider.refresh(context, manager)
        }

        /** The widget's size for its frame; the launcher may not have said yet. */
        private fun frameSize(manager: AppWidgetManager, id: Int) = StripWidgetProvider.sizeDp(manager, id).let { if (it.second < 150f) it.first to 420f else it }

        private fun buildViews(context: Context, size: Pair<Float, Float>): RemoteViews {
            val views = RemoteViews(context.packageName, R.layout.widget_crimson)
            WidgetTheme.panel(context, views, R.id.widget_bg, size)
            // The launcher's theme: crimson pictures take its hue; calendar cells too.
            WidgetTheme.apply(
                context, views,
                images = intArrayOf(
                    R.id.theme_alarm_icon, R.id.weather_icon,
                    R.id.theme_steps_icon, R.id.music_queue, R.id.music_prev, R.id.music_play, R.id.music_next,
                ),
                backgrounds = intArrayOf(R.id.music_play, R.id.music_shuffle, R.id.music_repeat, R.id.month_prev, R.id.month_next, R.id.tile_left, R.id.tile_calendar, R.id.steps_row, R.id.tile_music, R.id.noise_button) +
                    IntArray(42) { viewId(context, "day_$it") },
                bars = intArrayOf(R.id.steps_bar),
            )
            val locale = Locale.getDefault()
            val is24h = DateFormat.is24HourFormat(context)
            val now = Format.now()

            views.setInt(R.id.widget_bg, "setImageAlpha", DashboardStore.opacity(context) * 255 / 100)

            // Taps on gaps do nothing, so a near-miss never opens this app.
            views.setOnClickPendingIntent(R.id.widget_root, broadcast(context, ACTION_NOTHING, 30))

            // Clock, alarm and date: the next of Crimson's alarms; tap for Crimson's alarms.
            views.setOnClickPendingIntent(R.id.clock_area, activity(context, 1, Intent(context, com.eldablos.crimson.alarm.AlarmsActivity::class.java)))
            val alarm = com.eldablos.crimson.alarm.Alarms.next(context)
            views.setTextViewText(
                R.id.alarm_text,
                if (alarm != null) Format.alarm(alarm.due(), now, is24h, locale) else "No alarm",
            )

            views.setTextColor(R.id.alarm_text, WidgetTheme.color(context, if (alarm != null) R.color.bone else R.color.dust))

            bindWeather(context, views)
            // A card made smaller keeps what matters: a shorter clock, and no hours ahead or key to the marks.
            val roomy = size.second >= SMALL
            views.setViewLayoutHeight(R.id.clock_time, if (roomy) 80f else 56f, TypedValue.COMPLEX_UNIT_DIP)
            if (roomy) bindHours(context, views, is24h, locale) else views.setViewVisibility(R.id.weather_hours, View.GONE)
            bindSteps(context, views, locale)
            bindCalendar(context, views, now.toLocalDate(), locale, size)
            bindMusic(context, views)
            bindNoise(context, views)
            return views
        }

        private fun bindWeather(context: Context, views: RemoteViews) {
            val place = DashboardStore.place(context)
            val weather = DashboardStore.weather(context)
            if (place == null) {
                views.setImageViewResource(R.id.weather_icon, R.drawable.ic_weather_cloud)
                views.setTextViewText(R.id.weather_temp, "--°")
                views.setTextViewText(R.id.weather_desc, "Tap to set your location")
                views.setTextViewText(R.id.weather_place, "")
                views.setOnClickPendingIntent(R.id.weather_row, activity(context, 3, com.eldablos.crimson.weather.PlaceActivity.intent(context)))
                return
            }
            val town = place.name.substringBefore(",")
            if (weather == null) {
                views.setImageViewResource(R.id.weather_icon, R.drawable.ic_weather_cloud)
                views.setTextViewText(R.id.weather_temp, "--°")
                views.setTextViewText(R.id.weather_desc, "Loading…")
                views.setTextViewText(R.id.weather_place, town)
            } else {
                val condition = Weather.describe(weather.code, weather.isDay)
                views.setImageViewResource(R.id.weather_icon, iconFor(condition.icon))
                views.setTextViewText(R.id.weather_temp, "${weather.temp}°")
                views.setTextViewText(R.id.weather_desc, condition.label)
                views.setTextViewText(R.id.weather_place, "↑${weather.high}° ↓${weather.low}° · $town")
            }
            // Tap for Crimson Weather (its Samsung button opens the phone's weather app).
            views.setOnClickPendingIntent(R.id.weather_row, activity(context, 4, Intent(context, com.eldablos.crimson.weather.WeatherActivity::class.java)))
        }

        /** The next few hours, three apart: time, sky and temperature. Hidden until there's a fresh forecast. */
        private fun bindHours(context: Context, views: RemoteViews, is24h: Boolean, locale: Locale) {
            val hours = if (DashboardStore.place(context) == null) emptyList() else Forecast.cached(context)?.let { f -> f.hours.filter { it.time.isAfter(java.time.LocalDateTime.now(f.zone)) } }.orEmpty().filterIndexed { i, _ -> i % 3 == 2 }.take(3)
            views.setViewVisibility(R.id.weather_hours, if (hours.size == 3) View.VISIBLE else View.GONE)
            hours.takeIf { it.size == 3 }?.forEachIndexed { i, h ->
                views.setTextViewText(viewId(context, "hour_time_$i"), h.time.format(DateTimeFormatter.ofPattern(if (is24h) "HH:mm" else "h a", locale)))
                views.setImageViewResource(viewId(context, "hour_icon_$i"), iconFor(Weather.describe(h.code, h.isDay).icon))
                views.setTextViewText(viewId(context, "hour_temp_$i"), "${h.temp}°")
            }
        }

        private fun bindSteps(context: Context, views: RemoteViews, locale: Locale) {
            if (!Steps.hasPermission(context)) {
                views.setTextViewText(R.id.steps_text, "Tap to add steps")
                views.setTextViewText(R.id.steps_goal, "")
                views.setProgressBar(R.id.steps_bar, 100, 0, false)
                views.setOnClickPendingIntent(R.id.steps_row, openApp(context, 5))
                return
            }
            val goal = DashboardStore.goal(context)
            val steps = DashboardStore.steps(context)
            views.setTextViewText(R.id.steps_text, if (steps == null) "-- steps" else "${Format.number(steps, locale)} steps")
            val percent = Format.stepsPercent(steps ?: 0, goal)
            views.setTextViewText(R.id.steps_goal, if ((steps ?: 0) >= goal) "Goal reached ✓" else "$percent% · ${Format.number(goal - (steps ?: 0), locale)} to go")
            views.setProgressBar(R.id.steps_bar, 100, percent, false)
            val health = context.packageManager.getLaunchIntentForPackage(Steps.SAMSUNG_HEALTH)
            views.setOnClickPendingIntent(R.id.steps_row, if (health != null) activity(context, 5, health) else openApp(context, 5))
        }

        /** The noise control button, while the earbuds are connected: says the mode it's in, and a tap goes to the next. */
        private fun bindNoise(context: Context, views: RemoteViews) {
            val show = Noise.show(context)
            views.setViewVisibility(R.id.noise_area, if (show) View.VISIBLE else View.GONE)
            if (!show) return
            // Only the ones in use: "L 82%  R 79%", with the case when it says.
            val b = Noise.battery(context).takeIf { Noise.allowed(context) }
            views.setViewVisibility(R.id.noise_battery, if (b != null) View.VISIBLE else View.GONE)
            views.setTextViewText(R.id.noise_battery, SpannableStringBuilder().apply {
                for ((what, level) in listOf("L" to b?.left, "R" to b?.right, "Case" to b?.case)) if (level != null) {
                    if (isNotEmpty()) append("   ")
                    append("$what ", ForegroundColorSpan(WidgetTheme.color(context, R.color.dust)), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                    append("$level%", ForegroundColorSpan(if (level <= 20) WidgetTheme.readable(WidgetTheme.color(SUNDAY)) else WidgetTheme.color(context, R.color.bone)), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                }
            })
            val mode = Noise.mode(context).takeIf { Noise.allowed(context) }
            views.setTextViewText(R.id.noise_button, if (mode == Noise.Mode.OFF) "ANC off" else mode?.label ?: "ANC")
            views.setContentDescription(R.id.noise_area, "Noise control: ${mode?.label ?: "not set yet"}. Tap to change.")
            views.setInt(R.id.noise_button, "setBackgroundResource", if (mode == null || mode == Noise.Mode.OFF) R.drawable.noise_off else R.drawable.noise_on)
            views.setOnClickPendingIntent(R.id.noise_area, if (!Noise.allowed(context)) activity(context, 41, Intent(context, AllowNoiseActivity::class.java))
                else PendingIntent.getForegroundService(context, 40, Intent(context, NoiseService::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        }

        /** The music row: the current track and controls, or a prompt to grant access or start Spotify. */
        private fun bindMusic(context: Context, views: RemoteViews) {
            views.setOnClickPendingIntent(R.id.music_prev, broadcast(context, ACTION_MUSIC_PREVIOUS, 60))
            views.setOnClickPendingIntent(R.id.music_play, broadcast(context, ACTION_MUSIC_PLAY_PAUSE, 61))
            views.setOnClickPendingIntent(R.id.music_next, broadcast(context, ACTION_MUSIC_NEXT, 62))
            views.setOnClickPendingIntent(R.id.music_shuffle, broadcast(context, ACTION_MUSIC_SHUFFLE, 64))
            views.setOnClickPendingIntent(R.id.music_repeat, broadcast(context, ACTION_MUSIC_REPEAT, 65))
            views.setOnClickPendingIntent(
                R.id.music_queue, activity(context, 66, Intent(context, QueueActivity::class.java)),
            )
            // Shuffle and repeat sit on a lit button when on; repeat shows a "1" when repeating one song.
            val on = WidgetTheme.color(context, R.color.bone)
            val off = WidgetTheme.text(context, R.color.dust)
            val shuffle = NowPlaying.shuffle(context)
            val repeat = NowPlaying.repeat(context)
            fun lit(id: Int, yes: Boolean) = views.setInt(id, "setBackgroundResource", if (yes) R.drawable.card_button else R.drawable.card_button_quiet)
            lit(R.id.music_shuffle, shuffle)
            lit(R.id.music_repeat, repeat != NowPlaying.Repeat.OFF)
            views.setInt(R.id.music_shuffle, "setColorFilter", if (shuffle) on else off)
            views.setImageViewResource(
                R.id.music_repeat,
                if (repeat == NowPlaying.Repeat.ONE) R.drawable.ic_music_repeat_one else R.drawable.ic_music_repeat,
            )
            views.setInt(R.id.music_repeat, "setColorFilter", if (repeat == NowPlaying.Repeat.OFF) off else on)

            if (!NowPlaying.hasAccess(context)) {
                views.setTextViewText(R.id.music_title, "Show what's playing")
                views.setTextViewText(R.id.music_artist, "Tap to allow in Crimson Widget")
                views.setImageViewResource(R.id.music_art, R.drawable.music_art_placeholder)
                views.setImageViewResource(R.id.music_play, R.drawable.ic_music_play)
                views.setOnClickPendingIntent(R.id.music_info, openApp(context, 63))
                return
            }

            val track = NowPlaying.read(context)
            val art = if (track != null) NowPlaying.art(context) else null
            if (art != null) views.setImageViewBitmap(R.id.music_art, art)
            else views.setImageViewResource(R.id.music_art, R.drawable.music_art_placeholder)
            views.setTextViewText(R.id.music_title, track?.title ?: "Nothing playing")
            views.setTextViewText(R.id.music_artist, track?.artist?.ifBlank { null } ?: if (track == null) "Tap play to start Spotify" else "")
            views.setImageViewResource(
                R.id.music_play,
                if (track?.playing == true) R.drawable.ic_music_pause else R.drawable.ic_music_play,
            )
            // Art and title open whichever app is playing, or Spotify.
            val app = track?.packageName?.let { launchIntent(context, it) } ?: launchIntent(context, NowPlaying.SPOTIFY)
            views.setOnClickPendingIntent(R.id.music_info, if (app != null) activity(context, 63, app) else broadcast(context, ACTION_NOTHING, 63))
        }

        private fun bindCalendar(context: Context, views: RemoteViews, today: LocalDate, locale: Locale, size: Pair<Float, Float>) {
            val month = YearMonth.from(today).plusMonths(DashboardStore.monthOffset(context).toLong())
            val firstDay = WeekFields.of(locale).firstDayOfWeek
            // Work is marked from the rota (not on days off), so its own calendar entries don't also get a dot.
            val events = CalendarMonth.eventDays(context, month, skip = com.eldablos.crimson.core.Shifts.eventIds(context).values.toSet())
            val work = com.eldablos.crimson.core.Holiday.working(context).keys
            val paydays = CalendarMonth.paydays(month, com.eldablos.crimson.core.Pay.setup(context))

            views.setTextViewText(
                R.id.month_title,
                month.format(DateTimeFormatter.ofPattern(if (month.year == today.year) "MMMM" else "MMMM yyyy", locale))
                    .uppercase(locale),
            )
            views.setOnClickPendingIntent(R.id.month_prev, broadcast(context, ACTION_PREV_MONTH, 20))
            views.setOnClickPendingIntent(R.id.month_next, broadcast(context, ACTION_NEXT_MONTH, 21))
            views.setViewVisibility(R.id.month_back, if (month == YearMonth.from(today)) View.GONE else View.VISIBLE)
            views.setTextColor(R.id.month_back, WidgetTheme.readable(WidgetTheme.color(SUNDAY)))
            views.setOnClickPendingIntent(R.id.month_area, broadcast(context, ACTION_THIS_MONTH, 22))

            CalendarMonth.weekdays(firstDay).forEachIndexed { i, dow ->
                val id = viewId(context, "dow_$i")
                views.setTextViewText(id, dow.getDisplayName(TextStyle.NARROW, locale))
                views.setTextColor(id, if (dow == DayOfWeek.SUNDAY) WidgetTheme.readable(WidgetTheme.color(SUNDAY)) else WidgetTheme.color(context, R.color.bone))
            }

            val cells = CalendarMonth.grid(month, firstDay)
            // As big as the card has room for: the days' tiles and numbers.
            val weeks = cells.chunked(7).count { w -> w.any { it != null } }
            val cell = minOf(((size.first - 32) * .6f - 16) / 7 - 3, (size.second - if (size.second >= SMALL) 322 else 302) / weeks - 2, 40f).coerceAtLeast(20f)
            cells.indices.forEach { i ->
                val id = viewId(context, "day_$i")
                views.setViewLayoutWidth(id, cell, TypedValue.COMPLEX_UNIT_DIP)
                views.setViewLayoutHeight(id, cell, TypedValue.COMPLEX_UNIT_DIP)
                views.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, (cell * .46f).coerceIn(12f, 17f))
            }
            // What the marks mean, for the ones this month has.
            val inMonth = cells.filterNotNull()
            views.setViewVisibility(R.id.calendar_key, if (size.second >= SMALL) View.VISIBLE else View.GONE)
            views.setTextViewText(R.id.calendar_key, SpannableStringBuilder().apply {
                fun key(on: Boolean, mark: String, color: Int, what: String) {
                    if (!on) return
                    if (isNotEmpty()) append("     ")
                    append(mark, ForegroundColorSpan(color), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE).append(" $what")
                }
                key(inMonth.any { it in work && it != today }, "■", WidgetTheme.color(0xFFC0243A.toInt()), "Work")
                key(inMonth.any { it in paydays }, "□", WidgetTheme.color(0xFFFFD27A.toInt()), "Payday")
                key(inMonth.any { it in events }, "•", WidgetTheme.color(context, R.color.bone), "Event")
            })
            for (week in 0 until 6) {
                // Rows share the height, so hiding an unused sixth row spreads the others out.
                val used = (0 until 7).any { cells[week * 7 + it] != null }
                views.setViewVisibility(viewId(context, "week_$week"), if (used) View.VISIBLE else View.GONE)
            }
            cells.forEachIndexed { i, date ->
                val id = viewId(context, "day_$i")
                if (date == null) {
                    views.setTextViewText(id, "")
                    views.setInt(id, "setBackgroundResource", R.drawable.day_none)
                    views.setOnClickPendingIntent(id, null)
                    return@forEachIndexed
                }
                val isToday = date == today
                val marks = listOfNotNull("today".takeIf { isToday }, "work".takeIf { date in work && !isToday }, "pay".takeIf { date in paydays }, "event".takeIf { date in events })
                views.setTextViewText(id, date.dayOfMonth.toString())
                views.setInt(id, "setBackgroundResource", if (marks.isEmpty()) R.drawable.day_none else dayMark(context, marks.joinToString("_")))
                views.setTextColor(id, when {
                    isToday -> 0xFFFFFFFF.toInt()
                    date.isBefore(today) -> WidgetTheme.color(context, R.color.dust)
                    date.dayOfWeek == DayOfWeek.SUNDAY && date !in work -> SUNDAY.let { WidgetTheme.readable(WidgetTheme.color(it)) }
                    else -> WidgetTheme.color(context, R.color.bone)
                })
                // Tap a day to open it in the calendar app.
                val noon = date.atTime(12, 0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
                views.setOnClickPendingIntent(id, openCalendar(context, DAY_REQUEST_CODE_BASE + i, noon))
            }
        }

        /** Below this height, in dp, the card leaves out the extras. */
        private const val SMALL = 500f

        /** Sundays, and the way back to today: bright enough to read over the glass. */
        private val SUNDAY = 0xFFFF5A6E.toInt()

        /** The picture behind a day: cal_ and its [marks], in the order today, work, pay, event. */
        private fun dayMark(context: Context, marks: String): Int = viewIds.getOrPut("cal_$marks") { context.resources.getIdentifier("cal_$marks", "drawable", context.packageName) }

        private val viewIds = java.util.concurrent.ConcurrentHashMap<String, Int>()

        private fun viewId(context: Context, name: String): Int =
            viewIds.getOrPut(name) { context.resources.getIdentifier(name, "id", context.packageName) }

        private fun broadcast(context: Context, action: String, requestCode: Int): PendingIntent =
            PendingIntent.getBroadcast(
                context, requestCode,
                Intent(context, CrimsonWidgetProvider::class.java).setAction(action),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )

        internal fun iconFor(icon: WeatherIcon) = when (icon) {
            WeatherIcon.SUN -> R.drawable.ic_weather_sun
            WeatherIcon.MOON -> R.drawable.ic_weather_moon
            WeatherIcon.CLOUD -> R.drawable.ic_weather_cloud
            WeatherIcon.FOG -> R.drawable.ic_weather_fog
            WeatherIcon.RAIN -> R.drawable.ic_weather_rain
            WeatherIcon.SNOW -> R.drawable.ic_weather_snow
            WeatherIcon.STORM -> R.drawable.ic_weather_storm
        }

        private fun calendarAt(millis: Long) = Intent(
            Intent.ACTION_VIEW,
            CalendarContract.CONTENT_URI.buildUpon().appendPath("time").appendPath(millis.toString()).build(),
        )

        /** The calendar app at [millis]: Google Calendar first, then Samsung's, then any. */
        private fun openCalendar(context: Context, requestCode: Int, millis: Long): PendingIntent = openOrNothing(
            context, requestCode,
            calendarAt(millis).setPackage(GOOGLE_CALENDAR),
            calendarAt(millis).setPackage(SAMSUNG_CALENDAR),
            calendarAt(millis),
            launchIntent(context, GOOGLE_CALENDAR),
            launchIntent(context, SAMSUNG_CALENDAR),
        )

        /** Opens the first of [intents] that some app can handle; otherwise the tap does nothing. */
        private fun openOrNothing(context: Context, requestCode: Int, vararg intents: Intent?): PendingIntent {
            val target = intents.firstOrNull { it != null && it.resolveActivity(context.packageManager) != null }
            return if (target != null) activity(context, requestCode, target)
            else broadcast(context, ACTION_NOTHING, requestCode)
        }

        /**
         * The launcher entry for one of [packages], or else for an app labelled [label] (or with it in its
         * package name). Matching by name copes with phones where the app's package differs.
         */
        private fun findApp(context: Context, packages: List<String>, label: String): Intent? {
            packages.firstNotNullOfOrNull { launchIntent(context, it) }?.let { return it }
            return findAppByLabel(context, label)
                ?: launcherApps(context).firstOrNull { it.activityInfo.packageName.contains(label, ignoreCase = true) }
                    ?.let { launcherIntent(it.activityInfo) }
        }

        /** The home-screen icon called exactly [label]. */
        private fun findAppByLabel(context: Context, label: String): Intent? {
            val pm = context.packageManager
            return launcherApps(context).firstOrNull { it.loadLabel(pm).toString().trim().equals(label, ignoreCase = true) }
                ?.let { launcherIntent(it.activityInfo) }
        }

        private fun launcherApps(context: Context): List<ResolveInfo> =
            context.packageManager
                .queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
                .filter { it.activityInfo.packageName != context.packageName }

        /** Starts an app the way the home screen does. */
        private fun launcherIntent(info: ActivityInfo): Intent =
            Intent(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_LAUNCHER)
                .setClassName(info.packageName, info.name)
                .addFlags(Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)

        internal fun launchIntent(context: Context, packageName: String): Intent? =
            context.packageManager.getLaunchIntentForPackage(packageName)

        private fun openApp(context: Context, requestCode: Int) =
            activity(context, requestCode, Intent(context, MainActivity::class.java))

        internal fun activity(context: Context, requestCode: Int, intent: Intent): PendingIntent =
            PendingIntent.getActivity(
                context, requestCode, intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
    }
}
