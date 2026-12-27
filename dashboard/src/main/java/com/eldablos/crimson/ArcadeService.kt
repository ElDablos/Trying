package com.eldablos.crimson

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService

/** Feeds the Crimson Arcade's A–Z grid. */
class ArcadeService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory =
        GridFactory(applicationContext, intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID))
}

/**
 * Icons, glow colours and drawn cards for games. Kept between refreshes (up to a limit), so picking another
 * game redraws two cards rather than reading and drawing them all; [clear] when apps or the icon pack change.
 */
internal class GameLooks(private val context: Context) {
    private val pack = IconPack.load(context)

    init {
        val now = IconPack.stamp(context)
        synchronized(icons) { if (now != stamp) { clear(); stamp = now } }
    }

    fun icon(component: ComponentName): Bitmap? {
        val key = component.flattenToString()
        icons.get(key)?.let { return it }
        return pack.icon(context, component, ICON_PX)?.also { icons.put(key, it) }
    }

    fun accent(component: ComponentName): Int = accents.getOrPut(component) { Arcade.accent(icon(component)) }

    fun card(game: Arcade.Game, wPx: Int, hPx: Int, selected: Boolean, letter: Char?): Bitmap {
        val new = Arcade.isNew(game)
        val key = "${game.component.flattenToString()}|$wPx|$hPx|$selected|$new|$letter|${game.label}"
        cards.get(key)?.let { return it }
        return Arcade.cardBitmap(icon(game.component), accent(game.component), game.label, wPx, hPx, selected, new, letter).also { cards.put(key, it) }
    }

    companion object {
        const val ICON_PX = 192
        private var stamp = -1L

        private class Bitmaps(bytes: Int) : android.util.LruCache<String, Bitmap>(bytes) {
            override fun sizeOf(key: String, value: Bitmap) = value.byteCount
        }

        private val icons = Bitmaps(10 shl 20)
        private val cards = Bitmaps(16 shl 20)
        private val accents = java.util.concurrent.ConcurrentHashMap<ComponentName, Int>()

        fun clear() {
            icons.evictAll()
            cards.evictAll()
            accents.clear()
        }
    }
}

/** Every game A–Z, five (or fewer) to a row, with the selected one lit up. */
private class GridFactory(private val context: Context, private val widgetId: Int) : RemoteViewsService.RemoteViewsFactory {
    private class Cell(val game: Arcade.Game, val card: Bitmap)

    private var rows: List<List<Cell>> = emptyList()
    private var columns = MAX_COLUMNS

    override fun onCreate() {}

    override fun onDataSetChanged() {
        val manager = AppWidgetManager.getInstance(context)
        val (widthDp, _) = StripWidgetProvider.trueSizeDp(context, manager, widgetId)
        columns = ArcadeWidgetProvider.columns(widthDp)
        val slotDp = (widthDp - 2 * ArcadeWidgetProvider.PADDING_DP - ArcadeWidgetProvider.RAIL_DP) / columns
        // Cards: the slot's width less a little gap, a touch taller than wide.
        val iconDp = slotDp - 6f
        val cardHDp = iconDp * 1.04f
        val scale = minOf(context.resources.displayMetrics.density, 2.5f)
        val looks = GameLooks(context)
        val games = Arcade.games(context)
        val stats = Arcade.playStats(context, games)
        val selected = ArcadeWidgetProvider.selected(
            context, widgetId, games, Arcade.recommended(games, stats, ArcadeWidgetProvider.RECOMMENDED),
        )
        var letter: Char? = null
        rows = games.map { game ->
            val first = game.letter != letter
            letter = game.letter
            Cell(game, looks.card(game, (iconDp * scale).toInt(), (cardHDp * scale).toInt(), game.component == selected?.component, if (first) game.letter else null))
        }.chunked(columns)
    }

    override fun onDestroy() {}

    override fun getCount() = rows.size

    override fun getViewAt(position: Int): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.item_arcade_row)
        WidgetTheme.apply(context, views, backgrounds = TAGS)
        val cells = rows.getOrNull(position).orEmpty()
        SLOTS.forEachIndexed { i, slot ->
            if (i >= columns) {
                views.setViewVisibility(slot.frame, View.GONE)
                return@forEachIndexed
            }
            val cell = cells.getOrNull(i)
            if (cell == null) {
                views.setViewVisibility(slot.frame, View.INVISIBLE)
                return@forEachIndexed
            }
            views.setViewVisibility(slot.frame, View.VISIBLE)
            // The layout stretches the card to its share of the row, whatever size the phone says the widget is.
            views.setImageViewBitmap(slot.icon, cell.card)
            // The card carries the name, letter and NEW badge itself.
            views.setViewVisibility(slot.name, View.GONE)
            views.setViewVisibility(slot.tag, View.GONE)
            views.setViewVisibility(slot.new, View.GONE)
            views.setOnClickFillInIntent(
                slot.frame,
                Intent().putExtra(ArcadeWidgetProvider.EXTRA_COMPONENT, cell.game.component.flattenToString()),
            )
        }
        return views
    }

    override fun getLoadingView(): RemoteViews? = null

    override fun getViewTypeCount() = 1

    override fun getItemId(position: Int) = position.toLong()

    override fun hasStableIds() = true

    private class Slot(val frame: Int, val icon: Int, val name: Int, val tag: Int, val new: Int)

    companion object {
        private const val MAX_COLUMNS = 5

        private val SLOTS = listOf(
            Slot(R.id.arcade_slot_1, R.id.arcade_icon_1, R.id.arcade_name_1, R.id.arcade_tag_1, R.id.arcade_new_1),
            Slot(R.id.arcade_slot_2, R.id.arcade_icon_2, R.id.arcade_name_2, R.id.arcade_tag_2, R.id.arcade_new_2),
            Slot(R.id.arcade_slot_3, R.id.arcade_icon_3, R.id.arcade_name_3, R.id.arcade_tag_3, R.id.arcade_new_3),
            Slot(R.id.arcade_slot_4, R.id.arcade_icon_4, R.id.arcade_name_4, R.id.arcade_tag_4, R.id.arcade_new_4),
            Slot(R.id.arcade_slot_5, R.id.arcade_icon_5, R.id.arcade_name_5, R.id.arcade_tag_5, R.id.arcade_new_5),
        )

        /** The tags under each game, which follow the theme. */
        private val TAGS = SLOTS.flatMap { listOf(it.tag, it.new) }.toIntArray()
    }
}
