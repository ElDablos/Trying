package com.eldablos.blipkin

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.widget.RemoteViews
import org.json.JSONObject

/** Home-screen widget: how the pet is doing right now, read from the plan the game left behind. */
class PetWidget : AppWidgetProvider() {

    override fun onUpdate(c: Context, manager: AppWidgetManager, ids: IntArray) = ids.forEach { manager.updateAppWidget(it, draw(c)) }

    companion object {
        fun refresh(c: Context) {
            val m = AppWidgetManager.getInstance(c) ?: return
            val ids = m.getAppWidgetIds(ComponentName(c, PetWidget::class.java))
            if (ids.isNotEmpty()) m.updateAppWidget(ids, draw(c))
        }

        private val WANTS = mapOf("medicine" to "Feels poorly", "dark" to "Light, please!", "mess" to "Made a mess", "brat" to "In a strop", "toilet" to "Needs the loo",
            "food" to "Hungry", "sleep" to "Sleepy", "wash" to "Needs a bath", "play" to "Bored", "love" to "Misses you")

        private fun draw(c: Context): RemoteViews {
            val v = RemoteViews(c.packageName, R.layout.pet_widget)
            v.setOnClickPendingIntent(R.id.widget, Care.open(c))
            val plan = Care.plan(c)
            if (plan == null || !plan.optBoolean("alive")) {
                v.setTextViewText(R.id.name, c.getString(R.string.app_name))
                v.setTextViewText(R.id.mood, c.getString(R.string.widget_egg))
                v.setImageViewResource(R.id.pet, R.drawable.ic_egg)
                return v
            }
            val now = System.currentTimeMillis()
            val line = plan.optJSONArray("line")
            var at: JSONObject? = null
            if (line != null) for (i in 0 until line.length()) { val o = line.getJSONObject(i); if (at == null || o.getLong("at") <= now) at = o }
            val mood = at?.optString("m") ?: "okay"
            val want = at?.optString("w").orEmpty()
            val trip = plan.optLong("away")
            v.setTextViewText(R.id.name, plan.optString("name"))
            v.setTextViewText(R.id.mood, when {
                plan.optBoolean("sitter") -> "With the sitter"
                trip > now -> "Out exploring"
                trip > 0 -> "Home with a present!"
                want.isNotEmpty() -> WANTS[want] ?: mood
                mood == "asleep" -> "Fast asleep"
                mood == "gone" -> "Come quickly"
                else -> "Feeling $mood"
            })
            val face = when (mood) { "blissful", "happy" -> "good"; "glum", "miserable", "cross", "gone" -> "sad"; "sick" -> "sick"; "asleep" -> "asleep"; else -> "okay" }
            Care.picture(plan, if (want.isNotEmpty() && face == "good") "okay" else face)?.let { v.setImageViewBitmap(R.id.pet, it) }
            for ((id, key) in listOf(R.id.food to "f", R.id.energy to "e", R.id.`fun` to "j", R.id.love to "l")) v.setProgressBar(id, 100, at?.optInt(key, 50) ?: 50, false)
            return v
        }
    }
}
