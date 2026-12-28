package com.eldablos.crimson

import android.content.ComponentName
import android.content.Context

/**
 * The apps each App Strip widget holds, spot by spot. A null spot is a gap left empty on purpose. Every
 * strip on the home screen has its own list.
 */
object StripStore {
    /** Five pages of a full-width strip. */
    const val MAX_SPOTS = 30

    /** A full-width strip shows six apps; narrower ones show one per cell of width. */
    const val MAX_COLUMNS = 6
    const val MAX_NAME = 14

    private fun prefs(context: Context) = context.getSharedPreferences("strip", Context.MODE_PRIVATE)

    fun spots(context: Context, widgetId: Int): List<ComponentName?> =
        trim(
            prefs(context).getString("apps_$widgetId", null).orEmpty()
                .split('\n')
                .map { ComponentName.unflattenFromString(it) },
        )

    fun setSpots(context: Context, widgetId: Int, spots: List<ComponentName?>) {
        prefs(context).edit()
            .putString("apps_$widgetId", trim(spots).take(MAX_SPOTS).joinToString("\n") { it?.flattenToString().orEmpty() })
            .apply()
    }

    /** Puts [app] after the folder's last one (or in its first gap when it's full). False if there's no room at all. */
    @Synchronized
    fun add(context: Context, widgetId: Int, app: ComponentName): Boolean {
        val next = placed(spots(context, widgetId), app) ?: return false
        setSpots(context, widgetId, next)
        return true
    }

    /** [spots] with [app] added, unchanged if it's there already, or null when full. Pure. */
    fun <T : Any> placed(spots: List<T?>, app: T): List<T?>? = when {
        app in spots -> spots
        spots.size < MAX_SPOTS -> spots + app
        null in spots -> spots.toMutableList().also { it[it.indexOf(null)] = app }
        else -> null
    }

    /** [spots] in rows of [columns], with [plus] after the last one (in a row of its own if that's full) while there's room for more. Pure. */
    fun <T : Any> rows(spots: List<T?>, columns: Int, plus: T): List<List<T?>> {
        val kept = spots.dropLastWhile { it == null }
        val room = kept.isNotEmpty() && (kept.size < MAX_SPOTS || null in kept)
        return (if (room) kept + plus else kept).chunked(columns)
    }

    /** Takes [app] out of the folder; its spot stays empty, so the others don't shuffle along. */
    @Synchronized
    fun take(context: Context, widgetId: Int, app: ComponentName) =
        setSpots(context, widgetId, spots(context, widgetId).map { if (it == app) null else it })

    /** Drops the empty spots after the last app; gaps between apps stay. */
    fun trim(spots: List<ComponentName?>): List<ComponentName?> = spots.dropLastWhile { it == null }

    /** The strip's short name, shown as a tag on its top edge. Empty when it has none. */
    fun name(context: Context, widgetId: Int): String = prefs(context).getString("name_$widgetId", null).orEmpty()

    fun setName(context: Context, widgetId: Int, name: String) {
        prefs(context).edit().putString("name_$widgetId", name.trim().take(MAX_NAME).uppercase()).apply()
    }

    fun remove(context: Context, widgetId: Int) {
        prefs(context).edit().remove("apps_$widgetId").remove("name_$widgetId").apply()
    }
}
