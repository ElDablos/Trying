package com.eldablos.crimson.assistant

import android.Manifest
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.AlarmClock
import android.provider.CalendarContract
import android.provider.ContactsContract
import com.eldablos.crimson.DashboardStore
import com.eldablos.crimson.Forecast
import com.eldablos.crimson.NewApps
import com.eldablos.crimson.OpenAppActivity
import com.eldablos.crimson.StripStore
import com.eldablos.crimson.StripWidgetProvider
import com.eldablos.crimson.Weather
import com.eldablos.crimson.alarm.Alarms
import com.eldablos.crimson.core.DocText
import com.eldablos.crimson.core.Budget
import com.eldablos.crimson.core.Documents
import com.eldablos.crimson.core.Files
import com.eldablos.crimson.core.Holiday
import com.eldablos.crimson.core.Kitchen
import com.eldablos.crimson.core.Lists
import com.eldablos.crimson.core.Memory
import com.eldablos.crimson.core.Pay
import com.eldablos.crimson.core.Plates
import com.eldablos.crimson.weather.Where
import com.eldablos.crimson.core.Receipts
import com.eldablos.crimson.core.Savings
import com.eldablos.crimson.core.Payslips
import com.eldablos.crimson.core.Shifts
import com.eldablos.crimson.core.Spending
import com.eldablos.crimson.core.Travel
import com.eldablos.crimson.core.Uni
import com.eldablos.crimson.core.Work
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

/**
 * Something to show under a reply: a title, a big figure, rows, little chips (alarm times), a note line, and
 * buttons. Plain data, so chats can be saved.
 */
class Card(val title: String, val big: String? = null, val rows: List<Row> = emptyList(), val actions: List<Act> = emptyList(), val good: Boolean = false,
           val chips: List<String> = emptyList(), val note: String? = null) {
    class Row(val left: String, val right: String = "", val act: Act? = null)

    fun json(): JSONObject = JSONObject().put("title", title).put("big", big ?: "").put("good", good).put("chips", JSONArray(chips)).put("note", note ?: "")
        .put("rows", JSONArray().also { a -> rows.forEach { a.put(JSONObject().put("l", it.left).put("r", it.right).put("a", it.act?.json() ?: JSONObject.NULL)) } })
        .put("actions", JSONArray().also { a -> actions.forEach { a.put(it.json()) } })

    companion object {
        fun from(o: JSONObject): Card = Card(o.optString("title"), o.optString("big").takeIf { it.isNotEmpty() },
            (o.optJSONArray("rows") ?: JSONArray()).let { a -> (0 until a.length()).map { a.getJSONObject(it) }.map { Row(it.optString("l"), it.optString("r"), it.optJSONObject("a")?.let { x -> Act.from(x) }) } },
            (o.optJSONArray("actions") ?: JSONArray()).let { a -> (0 until a.length()).map { Act.from(a.getJSONObject(it)) } }, o.optBoolean("good"),
            (o.optJSONArray("chips") ?: JSONArray()).let { a -> (0 until a.length()).map { a.optString(it) } }, o.optString("note").takeIf { it.isNotEmpty() })
    }
}

/**
 * A button: what it's called and what it does. Kinds: "say" (sends [data] as your next message), "view" and
 * "share" (a file: "uri|mime"), "url", "alarms" (the Clock's alarm list), "intent" (a settings page by action),
 * "undo" (takes back what a tool just did: [data] is the undo's number).
 */
class Act(val label: String, val kind: String, val data: String = "") {
    fun json(): JSONObject = JSONObject().put("label", label).put("kind", kind).put("data", data)

    companion object {
        fun from(o: JSONObject) = Act(o.optString("label"), o.optString("kind"), o.optString("data"))
    }
}

/**
 * Everything the assistant can do, as tools Gemini (or the on-phone model) calls by name. Each one is ordinary
 * app code: the model decides what's wanted and fills in the details, the code does it. Sums (pay, tax,
 * dates, alarm times) are always worked out here, never by the model.
 */
/**
 * [activity] is any Context (the app's, while Jarvis works in the background): screens are opened as new tasks.
 */
class Tools(private val activity: android.content.Context, private val host: Host) {
    interface Host {
        /** Asks you yes or no before something that removes or overwrites; blocks until you answer. */
        fun confirm(question: String): Boolean
        fun requestPermission(vararg permissions: String)
        /** The files attached to the conversation so far (newest last). */
        fun attachments(): List<DocText.Picked>
    }

    class Out(val json: JSONObject, val card: Card? = null, val said: String = "")

    companion object {
        /** What the last few tools did, ready to be taken back: number to "undo it, and say what happened". */
        private val undos = java.util.concurrent.ConcurrentHashMap<String, () -> String>()
        /** The photos of the last receipt read. */
        @Volatile private var scanned: List<DocText.Picked> = emptyList()
        private val nextUndo = java.util.concurrent.atomic.AtomicInteger(1)

        fun undo(id: String): String = undos.remove(id)?.let { runCatching { it() }.getOrElse { "I couldn't undo that." } } ?: "That can't be undone any more."
    }

    private fun undoable(action: () -> String): Act {
        val id = nextUndo.getAndIncrement().toString()
        undos[id] = action
        return Act("Undo", "undo", id)
    }
    class Tool(val name: String, val description: String, val params: JSONObject, val run: (JSONObject) -> Out)

    private val zone: ZoneId get() = ZoneId.systemDefault()
    private val hm = DateTimeFormatter.ofPattern("HH:mm")
    private val dayFmt = DateTimeFormatter.ofPattern("EEE d MMM", Locale.getDefault())
    private var found: List<Files.Found> = emptyList()

    // --- Building blocks ---

    private fun str(desc: String) = JSONObject().put("type", "STRING").put("description", desc)
    private fun int(desc: String) = JSONObject().put("type", "INTEGER").put("description", desc)
    private fun num(desc: String) = JSONObject().put("type", "NUMBER").put("description", desc)
    private fun bool(desc: String) = JSONObject().put("type", "BOOLEAN").put("description", desc)
    private fun choice(desc: String, vararg options: String) = str(desc).put("enum", JSONArray(options.toList()))
    private fun list(desc: String, items: JSONObject) = JSONObject().put("type", "ARRAY").put("description", desc).put("items", items)
    private fun obj(vararg props: Pair<String, JSONObject>, required: List<String> = emptyList()): JSONObject {
        val p = JSONObject()
        props.forEach { p.put(it.first, it.second) }
        return JSONObject().put("type", "OBJECT").put("properties", p).also { if (required.isNotEmpty()) it.put("required", JSONArray(required)) }
    }

    private fun ok(vararg pairs: Pair<String, Any?>) = JSONObject().also { o -> pairs.forEach { o.put(it.first, it.second ?: JSONObject.NULL) } }
    private fun fail(why: String) = Out(JSONObject().put("error", why), said = why)
    private fun date(s: String?): LocalDate? = s?.trim()?.take(10)?.let { runCatching { LocalDate.parse(it) }.getOrNull() }
    private fun time(s: String?): LocalTime? = s?.trim()?.let { t ->
        runCatching { LocalTime.parse(if (Regex("^\\d:\\d\\d$").matches(t)) "0$t" else t.take(5)) }.getOrNull()
    }
    private fun JSONObject.s(key: String): String? = if (isNull(key)) null else optString(key).takeIf { it.isNotBlank() }
    private fun money(v: Double) = Pay.money(Math.round(v * 100) / 100.0)
    private fun pounds(v: Double) = Pay.money(Math.round(v).toDouble())
    private fun dayName(d: LocalDate): String = when (d) {
        LocalDate.now() -> "today"
        LocalDate.now().plusDays(1) -> "tomorrow"
        else -> d.format(dayFmt)
    }
    private fun start(intent: Intent): Boolean = try {
        activity.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
    } catch (e: Exception) {
        false
    }

    private fun slipJson(s: Pay.Slip) = ok("from_real_payslip" to s.actual, "hours" to Math.round(s.hours * 10) / 10.0, "basic" to s.basic, (if (s.actual) "tronc" else "tronc_estimate") to s.tronc,
        "bonus" to s.bonus.takeIf { it > 0 }, "holiday_pay" to s.holiday.takeIf { it > 0 }, "before_tax" to Math.round(s.gross * 100) / 100.0, "tax" to s.tax, "national_insurance" to s.ni, "pension" to s.pension,
        "student_loan" to s.studentLoan.takeIf { it > 0 }, "advance_and_other_deductions" to s.other.takeIf { it > 0 }, "take_home" to Math.round(s.net * 100) / 100.0)

    private fun slipRows(s: Pay.Slip) = listOfNotNull(
        Card.Row("Basic · ${"%.1f".format(Locale.ROOT, s.hours).removeSuffix(".0")}h", money(s.basic)),
        Card.Row(if (s.actual) "TRONC" else "TRONC (estimate)", money(s.tronc)),
        s.holiday.takeIf { it > 0 }?.let { Card.Row(if (s.actual) "Holiday pay" else "Holiday pay (from payslips)", money(it)) },
        s.bonus.takeIf { it > 0 }?.let { Card.Row("Bonus", money(it)) },
        Card.Row("Before tax", money(s.gross)), Card.Row("Tax", "−" + money(s.tax)), Card.Row("National Insurance", "−" + money(s.ni)), Card.Row("Pension", "−" + money(s.pension)),
        s.studentLoan.takeIf { it > 0 }?.let { Card.Row("Student loan", "−" + money(it)) },
        s.other.takeIf { it > 0 }?.let { Card.Row("Advance & other", "−" + money(it)) },
    )

    // --- Food ---

    /** The files sent with the message being answered (the tools otherwise see every file of the chat). */
    var fresh: List<DocText.Picked> = emptyList()

    private fun kc(v: Int) = "%,d".format(Locale.UK, v)

    /** "1,250 of 2,900 kcal today, 1,650 to go." */
    private fun dayLine(r: JSONObject?): String {
        val e = r?.optJSONObject("eaten")?.optInt("kcal") ?: return ""
        val g = r.optJSONObject("goal")?.optInt("kcal") ?: return "${kc(e)} kcal so far today."
        return if (e >= g) "That's ${kc(e)} of ${kc(g)} kcal: today's goal is done." else "${kc(e)} of ${kc(g)} kcal today, ${kc(g - e)} to go."
    }

    private fun nextLine(r: JSONObject?): String? = r?.optJSONObject("next")?.let { n -> n.optJSONArray("ideas")?.optJSONObject(0)?.let { i -> "${n.optString("meal")}: ${i.optString("name")}, ${kc(i.optInt("kcal"))} kcal" } }

    private fun bar(r: JSONObject?): String? = r?.optJSONObject("goal")?.let { g -> "${kc(r.optJSONObject("eaten")?.optInt("kcal") ?: 0)} / ${kc(g.optInt("kcal"))} kcal" }

    /** What the model needs of the report: the shelf's codes are only for receipts. */
    private fun brief(r: JSONObject?): JSONObject? = r?.let { JSONObject(it.toString()).apply { remove("shelf") } }

    private fun kitchenUndo(id: String, what: String) = undoable {
        val a = Kitchen.send(activity, JSONObject().put("id", Kitchen.id("u")).put("type", "undo").put("of", id))
        a.error ?: (what + if (a.later) " Kitchen will catch up when you open it." else " " + dayLine(a.report))
    }

    private val later = "Kitchen didn't wake up in time, so it's waiting there and goes in when you open it."

    private fun foodCard(title: String, r: JSONObject?, rows: List<Card.Row>, acts: List<Act>): Card {
        val p = r?.optJSONObject("goal")?.let { g -> "Protein ${r.optJSONObject("eaten")?.optInt("protein")} of ${g.optInt("protein")} g" }
        return Card(title, bar(r), rows, acts, good = true, note = listOfNotNull(p, nextLine(r)?.let { "Next, $it" }).joinToString(" · ").ifBlank { null })
    }

    private fun foodRow(o: JSONObject) = o.optString("name") + (o.optInt("grams").takeIf { it > 0 }?.let { " · $it g" } ?: "")

    /** Sends what was eaten to Kitchen and shows it. From a photo there's the [dish] it looked like and the [doubt] about it. */
    private fun logFood(a: JSONObject, dish: String? = null, doubt: String? = null, portions: Double = 1.0): Out {
        val id = Kitchen.id("f")
        val e = JSONObject().put("id", id).put("type", "food").put("at", System.currentTimeMillis()).put("items", Plates.multiply(a.optJSONArray("items") ?: JSONArray(), portions)).put("planned", a.optJSONArray("planned") ?: JSONArray())
        a.s("meal")?.let { e.put("meal", it) }
        val d = date(a.s("date"))
        d?.let { e.put("date", it.toString()) }
        val k = Kitchen.send(activity, e)
        k.error?.let { return fail(it) }
        if (k.later) return Out(ok("saved" to true, "note" to later), said = "Noted. $later")
        val r = k.result(id) ?: return fail("Kitchen didn't take that in.")
        r.s("error")?.let { return fail(it) }
        val items = r.optJSONArray("items")?.let { x -> (0 until x.length()).map { x.getJSONObject(it) } } ?: emptyList()
        val ticked = r.optJSONArray("ticked")?.let { x -> (0 until x.length()).map { x.optString(it) } } ?: emptyList()
        val used = r.optJSONArray("used")?.let { x -> (0 until x.length()).map { x.optString(it).lowercase() }.distinct() } ?: emptyList()
        val other = d != null && d != LocalDate.now()
        val many = Math.abs(portions - 1) > .01
        if (!other && items.isNotEmpty()) Plates.remember(activity, Plates.Last(dish ?: items.joinToString(", ") { it.optString("name") }, Plates.multiply(JSONArray(items.map { i ->
            // Kitchen's answer leaves out the carbs and fat, and checks the calories against them: put them back
            val sent = a.optJSONArray("items")?.let { x -> (0 until x.length()).mapNotNull { x.optJSONObject(it) }.firstOrNull { it.optString("name").trim().equals(i.optString("name"), true) } }
            JSONObject(i.toString()).apply { for (k in listOf("carbs", "fat", "pieces")) sent?.optDouble(k)?.takeIf { !it.isNaN() }?.let { put(k, it * portions) } }
        }), 1 / portions), a.s("meal")))
        val said = listOfNotNull(
            "${ticked.joinToString(" and ")} ticked off.".takeIf { ticked.isNotEmpty() },
            "Logged ${dish?.replaceFirstChar { it.lowercase() } ?: items.joinToString(", ") { it.optString("name").lowercase() }}${if (many) " " + Plates.count(portions) else ""}: ${kc(r.optInt("kcal"))} kcal${if (many) " (${kc(Math.round(r.optInt("kcal") / portions).toInt())} each)" else ""}${if (other) " for ${dayName(d!!)}" else ""}.".takeIf { items.isNotEmpty() },
            dayLine(k.report).takeIf { !other && it.isNotEmpty() },
            "Open Crimson Kitchen once to set your goal.".takeIf { k.report?.optBoolean("setup", true) == false },
        ).joinToString(" ")
        return Out(ok("logged" to r, "dish" to dish, "portions_counted" to portions, "estimate" to doubt, "day_now" to brief(k.report)), foodCard("✓ Logged" + (if (many) " ×${Plates.num(portions)}" else "") + if (other) " for ${dayName(d!!)}" else "", k.report.takeIf { !other },
            ticked.map { Card.Row(it, "as planned") } + items.map { Card.Row(foodRow(it), "${kc(it.optInt("kcal"))} kcal") } + (if (used.isEmpty()) emptyList() else listOf(Card.Row("Taken from your kitchen", used.joinToString(", ")))),
            listOf(kitchenUndo(id, "Taken back out."))).let { c -> if (doubt == null) c else Card(c.title, c.big, c.rows, c.actions, good = true, note = listOfNotNull(dish?.let { it + if (many) ", counted ${Plates.count(portions)}" else "" }, doubt, c.note).joinToString("\n")) }, said)
    }

    private fun scan(a: JSONObject): Out {
        // "Add it again" means the same photos as last time
        val files = fresh.ifEmpty { if (a.optBoolean("again")) scanned.filter { it.file.exists() } else emptyList() }.ifEmpty { host.attachments().takeLast(1) }
        scanned = files
        val photos = files.flatMap { f -> if (f.isPdf) DocText.pdfPages(activity, f, 3).map { it.readBytes() } else listOf(f.file.readBytes()) }
        if (photos.isEmpty()) return fail("Attach a photo of the receipt first: tap the camera.")
        val report = Kitchen.report(activity)
        val read = Receipts.read(activity, photos, report.report?.optJSONObject("shelf"))
        read.error?.let { return fail(it) }
        val (old, new) = read.receipts.partition { Receipts.seen(activity, it) && !a.optBoolean("again") }
        if (new.isEmpty()) return Out(ok("already_logged" to true, "shop" to old.first().optString("shop"), "total" to money(old.first().getDouble("gbp"))), said = "That ${old.first().optString("shop")} receipt (${money(old.first().getDouble("gbp"))}) is already in, so I haven't counted it twice. Say \"add it again\" if it's a different one.")
        val spent = new.map { it to Receipts.log(activity, it) }
        // Only food and eating out are the kitchen's business
        val events = new.filter { it.optDouble("foodGbp") > 0 }.map { Receipts.event(Kitchen.id("r"), it) }
        val k = if (events.isEmpty()) null else Kitchen.send(activity, *events.toTypedArray())
        val stocked = events.flatMap { e -> k?.result(e.getString("id"))?.optJSONArray("stocked")?.let { s -> (0 until s.length()).map { s.optString(it) } } ?: emptyList() }
        val undo = undoable {
            spent.forEach { (r, i) -> Receipts.unlog(activity, r, i) }
            if (events.isNotEmpty() && k?.error == null) Kitchen.send(activity, *events.map { JSONObject().put("id", Kitchen.id("u")).put("type", "undo").put("of", it.getString("id")) }.toTypedArray())
            "Took that receipt back out, money and food."
        }
        val rows = new.flatMap { r -> val x = r.getJSONArray("items"); (0 until x.length()).map { x.getJSONObject(it) }.map { i ->
            Card.Row(i.optString("name") + (if (i.optInt("count") > 1) " x${i.optInt("count")}" else "") + (i.optString("original").takeIf { it.isNotEmpty() && r.optString("currency") != "GBP" }?.let { "\n$it" } ?: ""), money(i.optDouble("gbp"))) } }
        val total = new.sumOf { it.getDouble("gbp") }
        val shops = new.map { it.optString("shop") }.filter { it.isNotBlank() }.distinct().joinToString(" and ").ifEmpty { "Receipt" }
        val notes = new.map { it.optString("was") }.filter { it.isNotEmpty() } + new.map { it.optString("warn") }.filter { it.isNotEmpty() }
        val dates = new.map { it.optString("date") }.distinct().singleOrNull()?.let { date(it) }?.takeIf { it != LocalDate.now() }?.let { " · ${it.format(dayFmt)}" } ?: ""
        val kitchen = when {
            k == null -> ""
            k.error != null -> " It's in your spending, but not your kitchen: ${k.error}"
            k.later -> " $later"
            stocked.isNotEmpty() -> " ${stocked.size} ${if (stocked.size == 1) "thing is" else "things are"} in your kitchen."
            else -> " Tell me what you ate and I'll count it.".takeIf { new.any { it.optBoolean("out") } } ?: ""
        }
        val warn = new.map { it.optString("warn") }.filter { it.isNotEmpty() }.joinToString(" ")
        return Out(ok("logged" to JSONArray(new.map { r -> ok("shop" to r.optString("shop"), "date" to r.optString("date"), "paid" to "${Receipts.sign(r.optString("currency"))}${r.optDouble("total")}", "in_pounds" to money(r.getDouble("gbp")), "food_part" to money(r.optDouble("foodGbp")),
            "items" to JSONArray((0 until r.getJSONArray("items").length()).map { r.getJSONArray("items").getJSONObject(it).let { i -> "${i.optString("name")} ${money(i.optDouble("gbp"))}" } })) }), "put_in_kitchen" to JSONArray(stocked), "already_logged" to old.size.takeIf { it > 0 }, "note" to warn.ifEmpty { null }),
            Card("✓ $shops$dates", money(total), rows.take(40), listOf(undo), good = true, note = notes.joinToString(" · ").ifBlank { null }),
            "Logged ${money(total)} at $shops${new.firstOrNull { it.optString("currency") != "GBP" }?.takeIf { new.size == 1 }?.let { " (${Receipts.sign(it.optString("currency"))}${"%.2f".format(Locale.ROOT, it.optDouble("total"))})" } ?: ""}.$kitchen${if (warn.isEmpty()) "" else " $warn"}")
    }

    // --- The tools ---

    val all: List<Tool> = listOf(
        Tool("get_shifts", "The user's work shifts (planned times, and the times actually worked where clocked) and uni sessions between two dates. Defaults to today and the next 14 days.",
            obj("from" to str("First date, YYYY-MM-DD"), "to" to str("Last date, YYYY-MM-DD"))) { a ->
            val from = date(a.s("from")) ?: LocalDate.now()
            val to = (date(a.s("to")) ?: from.plusDays(14)).coerceAtMost(from.plusDays(120))
            val planned = Shifts.all(activity)
            val actual = Shifts.actual(activity)
            val out = JSONArray()
            var d = from
            while (!d.isAfter(to)) {
                val s = planned[d]
                val u = Uni.on(activity, d)
                if (s != null || u != null) out.put(ok("date" to d.toString(), "weekday" to d.dayOfWeek.name.lowercase(), "shift" to s?.let { "${it.start.format(hm)}-${it.end.format(hm)}" },
                    "hours" to s?.let { it.minutes / 60.0 }, "worked" to actual[d]?.let { "${it.start.format(hm)}-${it.end.format(hm)}" }, "uni" to u?.times()))
                d = d.plusDays(1)
            }
            Out(ok("days" to out, "clocked_in_since" to Shifts.clockedIn(activity)?.toString(), "note" to "Days not listed have no shift."))
        },

        Tool("set_shifts", "Adds, changes, moves or removes work shifts (one per day); saved to their calendar, Money widget and work alarms at once. 'I'm working Saturday 7 till 6': date, start, end. A change to a shift they already have needs only what's different: 'I finish at 6 on Monday' is date and end; the rest stays. Day off or cancelled: days_off. Move a shift: moved_from, plus the new date. " +
            "Rota screenshot (Nory and the like): the scheduled times of each row go in start/end; a second, smaller time under it with a green tick is when they actually clocked in and out, which goes in worked_start/worked_end; rows marked day off go in days_off.",
            obj("shifts" to list("The shifts to set", obj("date" to str("YYYY-MM-DD"), "start" to str("Start, HH:MM 24-hour (leave out to keep the one they have)"), "end" to str("End, HH:MM 24-hour (leave out to keep the one they have)"),
                "moved_from" to str("The day it moves from, YYYY-MM-DD, when moving a shift"),
                "worked_start" to str("Actually clocked in, HH:MM (only if shown)"), "worked_end" to str("Actually clocked out, HH:MM (only if shown)"),
                "name" to str("Optional name like Office"), required = listOf("date"))),
                "days_off" to list("Dates shown as a day off, YYYY-MM-DD: any shift on them is removed", str("A date")))) { a ->
            val arr = a.optJSONArray("shifts") ?: JSONArray()
            val before = Shifts.all(activity)
            val set = ArrayList<Pair<LocalDate, Shifts.Shift>>()
            val moved = HashMap<LocalDate, LocalDate>()
            val worked = HashMap<LocalDate, Shifts.Shift>()
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val d = date(o.s("date")) ?: return@Tool fail("I couldn't read the date \"${o.s("date")}\".")
                val from = o.s("moved_from")?.let { date(it) ?: return@Tool fail("I couldn't read the date \"$it\".") }?.takeIf { it != d }
                if (from != null && before[from] == null) return@Tool fail("There's no shift on ${from.format(dayFmt)} to move.")
                // Only what's different has to be said: the rest stays as it was.
                val was = before[from ?: d]
                if (o.s("start") != null && time(o.s("start")) == null || o.s("end") != null && time(o.s("end")) == null) return@Tool fail("I couldn't read the times for ${d.format(dayFmt)}.")
                val st = time(o.s("start")) ?: was?.start ?: return@Tool fail("There's no shift on ${d.format(dayFmt)} yet, so I need a start and a finish.")
                val en = time(o.s("end")) ?: was?.end ?: return@Tool fail("There's no shift on ${d.format(dayFmt)} yet, so I need a start and a finish.")
                if (st == en) return@Tool fail("That shift would start and finish at the same time.")
                if (from != null) moved[d] = from
                val name = (o.s("name") ?: was?.name ?: "SHIFT").uppercase().take(20)
                set += d to Shifts.Shift(st, en, name)
                val ws = time(o.s("worked_start"))
                val we = time(o.s("worked_end"))
                if (ws != null && we != null) worked[d] = Shifts.Shift(ws, we, name)
            }
            val off = (a.optJSONArray("days_off")?.let { o -> (0 until o.length()).mapNotNull { date(o.optString(it)) } }.orEmpty() + moved.values).distinct().filter { d -> set.none { it.first == d } }
            if (set.isEmpty() && off.isEmpty()) return@Tool fail("No shifts given.")
            // One day's shift gone and the same one on another: that's a move, and is called one.
            if (set.size == 1 && moved.isEmpty() && off.size == 1) set[0].let { (d, x) -> before[off[0]]?.let { w -> if (before[d] == null && w.start == x.start && w.end == x.end) moved[d] = off[0] } }
            // Already how it is: said plainly, with nothing written.
            if (set.isEmpty() && off.none { before[it] != null }) return@Tool Out(ok("removed" to 0, "note" to "There were no shifts on those dates."),
                said = if (off.size == 1) "You've no shift on ${off[0].format(dayFmt)}, so you're off already." else "There were no shifts on those days, so you're off already.")
            val beforeWorked = Shifts.actual(activity)
            set.forEach { (d, s) -> Shifts.set(activity, d, s) }
            worked.forEach { (d, s) -> Shifts.setActual(activity, d, s) }
            off.forEach { Shifts.set(activity, it, null); Shifts.setActual(activity, it, null) }
            val touched = set.map { it.first } + off
            val undo = undoable {
                touched.forEach { d -> Shifts.set(activity, d, before[d]); Shifts.setActual(activity, d, beforeWorked[d]) }
                Work.changed(activity)
                "Put your shifts back as they were."
            }
            Work.changed(activity)
            // Written now, and checked, so "in your calendar" is only said when it is.
            val calendar = Shifts.canWrite(activity) && runCatching { Shifts.sync(activity) >= 0 && Shifts.pending(activity).none { it in touched } }.getOrDefault(false)
            if (!Shifts.canWrite(activity)) host.requestPermission(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR)
            val setup = Pay.setup(activity)
            val (pa, pb) = Pay.periodOf((set.map { it.first } + off).max(), setup)
            val slip = Pay.slipFor(activity, pa, pb, setup)
            // What changed: new, moved, clocked, or now off.
            val rows = ArrayList<Card.Row>()
            var changed = 0
            for ((d, s) in set.sortedBy { it.first }) {
                val was = before[d]
                val note = when {
                    moved[d] != null -> "from ${moved[d]!!.format(dayFmt)}"
                    was == null -> "new"
                    was.start != s.start || was.end != s.end -> "was ${Work.short(was)}"
                    else -> null
                }
                if (note != null) changed++
                val w = worked[d]
                val right = (w?.let { "✓ ${it.start.format(hm)}–${it.end.format(hm)}" } ?: "${s.start.format(hm)}–${s.end.format(hm)}") + (note?.let { " · $it" } ?: "")
                rows += Card.Row(d.format(dayFmt), right)
            }
            off.sorted().forEach { d -> rows += Card.Row(d.format(dayFmt), moved.entries.firstOrNull { it.value == d }?.let { "moved to ${it.key.format(dayFmt)}" } ?: if (before[d] != null) "day off · removed ${Work.short(before[d]!!)}" else "day off") }
            rows += Card.Row(if (calendar) "✓ In your calendar" else "Not in your calendar yet", if (calendar) "" else if (Shifts.canWrite(activity)) "I'll keep trying" else "allow calendar access")
            val title = when {
                worked.isNotEmpty() -> "Rota updated · ${worked.size} clock-in${if (worked.size == 1) "" else "s"}"
                set.size == 1 && off.isEmpty() -> "Shift saved"
                moved.size == 1 && set.size == 1 && off.size == 1 -> "Shift moved"
                set.isEmpty() -> if (off.size == 1) "Day off" else "${off.size} days off"
                else -> "${set.size} shift${if (set.size == 1) "" else "s"} saved"
            }
            // In words: each change when there are a few, or how many.
            fun span(x: Shifts.Shift) = "${x.start.format(hm)}–${x.end.format(hm)}"
            val gone = off.filter { before[it] != null && it !in moved.values }.sorted()
            val said = if (worked.isEmpty() && set.size + gone.size <= 3) (set.sortedBy { it.first }.map { (d, x) ->
                val was = before[d]
                when {
                    moved[d] != null -> "Moved ${moved[d]!!.format(dayFmt)} to **${d.format(dayFmt)}**, ${span(x)}."
                    was == null -> "**${d.format(dayFmt)}** added: ${span(x)}, ${Work.hours(x.minutes)}."
                    was.start != x.start || was.end != x.end -> "**${d.format(dayFmt)}** is now ${span(x)} (it was ${span(was)})."
                    else -> "${d.format(dayFmt)} was already ${span(x)}."
                }
            } + gone.map { "**${it.format(dayFmt)}** is off (${span(before[it]!!)} taken out)." }).joinToString(" ")
            else "Saved ${set.size} shift${if (set.size == 1) "" else "s"}${if (worked.isNotEmpty()) " and ${worked.size} clock-in time${if (worked.size == 1) "" else "s"}" else ""}${if (gone.isEmpty()) "" else ", ${gone.size} day${if (gone.size == 1) "" else "s"} off"}: $changed new or changed."
            // The alarms have followed: say when the first one rings, or that a holiday is keeping them off.
            val away = Holiday.all(activity)
            val coming = set.map { it.first }.filter { !it.isBefore(LocalDate.now()) }.sorted()
            val alarms = when {
                coming.isEmpty() -> ""
                coming.any { d -> away.any { d in it } } -> " You're down as on holiday then, so its alarms stay off: tell me if you're back."
                coming.size == 1 -> com.eldablos.crimson.alarm.Alarms.forShift(activity, coming[0]).firstOrNull()?.let { " First alarm ${it.time.format(hm)}." } ?: ""
                else -> ""
            }
            Out(ok("saved" to set.size, "changed_or_new" to changed, "clocked_times_saved" to worked.size, "days_off" to off.size, "in_calendar" to calendar,
                "payslip_for_that_period" to ok("from" to pa.toString(), "to" to pb.toString(), "paid_on" to Pay.payday(pb, setup).toString(), "take_home" to Math.round(slip.net), "hours" to Math.round(slip.hours * 10) / 10.0)),
                Card(title, money(Math.round(slip.net).toDouble()), rows, listOf(Act("My pay", "say", "What's my next payslip? Show it in full."), undo), good = true,
                    note = "Payslip ${pa.format(dayFmt)} – ${pb.format(dayFmt)} · ${"%.1f".format(Locale.ROOT, slip.hours).removeSuffix(".0")}h · paid ${Pay.payday(pb, setup).format(dayFmt)}"),
                said + alarms)
        },

        Tool("remove_shifts", "Removes the work shifts on the given dates (days off). Also removes them from the calendar.",
            obj("dates" to list("Dates to clear, YYYY-MM-DD", str("A date")), required = listOf("dates"))) { a ->
            val arr = a.optJSONArray("dates") ?: return@Tool fail("No dates given.")
            val planned = Shifts.all(activity)
            val days = (0 until arr.length()).mapNotNull { date(arr.optString(it)) }.filter { planned[it] != null }
            if (days.isEmpty()) return@Tool Out(ok("removed" to 0, "note" to "There were no shifts on those dates."), said = "There were no shifts on those dates.")
            // A few can be put back with one tap; a whole lot is asked about first.
            if (days.size > 7 && !host.confirm("Remove ${days.size} shifts (${days.joinToString(", ") { it.format(dayFmt) }})?")) return@Tool Out(ok("removed" to 0, "note" to "The user said no."), said = "Left as they were.")
            byName("set_shifts")!!.run(JSONObject().put("days_off", JSONArray(days.map { it.toString() })))
        },

        Tool("set_holiday", "Records that the user is on holiday (away from work) for a stretch of days: work alarms and work reminders go off for those days and come back by themselves. Their rota and their own alarms aren't touched. New dates replace a holiday they overlap, so use it to extend, shorten or correct one too. end=true: they're back, or it's cancelled.",
            obj("from" to str("First day off, YYYY-MM-DD; omit for today (or to keep the start of the holiday they're on)"), "to" to str("Last day off, YYYY-MM-DD"),
                "back" to str("First day back at work, YYYY-MM-DD, if that's what they gave instead of the last day"), "end" to bool("true to end or cancel it"))) { a ->
            val today = LocalDate.now()
            val before = Holiday.all(activity)
            val current = before.firstOrNull { today in it }
            fun undo() = undoable { Holiday.save(activity, before); "Put your holiday back as it was." }
            if (a.optBoolean("end")) {
                val f = date(a.s("from"))
                val gone = (if (f != null) before.firstOrNull { f in it } else current ?: before.firstOrNull { it.from.isAfter(today) }) ?: return@Tool fail("There's no holiday set.")
                Holiday.save(activity, Holiday.without(before, if (today in gone) today else gone.from, gone.to))
                val said = (if (today in gone) "Welcome back. " else "Holiday cancelled. ") + "Work alarms and reminders follow your shifts again."
                return@Tool Out(ok("ended" to true, "result" to said), Card("✓ Holiday ended", null, listOf(Card.Row("Was", "${Holiday.day(gone.from)} – ${Holiday.day(gone.to)}")), listOf(undo()), good = true), said)
            }
            val to = date(a.s("to")) ?: date(a.s("back"))?.minusDays(1) ?: return@Tool fail("Ask them for the last day off.")
            val from = date(a.s("from")) ?: current?.from ?: today
            if (to.isBefore(from)) return@Tool fail("The last day ($to) is before the first ($from). Check the dates.")
            val span = Holiday.Span(from, to)
            if (span.days > 120 || to.isBefore(today)) return@Tool fail("$from to $to doesn't look right for a holiday. Check the dates, and the year.")
            Holiday.save(activity, Holiday.with(before, span))
            val inRota = Shifts.all(activity).keys.count { it in span && !it.isBefore(today) }
            val ringing = Alarms.all(activity).count { it.enabled && it.kind != "work" && (it.days.isNotEmpty() || it.at.toLocalDate() in span) }
            val rows = listOfNotNull(
                Card.Row("First day off", Holiday.day(from)), Card.Row("Last day off", Holiday.day(to)), Card.Row("Back to normal", Holiday.day(span.back)),
                Card.Row("Still in your rota", "$inRota shift${if (inRota == 1) "" else "s"}").takeIf { inRota > 0 },
                Card.Row("Your own alarms still on", "$ringing", Act("Alarms", "alarms")).takeIf { ringing > 0 },
            )
            val acts = listOfNotNull(Act("Clear those shifts", "say", "Remove my shifts from $from to $to").takeIf { inRota > 0 }, undo())
            val said = "Enjoy it. Work alarms and reminders are off through ${Holiday.day(to)}, and back on from ${Holiday.day(span.back)}." +
                (if (inRota > 0) " There ${if (inRota == 1) "is still a shift" else "are still $inRota shifts"} in your rota then." else "") +
                (if (ringing > 0) " Alarms you set yourself will still ring." else "")
            Out(ok("on_holiday_from" to from.toString(), "last_day_off" to to.toString(), "back_on" to span.back.toString(), "work_alarms" to "off for those days", "shifts_still_in_rota" to inRota, "own_alarms_still_on" to ringing),
                Card("✓ Holiday set", "${span.days} day${if (span.days == 1L) "" else "s"}", rows, acts, good = true), said)
        },

        Tool("clock", "Clocks the user in or out of work (the real times worked, used for pay).",
            obj("action" to choice("in or out", "in", "out"), "time" to str("HH:MM if they gave a time; omit for now"), required = listOf("action"))) { a ->
            val at = time(a.s("time"))?.let { LocalDate.now().atTime(it) } ?: LocalDateTime.now()
            val r = if (a.optString("action") == "out") Work.clockOut(activity, at) else Work.clockIn(activity, at)
            Out(ok("done" to r.ok, "result" to r.said), said = r.said)
        },

        Tool("set_clocked_times", "Adds or corrects the times the user really worked (clocked in and out) on a day: 'I clocked in at 8:08 today', 'I forgot to clock out yesterday, I left at 6', 'change Monday to 7:05 till 18:10'. Works for today while still at work (it just moves the clock-in). Always do it: never say clock times can't be changed. clear=true removes them.",
            obj("date" to str("YYYY-MM-DD; omit for today"), "clock_in" to str("HH:MM, if they gave it"), "clock_out" to str("HH:MM, if they gave it"), "clear" to bool("Remove that day's clocked times"))) { a ->
            val d = date(a.s("date")) ?: LocalDate.now()
            val before = Shifts.actual(activity)[d]
            val beforeIn = Shifts.clockedIn(activity)
            val r = Work.amend(activity, d, time(a.s("clock_in")), time(a.s("clock_out")), a.optBoolean("clear"))
            if (!r.ok) return@Tool fail(r.said)
            val undo = undoable {
                Shifts.setActual(activity, d, before)
                Shifts.setClockedIn(activity, beforeIn)
                Work.changed(activity)
                "Put the clocked times back as they were."
            }
            val now = Shifts.actual(activity)[d]
            val running = Shifts.clockedIn(activity)?.takeIf { it.toLocalDate() == d }
            Out(ok("done" to true, "result" to r.said),
                Card("✓ Clocked times · ${d.format(dayFmt)}", now?.let { "${it.start.format(hm)}–${it.end.format(hm)}" } ?: running?.let { "in ${it.toLocalTime().format(hm)}" },
                    listOfNotNull(
                        Card.Row("Clocked in", (now?.start ?: running?.toLocalTime())?.format(hm) ?: "—"),
                        Card.Row("Clocked out", now?.end?.format(hm) ?: if (running != null) "still at work" else "—"),
                        before?.let { Card.Row("Was", "${it.start.format(hm)}–${it.end.format(hm)}") },
                    ), listOf(undo), good = true),
                r.said)
        },

        Tool("get_pay", "The user's pay, worked out exactly (basic, estimated TRONC, tax, NI, pension, take-home). With no dates: the payslip that's paid next. With dates: that stretch. extra_hours adds hypothetical hours ('what if I pick up Sunday').",
            obj("from" to str("YYYY-MM-DD"), "to" to str("YYYY-MM-DD"), "extra_hours" to num("Extra hours to add, for a what-if"))) { a ->
            val setup = Pay.setup(activity)
            val today = LocalDate.now()
            val from = date(a.s("from"))
            val to = date(a.s("to"))
            val (pa, pb) = if (from != null && to != null && !to.isBefore(from)) from to to else Pay.nextPaid(today, setup)
            val wholePeriod = Pay.periodOf(pa, setup).let { it.first == pa && it.second == pb }
            val extra = a.optDouble("extra_hours", 0.0).takeIf { !it.isNaN() && it > 0 } ?: 0.0
            // A whole period you've a real payslip for is the payslip (unless it's a what-if).
            var slip = if (wholePeriod && extra == 0.0) Pay.period(activity, pa, pb, setup) else if (wholePeriod) Pay.slipFor(activity, pa, pb, setup) else Pay.span(activity, pa, pb, setup)
            val without = slip
            if (extra > 0) slip = Pay.slip(slip.basic + extra * setup.basicRate, slip.tronc + extra * setup.troncRate, slip.hours + extra, setup, if (wholePeriod) setup.periods else (364 / (ChronoUnit.DAYS.between(pa, pb) + 1).coerceAtLeast(1)).toInt().coerceIn(1, 52), slip.holiday)
            val shifts = Shifts.worked(activity).filterKeys { !it.isBefore(pa) && !it.isAfter(pb) }
            val done = shifts.filter { (d, s) -> s.finish(d, zone) <= System.currentTimeMillis() }.values.sumOf { it.minutes } / 60.0
            val json = ok("from" to pa.toString(), "to" to pb.toString(), "is_whole_pay_period" to wholePeriod, "paid_on" to if (wholePeriod) Pay.payday(pb, setup).toString() else null,
                "shifts" to shifts.size, "hours_worked_so_far" to Math.round(done * 10) / 10.0, "pay" to slipJson(slip), "hourly" to setup.hourly,
                "note" to if (slip.actual) "These are the real figures from the payslip." else "An estimate: TRONC varies${if (setup.troncLearnt) " (TRONC per hour is from the real payslips)" else ""}.")
            if (!slip.actual && setup.holidayDay == null && Holiday.days(Holiday.all(activity), pa, pb) > 0) json.put("holiday_pay", "Not included yet: the holiday is paid, but how much isn't known until they share a payslip with holiday pay on it.")
            if (extra > 0) json.put("take_home_without_the_extra", Math.round(without.net * 100) / 100.0)
            val title = if (wholePeriod) "Payslip · paid ${Pay.payday(pb, setup).format(dayFmt)}" else "${pa.format(dayFmt)} – ${pb.format(dayFmt)}"
            Out(json, Card((if (slip.actual) "✓ " else "") + title + if (extra > 0) " · with ${"%.1f".format(Locale.ROOT, extra).removeSuffix(".0")}h more" else "", money(slip.net), slipRows(slip) + Card.Row("Take-home", money(slip.net)), good = true),
                "About ${money(slip.net)} take-home.")
        },

        Tool("save_payslip", "Saves one of the user's real payslips (a screenshot, photo or PDF of it they've attached), so the Money widget shows what they were really paid and estimates learn from it. Read the figures for THIS PERIOD only (not year to date). Amounts are positive numbers.",
            obj("from" to str("Period start, YYYY-MM-DD"), "to" to str("Period end, YYYY-MM-DD"), "paid" to str("Payment date, YYYY-MM-DD"),
                "hours" to num("Basic hours"), "rate" to num("Basic hourly rate"), "basic" to num("Basic pay"), "tronc" to num("TRONC"), "bonus" to num("Bonus"), "holiday_pay" to num("Holiday pay, if there's a line for it"),
                "gross" to num("Gross"), "tax" to num("PAYE tax"), "ni" to num("National Insurance"), "pension" to num("Pension contribution"),
                "student_loan" to num("Student loan deduction"), "advance" to num("Advance deduction"), "take_home" to num("Take home pay"),
                required = listOf("from", "to", "take_home"))) { a ->
            // The PDF's own words when the phone can read them: exact, whatever was read off the picture.
            val fromPdf = host.attachments().reversed().filter { it.isPdf }.firstNotNullOfOrNull { f -> DocText.pdfText(f)?.let { Payslips.parse(it) } }
            fun n(k: String) = a.optDouble(k, 0.0).takeIf { !it.isNaN() } ?: 0.0
            val p = fromPdf ?: run {
                val from = date(a.s("from")) ?: return@Tool fail("I couldn't read the pay period's dates.")
                val to = date(a.s("to")) ?: return@Tool fail("I couldn't read the pay period's dates.")
                Payslips.Payslip.checked(from, to, date(a.s("paid")) ?: Pay.payday(to, Pay.setup(activity)), n("hours"), n("rate"), n("basic"), n("tronc"), n("bonus"),
                    a.optDouble("gross").takeIf { !it.isNaN() && it > 0 }, n("tax"), n("ni"), n("pension"), n("student_loan"), n("advance"), n("take_home"), n("holiday_pay"))
            } ?: return@Tool fail("Those figures don't add up (take-home more than the gross, or the dates the wrong way round). Read the payslip again.")
            val setup = Pay.setup(activity)
            val estimate = Pay.slipFor(activity, p.from, p.to, setup)
            val tracked = estimate.hours
            // Hours paid against hours worked. Days never clocked in go by the rota, so say how many there were.
            val away = Holiday.all(activity)
            val clockedDays = Shifts.actual(activity).keys
            val unclocked = Shifts.all(activity).keys.count { it in p.from..p.to && it !in clockedDays && away.none { h -> it in h } }
            val gap = Math.round((p.hours - tracked) * 100) / 100.0
            val hrs = { v: Double -> "%.2f".format(Locale.ROOT, v).trimEnd('0').trimEnd('.') + "h" }
            val basicRate = if (p.rate > 0) p.rate else setup.basicRate
            val check = when {
                p.hours <= 0 || tracked <= 0 -> ""
                kotlin.math.abs(gap) < .25 -> " The hours match your shifts: ${hrs(p.hours)}."
                gap < 0 -> " **It's ${hrs(-gap)} short of your shifts**: paid for ${hrs(p.hours)}, and I make it ${hrs(tracked)}. That's about ${pounds(-gap * basicRate)} of basic pay before tax, so worth asking about."
                else -> " It has ${hrs(gap)} more than your shifts: paid for ${hrs(p.hours)}, and I make it ${hrs(tracked)}."
            } + if (p.hours > 0 && tracked > 0 && unclocked > 0 && kotlin.math.abs(gap) >= .25) " ($unclocked of those days ${if (unclocked == 1) "wasn't" else "weren't"} clocked, so I went by the rota.)" else ""
            val troncBefore = setup.troncRate
            Payslips.save(activity, p)
            Work.changed(activity)
            val after = Pay.setup(activity)
            val offDays = Holiday.days(Holiday.all(activity), p.from, p.to)
            val notes = listOfNotNull(
                "Holiday pay about ${money(after.holidayDay ?: 0.0)} a day off, learnt from this: used in estimates from now on".takeIf { offDays > 0 && (p.holidayPay > 0 || p.otherPay > 0) && after.holidayDay != null },
                "Holiday pay ${money(p.holidayPay)}: tell me which days you were off and I'll learn what a day is worth".takeIf { offDays == 0 && p.holidayPay > 0 },
                "Estimated ${money(estimate.net)} · real ${money(p.takeHome)}".takeIf { estimate.hours > 0 },
                "TRONC now ${money(after.troncRate)}/h from your payslips (was ${money(troncBefore)})".takeIf { kotlin.math.abs(after.troncRate - troncBefore) > .005 },
                "Student loan ${money(p.studentLoan)} on this one: not counted in estimates (switch on in ⚙ if it's right)".takeIf { p.studentLoan > 0 && after.loan == null },
                "Hours: payslip ${hrs(p.hours)}, your shifts ${hrs(tracked)}".takeIf { p.hours > 0 && tracked > 0 && kotlin.math.abs(p.hours - tracked) >= .25 },
            )
            Out(ok("saved" to true, "read_from" to if (fromPdf != null) "the PDF's text" else "your reading", "payslip" to p.json(), "estimate_was" to Math.round(estimate.net * 100) / 100.0,
                "tronc_per_hour_now" to after.troncRate, "student_loan_in_estimates" to (after.loan != null), "hours_check" to check.trim()),
                Card("✓ Payslip saved · paid ${p.paid.format(dayFmt)}", money(p.takeHome), slipRows(p.slip()) + Card.Row("Take-home", money(p.takeHome)), good = true,
                    note = notes.joinToString(" · ").ifBlank { null }),
                "Saved your payslip for ${Payslips.label(p)}: ${money(p.takeHome)} take-home.$check")
        },

        Tool("savings_goal", "The user's savings goals, kept up to date with whatever happens: a new one ('I want to save 500 for a holiday by 12 March': amount, by, for), a change (what's different), money put aside on payday, late or in between ('I moved 40 to savings on Tuesday': add, on), taken out (add, negative), a payday with nothing put aside ('I missed this week': missed), what's really in it ('I've got 200 in there': saved), how they're going or work it out again (no arguments), or stop one (clear). Every change shares what's left over the paydays left. They can have several, told apart by 'for'. It can't move money.",
            obj("amount" to num("The goal, in pounds"), "by" to str("The date to have it by, YYYY-MM-DD (just a month: its last day)"), "for" to str("Which goal, or what a new one is for, in a word or two; only if they said"),
                "add" to num("Pounds put aside (negative: taken out)"), "on" to str("The day that money went in, YYYY-MM-DD, if not today"), "share" to bool("true if they put the payday's share aside without saying how much"),
                "missed" to str("Nothing was, or will be, put aside: 'last' for the last payday (or 'this week'), 'next' for the coming one, or the payday's date"), "saved" to num("What's in it altogether now, to put the count right"), "extra" to num("Pounds to put aside on top of the share on one coming payday (on: its date; the next one if they don't say); 0 takes it back"), "catch_up" to int("When behind: get back on track over this many paydays (1, 2, 3); 0 to spread it over all that's left"), "clear" to bool("true to stop the goal"))) { a ->
            val before = Savings.all(activity)
            val setup = Pay.setup(activity)
            val today = LocalDate.now()
            fun pay(k: String) = a.optDouble(k, 0.0).takeIf { !it.isNaN() } ?: 0.0
            fun store(goals: List<Savings.Goal>) { Savings.save(activity, goals); PayDay.settle(activity) }
            fun lb(v: Double) = Savings.pounds(v)
            val undo = undoable { Savings.save(activity, before); "Put your savings goals back as they were." }
            val see = Act("See my goals", "intent", "savings")
            val name = a.s("for")?.trim()?.take(24)
            val at = if (name != null) Savings.find(before, name) else if (before.size == 1) 0 else Savings.find(before, "")
            fun which() = fail(if (before.isEmpty()) "There's no savings goal yet: how much, and by when?" else "Which goal? You've got: ${before.joinToString(", ") { it.title }}.")
            fun paydaysLeft(n: Int) = if (n == 1) "one payday left" else "$n paydays left"
            // One card for however many goals changed.
            fun card(title: String, goals: List<Savings.Goal>): Card {
                val due = Savings.due(goals, today, setup)
                val one = goals.singleOrNull()
                val next = one?.let { Savings.next(it, today, setup) }
                return Card(title, "${lb(goals.sumOf { it.saved })} of ${lb(goals.sumOf { it.amount })}",
                    (if (one != null) listOfNotNull(Card.Row("By", one.by.format(dayFmt)), next?.let { Card.Row("Paydays left", "${it.paydays}") }) else goals.map { g -> Card.Row("${g.title} · ${g.percent}%", "${lb(g.saved)} of ${lb(g.amount)}") }) +
                        listOfNotNull(due?.let { Card.Row("Put aside ${it.payday.format(dayFmt)}", lb(it.put)) }), listOf(see, undo), good = true)
            }
            if (a.optBoolean("clear")) {
                val g = before.getOrNull(at) ?: return@Tool if (before.isEmpty()) Out(ok("goals" to 0), said = "You haven't got a savings goal.") else which()
                store(before - g)
                return@Tool Out(ok("cleared" to g.title), Card("Goal stopped · ${g.title}", null, listOf(Card.Row("Saved so far", lb(g.saved))), listOf(see, undo)), "Stopped ${g.title}, at ${lb(g.saved)} of ${lb(g.amount)}.")
            }
            // The ways back on track, in words, with a button for each.
            fun back(goals: List<Savings.Goal>): Triple<String, List<Act>, JSONObject>? {
                val plan = Budget.outlook(activity)
                val (g, c) = goals.firstNotNullOfOrNull { g -> Savings.catchUp(g, today, setup, Budget.room(plan, g, today, setup))?.let { g to it } } ?: return null
                val w = c.best ?: c.ways.lastOrNull()
                val on = if (g.name.isBlank()) "" else "on ${g.name} "
                fun over(n: Int) = if (n == 1) "next payday" else "over $n paydays"
                val chosen = g.catchBy?.takeIf { !it.isBefore(today) }
                val text = if (chosen != null) "You're ${lb(Math.ceil(c.behind))} behind and catching up${if (g.name.isBlank()) "" else " on ${g.title}"}: **${lb(Savings.next(g, today, setup)!!.put)}** a payday up to ${chosen.format(dayFmt)}, then back to ${lb(c.usual)}." else "You're ${lb(Math.ceil(c.behind))} behind${if (g.name.isBlank()) "" else " on ${g.title}"}. " + (if (c.best != null) "I'd put **${lb(c.best.extra)} extra** away ${if (c.best.paydays == 1) "next payday" else "for the next ${c.best.paydays} paydays"} (${lb(c.usual + c.best.extra)}${if (c.best.paydays == 1) "" else " each"}), then you're back to ${lb(c.usual)}. If that's too much, "
                    else "Catching up quickly would be a stretch, so I'd spread it out: ") + "${lb(c.even)} every payday gets you there too, or about ${lb(c.weekly)} a week on the side."
                val acts = listOfNotNull(w) .plus(c.ways.filter { it !== w }).take(2).sortedBy { it.paydays }.map { Act("Catch up ${over(it.paydays)}", "say", "Catch up ${on}${over(it.paydays)}") } + Act("Spread it out", "say", "Spread ${if (g.name.isBlank()) "my savings" else g.name} out")
                return Triple(text, acts, ok("behind" to c.behind, "usual_share" to c.usual, "suggested_extra" to c.best?.extra, "suggested_paydays" to c.best?.paydays, "or_every_payday" to c.even, "or_a_week_extra" to c.weekly))
            }
            fun with(c: Card, acts: List<Act>) = Card(c.title, c.big, c.rows, acts + c.actions, c.good, c.chips, c.note)
            if (a.has("catch_up") && !a.isNull("catch_up")) {
                val n = a.optInt("catch_up", 0)
                val goals = if (name != null) listOf(before.getOrNull(at) ?: return@Tool which()) else before.filter { Savings.behind(it, today, setup) >= 1 }
                if (goals.isEmpty() || goals.all { Savings.behind(it, today, setup) < 1 }) return@Tool if (before.isEmpty()) which() else Out(ok("behind" to 0), card("Savings goals", before), "You're not behind: nothing to catch up on.")
                fun change(g: Savings.Goal) = g.catching(if (n <= 0) null else Savings.paydays(today, g.by, setup).filter { it !in g.answers }.let { it.getOrNull(n - 1) ?: it.lastOrNull() })
                val mine = goals.map { change(it) }
                store(before.map { if (it in goals) change(it) else it })
                val due = Savings.due(mine, today, setup)
                return@Tool Out(ok("next_payday" to due?.payday?.toString(), "put_aside" to due?.put, "over_paydays" to n), card("Catching up", mine),
                    if (due == null) "There are no paydays left before your date: give me a later one and I'll share out the rest."
                    else if (n <= 0) "Spread out: **${lb(due.put)}** every payday, starting ${due.payday.format(dayFmt)}."
                    else "Good plan: **${lb(due.put)}** ${if (n == 1) "on ${due.payday.format(dayFmt)}" else "for $n paydays, starting ${due.payday.format(dayFmt)}"}, then back to ${lb(mine.sumOf { Savings.usual(it, setup) })}. I'll remind you.")
            }
            // Something on top, one payday.
            val more = pay("extra")
            if (a.has("extra") && !a.isNull("extra") && more >= 0) {
                val g = before.getOrNull(at) ?: return@Tool which()
                val days = Savings.paydays(today, g.by, setup).filter { it !in g.answers }
                val day = a.s("on")?.let { date(it) }?.let { d -> days.minByOrNull { Math.abs(ChronoUnit.DAYS.between(it, d)) } } ?: days.firstOrNull() ?: return@Tool fail("There are no paydays left before ${g.by.format(dayFmt)}.")
                val now = g.boosted(day, more)
                store(before.map { if (it === g) now else it })
                val after = (generateSequence(now) { x -> Savings.next(x, today, setup)?.takeIf { !it.payday.isAfter(day) }?.let { x.answered(it.payday, it.put) } }).last()
                val put = after.answers[day] ?: 0.0
                return@Tool Out(ok("payday" to day.toString(), "put_aside" to put, "after_that" to Savings.next(after, today, setup)?.put), card("Savings goal" + if (g.name.isNotBlank()) " · ${g.name}" else "", listOf(now)),
                    if (more == 0.0) "Back to the usual share on ${day.format(dayFmt)}: **${lb(put)}**." else "**${lb(put)}** on ${day.format(dayFmt)}, with the extra ${lb(more)}. " + (Savings.next(after, today, setup)?.let { "After that it's ${lb(it.put)} a payday." } ?: "That finishes it."))
            }
            val miss = a.s("missed")
            val share = a.optBoolean("share") && pay("add") == 0.0
            // Nothing put aside, or the whole share was: every goal, unless one's named.
            if (miss != null || share) {
                var goals = if (name != null) listOf(before.getOrNull(at) ?: return@Tool which()) else before.filter { !it.done }
                if (goals.isEmpty()) return@Tool which()
                val all = Savings.paydays(goals.minOf { it.since }, today.plusDays(20), setup)
                val coming = all.firstOrNull { it.isAfter(today) || it == today && goals.any { g -> it !in g.answers } }
                val gone = all.lastOrNull { !it.isAfter(today) }
                val day = when {
                    share -> gone?.takeIf { d -> goals.any { (it.answers[d] ?: 0.0) == 0.0 } } ?: if (gone == null) coming else null
                    miss == "next" -> coming
                    miss == "last" || miss == "this" -> gone
                    else -> date(miss)?.let { d -> all.minByOrNull { Math.abs(ChronoUnit.DAYS.between(it, d)) }?.takeIf { Math.abs(ChronoUnit.DAYS.between(it, d)) <= 6 } }
                }
                if (day == null) {
                    val due = Savings.due(before, today, setup)
                    return@Tool if (share) fail("How much did you put aside?") else Out(ok("missed" to false, "why" to "no payday has gone by since the goal was set"), card("Savings goals", goals),
                        "Nothing missed: there hasn't been a payday since you set it.${due?.let { " The first is ${it.payday.format(dayFmt)}, **${lb(it.put)}**." } ?: ""}")
                }
                // A goal set after that payday had no share in it.
                goals = goals.filter { !it.since.isAfter(day) }
                val on = date(a.s("on"))?.takeIf { !it.isAfter(today) } ?: today
                val was = goals.sumOf { Savings.shareOn(it, day, setup) }
                fun change(g: Savings.Goal) = if (!share) g.answered(day, 0.0) else Savings.shareOn(g, day, setup).let { x -> if (x <= 0 || (g.answers[day] ?: 0.0) > 0) g else g.put(x, if (on.isBefore(day)) day else on) }
                val now = before.map { if (it in goals) change(it) else it }
                store(now)
                val mine = goals.map { change(it) }
                val due = Savings.due(mine, today, setup)
                val total = "${lb(mine.sumOf { it.saved })} of ${lb(mine.sumOf { it.amount })}"
                val said = when {
                    mine.all { it.done } -> "You've done it: ${lb(mine.sumOf { it.amount })} saved."
                    due == null -> "$total saved, with no paydays left before your date. Give me a later one and I'll share out the rest."
                    share -> "Added ${lb(mine.sumOf { it.saved } - goals.sumOf { it.saved })}: $total saved. Next is **${lb(due.put)}** on ${due.payday.format(dayFmt)}."
                    else -> "No problem. ${if (day.isBefore(today)) "Nothing went in" else "Nothing's going in"} on ${day.format(dayFmt)}, so it goes from ${lb(was)} to **${lb(due.put)}** a payday, starting ${due.payday.format(dayFmt)}. You'll still get there on time." +
                        (mine.singleOrNull()?.let { g -> Savings.dateFor(g, was, today, setup)?.takeIf { due.put > was && it.isAfter(g.by) }?.let { " To keep it at ${lb(was)}, finish by ${it.format(dayFmt)} instead: just say so." } } ?: "")
                }
                val ways = if (share || due == null) null else back(mine)
                if (ways != null) return@Tool Out(ok("payday" to day.toString(), "saved" to mine.sumOf { it.saved }, "next_payday" to due!!.payday.toString(), "catch_up" to ways.third), with(card("Worked out again", mine), ways.second),
                    "No problem: ${if (day.isBefore(today)) "nothing went in" else "nothing's going in"} on ${day.format(dayFmt)}. ${ways.first}" + (mine.singleOrNull()?.let { g -> Savings.dateFor(g, Savings.usual(g, setup), today, setup)?.takeIf { it.isAfter(g.by) }?.let { " Or keep to ${lb(Savings.usual(g, setup))} and finish by ${it.format(dayFmt)}." } } ?: ""))
                return@Tool Out(ok("payday" to day.toString(), "saved" to mine.sumOf { it.saved }, "share_was" to was, "share_now" to due?.put, "next_payday" to due?.payday?.toString()), card(if (share) "Put aside" else "Worked out again", mine), said)
            }
            val amount = pay("amount")
            val by = a.s("by")?.let { date(it) ?: return@Tool fail("I couldn't read that date.") }
            val fix = a.has("saved") && !a.isNull("saved")
            if (amount <= 0 && by == null && pay("add") == 0.0 && !fix) {
                if (before.isEmpty()) return@Tool Out(ok("goals" to 0), said = "No savings goal yet. Tell me how much and by when, like \"save £500 by 12 March\".")
                val due = Savings.due(before, today, setup)
                // A payday that went by with nothing down for it.
                val ways = back(before)
                val blank = before.filter { !it.done }.flatMap { g -> Savings.missed(g, today, setup).filter { it !in g.answers } }.distinct().sorted()
                return@Tool Out(ok("goals" to JSONArray(before.map { g -> ok("for" to g.name, "amount" to g.amount, "saved" to g.saved, "by" to g.by.toString(), "put_aside_next" to Savings.next(g, today, setup)?.put, "missed_paydays" to Savings.missed(g, today, setup).size) }), "next_payday" to due?.payday?.toString(), "catch_up" to ways?.third),
                    Card("Savings goals", "${lb(before.sumOf { it.saved })} of ${lb(before.sumOf { it.amount })}", before.map { g -> Card.Row("${g.title} · ${g.percent}%", "${lb(g.saved)} of ${lb(g.amount)}") } + listOfNotNull(due?.let { Card.Row("Put aside ${it.payday.format(dayFmt)}", lb(it.put)) }), (ways?.second ?: emptyList()) + see, good = true),
                    (due?.let { "Put **${lb(it.put)}** aside on ${it.payday.format(dayFmt)} ${if (ways == null) "to stay on track" else "as it stands"}." } ?: if (before.all { it.done }) "All saved. Well done." else "There are no paydays left before your date: give me a later one and I'll share out the rest.") +
                        (if (blank.isNotEmpty()) " Nothing's down for ${blank.takeLast(3).joinToString(" or ") { it.format(dayFmt) }}, so I've spread that over the rest. If you did put some away, tell me how much." else "") + (ways?.let { " " + it.first } ?: ""))
            }
            // Both an amount and a date, and not one there is already (by name): another goal, beside the ones there are.
            val old = if (amount > 0 && by != null) before.getOrNull(Savings.find(before, name ?: "")) else before.getOrNull(at)
            var g = old
            if (amount > 0 || by != null) {
                if (old == null && (amount <= 0 || by == null)) return@Tool if (before.isEmpty()) fail(if (by == null) "When do you want it by?" else "How much do you want to save?") else which()
                val until = by ?: old!!.by
                if (!until.isAfter(today)) return@Tool fail("That date's already gone.")
                if (Savings.paydays(today, until, setup).isEmpty()) return@Tool fail("There's no payday before ${until.format(dayFmt)}: the next is ${Pay.payday(Pay.nextPaid(today, setup).second, setup).format(dayFmt)}.")
                g = (if (amount > 0) amount else old!!.amount).let { v -> old?.aiming(v, until, name ?: old.name, today) ?: Savings.Goal(v, until, name ?: "", since = today) }
            }
            if (fix) g = (g ?: return@Tool which()).let { if (pay("saved") < 0) it else it.holding(pay("saved")) }
            val on = a.s("on")?.let { date(it) ?: return@Tool fail("I couldn't read that date.") } ?: today
            if (on.isAfter(today)) return@Tool fail("That day hasn't come yet: tell me once it's gone in.")
            if (pay("add") != 0.0) g = (g ?: return@Tool which()).put(pay("add"), on)
            val now = g ?: return@Tool which()
            store(if (old == null) before + now else before.map { if (it === old) now else it })
            val next = Savings.next(now, today, setup)
            val had = old?.let { Savings.next(it, today, setup)?.put }
            val whole = "${lb(now.saved)} of ${lb(now.amount)}"
            val moved = now.saved - (old?.saved ?: 0.0)
            val said = when {
                now.done -> "You've done it: ${lb(now.amount)} saved${if (now.name.isNotBlank()) " for ${now.name}" else ""}."
                next == null -> "$whole saved, with no paydays left before ${now.by.format(dayFmt)}. Give me a later date and I'll share out the rest."
                // Money in or out, on any day: where that leaves each payday.
                (moved != 0.0 || fix) && amount <= 0 && by == null -> (if (fix) "Put right" else if (moved < 0) "Took out ${lb(-moved)}" else "Added ${lb(moved)}${if (on != today) " for ${on.format(dayFmt)}" else ""}") + ": $whole saved. " +
                    (if (had == null || had == next.put) "It's **${lb(next.put)}** a payday" else "That takes it from ${lb(had)} to **${lb(next.put)}** a payday") + ", starting ${next.payday.format(dayFmt)}, ${paydaysLeft(next.paydays)}."
                next.paydays == 1 -> "Put **${lb(next.put)}** aside on ${next.payday.format(dayFmt)}, the only payday left before ${now.by.format(dayFmt)}."
                else -> "Put **${lb(next.put)}** aside each payday, ${next.paydays} of them, and you'll have ${lb(now.amount)} by ${now.by.format(dayFmt)}. I'll remind you, starting ${next.payday.format(dayFmt)}."
            }
            Out(ok("for" to now.name, "amount" to now.amount, "by" to now.by.toString(), "saved" to now.saved, "next_payday" to next?.payday?.toString(), "put_aside" to next?.put, "paydays_left" to (next?.paydays ?: 0), "goals_in_all" to before.size + if (old == null) 1 else 0),
                card("Savings goal" + if (now.name.isNotBlank()) " · ${now.name}" else "", listOf(now)), said)
        },

        Tool("money_plan", "The user's money plan, payday by payday: pay, the bills that come out of it, savings, and what's left for food, going out and the rest, with suggestions. Use it to add or change bills (any kind, several at once), say which paydays a bill does or doesn't come out of ('I pay rent in two halves', 'not paying rent from this payday', 'rent comes out of the 15th and 29th'), one-off bills, a payday that brings in more or less, what they want to spend on something, and, with no arguments, whenever they ask how much they can spend or how to budget. 'payday' shows a later one.",
            obj("bills" to list("Bills to add or change; leave out whatever isn't changing", obj("name" to str("Rent, Phone…"), "amount" to num("Pounds each time (each week, month…): the whole bill, not a half of it"), "every" to choice("How often it's paid", "week", "fortnight", "month", "year", "once"),
                    "day" to int("Day of the month it goes out, if they said"), "paydays_a_month" to int("A monthly bill paid from only so many paydays a month, in equal parts: 2 for 'two halves', 1 for 'all from one payday'; 0 to spread it over every payday"), "from_last" to bool("true if it comes out of the last payday(s) of the month, not the first"),
                    "due" to str("When a one-off is due, YYYY-MM-DD"), "starts" to str("First day of it, if it hasn't begun, YYYY-MM-DD"), "ends" to str("Last day of it, if it's stopping, YYYY-MM-DD"), "new_amount" to num("What it's changing to, later on"), "new_from" to str("When it changes, YYYY-MM-DD"), required = listOf("name"))),
                "spending" to list("What they've decided to spend on food, going out and so on, every payday", obj("name" to str("Food, Going out, Clothes…"), "amount" to num("Pounds each time"), "every" to choice("How often", "week", "fortnight", "month", "year"), required = listOf("name", "amount", "every"))),
                "one_payday" to list("Changes to just one payday", obj("name" to str("The bill or spending; 'pay' for what comes in"), "payday" to str("Which: 'this', 'next', or its date YYYY-MM-DD"), "what" to choice("skip: that bill doesn't come out of it; use: it does; usual: undo either; paid: that bill's been paid; amount: this much, for spending or pay; extra: this much more pay", "skip", "use", "usual", "paid", "amount", "extra"), "amount" to num("Pounds, for amount and extra"), required = listOf("name", "payday", "what"))),
                "remove" to list("Names of bills or spending to take off (spending goes back to a suggestion)", str("Name")), "pay" to num("What they usually take home each payday, in pounds, if they say"), "payday" to str("The payday to look at: 'this', 'next', or a date YYYY-MM-DD"))) { a ->
            val before = Budget.book(activity)
            val setup = Pay.setup(activity)
            val periods = setup.periods
            val today = LocalDate.now()
            var b = before
            fun each(k: String) = a.optJSONArray(k)?.let { l -> (0 until l.length()).mapNotNull { l.optJSONObject(it) } }.orEmpty()
            fun JSONObject.named() = s("name")?.trim()?.take(24)?.replaceFirstChar { it.uppercase() }?.takeIf { it.isNotBlank() }
            fun JSONObject.pounds(k: String = "amount") = optDouble(k, 0.0).takeIf { !it.isNaN() && it > 0 && it < 100_000 }
            fun lb(v: Double) = Savings.pounds(v)
            // The payday they mean, as its pay period's last day.
            fun which(w: String?): LocalDate? = when (w?.lowercase()?.trim()) { null, "", "this" -> Budget.first(if (b.empty) b.copy(since = today) else b, today, setup); "next" -> Pay.nextPaid(today.plusDays(1), setup).second; else -> date(w)?.let { Budget.near(it, setup) } }
            fun on(end: LocalDate) = Pay.payday(end, setup).format(dayFmt)
            val done = ArrayList<String>()
            for (o in each("bills")) {
                val n = o.named() ?: continue
                val old = b.bills.firstOrNull { it.name.equals(n, true) }
                val v = o.pounds() ?: old?.amount ?: return@Tool fail("How much is $n?")
                val due = o.s("due")?.let { date(it) ?: return@Tool fail("I couldn't read that date.") }
                val e = if (due != null) Budget.Every.ONCE else o.s("every")?.let { Budget.every(it) } ?: old?.every ?: Budget.Every.MONTH
                if (e == Budget.Every.ONCE && due == null && old?.on == null) return@Tool fail("When is $n due?")
                val parts = if (o.has("paydays_a_month") && !o.isNull("paydays_a_month")) o.optInt("paydays_a_month").coerceIn(0, 2) else old?.parts ?: 0
                val new = (old ?: Budget.Bill(n, v, e)).let { x -> x.copy(amount = v, every = e, day = o.optInt("day").takeIf { it in 1..31 } ?: x.day, parts = if (e == Budget.Every.MONTH) parts else 0, last = if (o.has("from_last")) o.optBoolean("from_last") else x.last,
                    on = due ?: x.on.takeIf { e == Budget.Every.ONCE }, since = if (e == Budget.Every.ONCE) x.since ?: today else null, start = o.s("starts")?.let { date(it) } ?: x.start, end = o.s("ends")?.let { date(it) } ?: x.end,
                    later = o.pounds("new_amount")?.let { m -> date(o.s("new_from"))?.let { it to m } } ?: x.later.takeIf { o.pounds() == null }) }
                b = b.bill(new)
                done += "$n ${lb(v)} ${if (new.on != null) "on ${new.on.format(dayFmt)}" else e.label}" + (when (new.parts) { 1 -> ", all from the ${if (new.last) "last" else "first"} payday of the month"; 2 -> ", half from two paydays a month"; else -> "" }) +
                    (new.later?.let { ", then ${lb(it.second)} from ${it.first.format(dayFmt)}" } ?: "") + (new.start?.takeIf { it.isAfter(today) }?.let { ", from ${it.format(dayFmt)}" } ?: "") + (new.end?.let { ", until ${it.format(dayFmt)}" } ?: "")
            }
            each("spending").forEach { o -> val n = o.named(); val v = o.pounds(); if (n != null && v != null) { val e = Budget.every(o.s("every")).takeIf { it != Budget.Every.ONCE } ?: Budget.Every.FORTNIGHT
                b = b.pot(Budget.Pot(n, Math.round(v * e.times / periods).toDouble(), b.pots.firstOrNull { it.name.equals(n, true) }?.once.orEmpty())); done += "$n ${lb(v)} ${e.label}" } }
            var show = a.s("payday")?.let { which(it) }
            for (o in each("one_payday")) {
                val n = o.named() ?: continue
                val end = which(o.s("payday")) ?: return@Tool fail("Which payday?")
                val what = o.s("what")
                val v = o.pounds()
                val bill = b.bills.firstOrNull { it.name.equals(n, true) }
                show = show ?: end
                if (Regex("pay|wages?|salary|payday", RegexOption.IGNORE_CASE).matches(n)) {
                    if (what == "usual") { b = b.copy(pays = b.pays - end); done += "the usual pay on ${on(end)}"; continue }
                    v ?: return@Tool fail("How much is coming in?")
                    val base = if (what == "extra") Budget.outlook(activity).firstOrNull { it.end == end }?.pay ?: return@Tool fail("What do you usually take home each payday?") else 0.0
                    b = b.copy(pays = b.pays + (end to base + v)); done += "${lb(base + v)} coming in on ${on(end)}"
                } else if (bill != null) when (what) {
                    "skip" -> { b = b.bill(bill.copy(forced = bill.forced + (end to false))); done += "no ${bill.name.lowercase()} from ${on(end)}" }
                    // Named paydays, for a bill that was spread over them all: it comes out of just those from now on.
                    "use" -> { val x = if (bill.every == Budget.Every.MONTH && bill.parts == 0) bill.copy(parts = each("one_payday").count { it.named().equals(n, true) && it.s("what") == "use" }.coerceIn(1, 2)) else bill
                        b = b.bill(x.copy(forced = x.forced + (end to true))); done += "${bill.name.lowercase()} from ${on(end)}" }
                    "paid" -> { b = b.bill(bill.copy(paid = bill.paid + end)); done += "${bill.name} paid" }
                    "usual" -> { b = b.bill(bill.copy(forced = bill.forced - end, paid = bill.paid - end)); done += "${bill.name} back to usual on ${on(end)}" }
                    else -> return@Tool fail("Change ${bill.name} itself, or leave it out of that payday?")
                } else {
                    val pot = b.pots.firstOrNull { it.name.equals(n, true) } ?: Budget.Pot(n, null)
                    if (what == "usual") b = b.pot(pot.copy(once = pot.once - end))
                    else { if (what != "amount") return@Tool fail("There's no bill called \"$n\". There's: ${b.bills.joinToString(", ") { it.name }.ifEmpty { "none yet" }}."); v ?: return@Tool fail("How much for $n?"); b = b.pot(pot.copy(once = pot.once + (end to v))) }
                    done += if (what == "usual") "$n back to usual on ${on(end)}" else "${lb(v!!)} for ${n.lowercase()} on ${on(end)}"
                }
            }
            val off = a.optJSONArray("remove")?.let { l -> (0 until l.length()).map { l.optString(it).trim() } }.orEmpty()
            off.forEach { n -> if (b.bills.any { it.name.equals(n, true) } || b.pots.any { it.name.equals(n, true) }) { b = b.without(n); done += "$n taken off" } else return@Tool fail("There's no \"$n\" on the plan. There's: ${(b.bills.map { it.name } + b.pots.map { it.name }).joinToString(", ").ifEmpty { "nothing yet" }}.") }
            a.optDouble("pay", 0.0).takeIf { !it.isNaN() && it > 0 && it < 100_000 }?.let { b = b.paid(it); done += "${lb(it)} a payday" }
            if (done.isEmpty() && (each("bills") + each("spending") + each("one_payday")).isNotEmpty()) return@Tool fail("I need a name and an amount.")
            if (done.isNotEmpty()) Budget.save(activity, b)
            val all = Budget.outlook(activity)
            val p = all.firstOrNull { it.end == show } ?: all.first()
            val undo = undoable { Budget.save(activity, before); "Put your money plan back as it was." }
            val free = p.free
            val said = (if (done.isEmpty()) "" else "Got it: ${done.joinToString("; ")}. ") + when {
                free == null -> "Roughly what do you take home each payday? Then I can work out what's left."
                free < 0 -> "On ${p.payday.format(dayFmt)}, bills (${lb(p.bills)}) and savings (${lb(p.savings)}) come to **${lb(-free)} more** than your pay."
                p.now && p.spent > 0 -> "You've got **${lb(Math.floor(p.left!!))}** left of ${lb(free)} until ${p.until.format(dayFmt)}, about ${lb(Math.floor(p.left!!.coerceAtLeast(0.0) / ChronoUnit.DAYS.between(today, p.until).coerceAtLeast(1)))} a day."
                else -> "From ${p.payday.format(dayFmt)}'s pay, " + (if (p.bills + p.savings <= 0) "with nothing coming out" else "after ${listOfNotNull("bills (${lb(p.bills)})".takeIf { p.bills > 0 }, "savings (${lb(p.savings)})".takeIf { p.savings > 0 }).joinToString(" and ")}") + ", you've got **${lb(free)}** to spend until ${p.until.format(dayFmt)}, about ${lb(Math.floor(p.weekly!!))} a week." +
                    p.shares.takeIf { it.isNotEmpty() }?.let { l -> (if (l.any { !it.mine }) " I'd split it " else " That's ") + l.joinToString(", ") { "${it.name.lowercase()} ${lb(it.amount)}" } + "." }.orEmpty()
            } + (p.tips.drop(if (free != null && free < 0) 1 else 0).firstOrNull { free != null || it.say != null }?.let { " " + it.text } ?: "")
            Out(ok("payday" to p.payday.toString(), "lasts_until" to p.until.toString(), "pay" to p.pay, "pay_from" to p.from, "bills" to p.bills, "savings" to p.savings, "to_spend" to free, "to_spend_a_week" to p.weekly, "spent_so_far" to p.spent,
                "bills_this_payday" to JSONArray(p.lines.map { ok("name" to it.bill.name, "amount" to it.amount, "paid" to it.paid) }), "all_bills" to JSONArray(b.bills.map { ok("name" to it.name, "amount" to it.amount, "every" to it.every.name.lowercase(), "day" to it.day, "paydays_a_month" to it.parts.takeIf { n -> n > 0 }, "due" to it.on?.toString()) }),
                "split" to JSONArray(p.shares.map { ok("name" to it.name, "amount" to it.amount, "set_by_user" to it.mine, "spent" to it.spent) }), "next_paydays" to JSONArray(all.map { ok("payday" to it.payday.toString(), "bills" to it.bills, "savings" to it.savings, "to_spend" to it.free) }), "suggestions" to JSONArray(p.tips.map { it.text })),
                Card("Money plan · ${p.payday.format(dayFmt)}", free?.let { (if (it < 0) "−" else "") + lb(Math.abs(it)) + if (it < 0) " short" else " to spend" }, listOfNotNull(p.pay?.let { Card.Row("Pay", lb(it)) }) + p.lines.take(6).map { Card.Row(it.bill.name, if (it.amount > 0) "−" + lb(Math.ceil(it.amount)) + (if (it.paid) " ✓" else "") else "not this one") } +
                    listOfNotNull(Card.Row("Savings", "−${lb(p.savings)}").takeIf { p.savings > 0 }) + (if (free == null) emptyList() else all.filter { it.payday.isAfter(p.payday) }.take(2).map { Card.Row("Then ${it.payday.format(dayFmt)}", "${lb(it.free ?: 0.0)} to spend") }),
                    p.tips.filter { it.say != null }.take(2).map { Act(it.label!!, "say", it.say!!) } + listOfNotNull(Act("Open my plan", "intent", "plan"), undo.takeIf { done.isNotEmpty() }), good = free != null && free >= 0), said)
        },

        Tool("move_payday", "Moves one payday, just this once: 'we're paid a day early because of New Year' (days: -1), 'payday's Thursday this time' (to). The paydays after it stay on their usual Fridays. 'Payday's back to normal': usual. The countdown, the savings reminder and money-a-day all follow it.",
            obj("to" to str("The day it's paid instead, YYYY-MM-DD"), "days" to int("Or how many days from the usual day: -1 is a day early, 1 a day late"), "which" to str("Which payday, by its usual date YYYY-MM-DD, if not the next one"), "usual" to bool("true to put it back on its usual day"))) { a ->
            val setup = Pay.setup(activity)
            val today = LocalDate.now()
            val to = a.s("to")?.let { date(it) ?: return@Tool fail("I couldn't read that date.") }
            val days = a.optInt("days", 0)
            val back = a.optBoolean("usual")
            if (to == null && days == 0 && !back) return@Tool fail("Which day are you getting paid?")
            val end = a.s("which")?.let { date(it) }?.let { Pay.periodPaidNear(it, setup) } ?: when {
                to != null -> Pay.periodPaidNear(to, setup)
                back -> setup.moved.filter { (e, d) -> !d.isBefore(today) || !Pay.usualPayday(e).isBefore(today) }.keys.minOrNull()
                    ?: return@Tool Out(ok("moved" to false), said = "Payday's already on its usual day: ${Pay.payday(Pay.nextPaid(today, setup).second, setup).format(dayFmt)}.")
                else -> Pay.nextPaid(today, setup).second
            }
            val usual = Pay.usualPayday(end)
            val day = if (back) usual else to ?: usual.plusDays(days.toLong())
            if (Math.abs(ChronoUnit.DAYS.between(usual, day)) > 7) return@Tool fail("That's more than a week from the usual payday, ${usual.format(dayFmt)}. Is that the right date?")
            if (day.isBefore(today.minusDays(7))) return@Tool fail("That payday's been and gone.")
            val was = Pay.payday(end, setup)
            val goals = Savings.all(activity)
            Pay.movePayday(activity, end, day)
            PayDay.settle(activity)
            val after = Pay.setup(activity)
            val following = Pay.payday(Pay.periodOf(end.plusDays(1), after).second, after)
            val due = Savings.due(Savings.all(activity), today, after)?.takeIf { it.payday == day }
            val undo = undoable { Pay.movePayday(activity, end, was); Savings.save(activity, goals); "Payday's back on ${was.format(dayFmt)}." }
            Out(ok("payday" to day.toString(), "usual_day" to usual.toString(), "one_off" to (day != usual), "payday_after" to following.toString()),
                Card(if (day == usual) "Payday back to usual" else "Payday moved", day.format(dayFmt), listOfNotNull(Card.Row("Usually", usual.format(dayFmt)).takeIf { day != usual }, Card.Row("The one after", following.format(dayFmt)), due?.let { Card.Row("Put aside that day", Savings.pounds(it.put)) }), listOf(undo), good = true),
                (if (day == usual) "Payday's on its usual day, **${day.format(dayFmt)}**." else "Payday's **${day.format(dayFmt)}** instead of ${usual.format(dayFmt)}, just this once. The one after is ${following.format(dayFmt)}${if (following == Pay.usualPayday(Pay.periodOf(end.plusDays(1), after).second)) " as usual" else ""}.") +
                    (due?.let { " I'll remind you about the ${Savings.pounds(it.put)} that day." } ?: ""))
        },

        Tool("get_payslips", "The user's real payslips saved so far (newest first), with take-home and the main lines.", obj()) { _ ->
            val list = Payslips.all(activity).reversed()
            if (list.isEmpty()) return@Tool Out(ok("payslips" to JSONArray(), "note" to "None saved yet: they can share a payslip to you (PDF, screenshot or photo)."), said = "No payslips saved yet.")
            Out(ok("payslips" to JSONArray(list.take(12).map { it.json() })),
                Card("Your payslips", null, list.take(8).map { Card.Row("Paid ${it.paid.format(dayFmt)}", money(it.takeHome)) }), "${list.size} payslips saved.")
        },

        Tool("set_balance", "Saves how much money the user has left now ('I've got 300 left till payday'), so the Money widget shows what that is a day until payday. Spending they log afterwards comes off it. amount 0 with clear=true removes it.",
            obj("amount" to num("Money left, in pounds"), "clear" to bool("Remove the balance"), required = listOf("amount"))) { a ->
            if (a.optBoolean("clear")) {
                Spending.setBalance(activity, null)
                com.eldablos.crimson.money.MoneyWidget.refresh(activity)
                return@Tool Out(ok("cleared" to true), said = "Cleared.")
            }
            val amount = a.optDouble("amount").takeIf { !it.isNaN() && it >= 0 } ?: return@Tool fail("I couldn't read the amount.")
            Spending.setBalance(activity, amount)
            com.eldablos.crimson.money.MoneyWidget.refresh(activity)
            val setup = Pay.setup(activity)
            val payday = Pay.payday(Pay.nextPaid(LocalDate.now(), setup).second, setup)
            val per = Spending.perDay(amount, LocalDate.now(), payday)
            val days = ChronoUnit.DAYS.between(LocalDate.now(), payday).coerceAtLeast(1)
            Out(ok("left" to amount, "payday" to payday.toString(), "days" to days, "per_day" to Math.round(per * 100) / 100.0),
                Card("Until payday", money(Math.round(per * 100) / 100.0) + "/day", listOf(Card.Row("Left now", money(amount)), Card.Row("Payday", "${payday.format(dayFmt)} · $days day${if (days == 1L) "" else "s"}")),
                    note = "On the Money widget now. Tell me what you spend and it comes off."),
                "That's ${money(per)} a day until ${payday.format(dayFmt)}.")
        },

        Tool("set_work_alarms", "Sets the user's work alarms: Crimson's own alarms (not the Clock app), which follow their shifts using their routine (how long before, how many, how far apart). With no date: turns on automatic work alarms for every shift and shows the next one's. With a date: makes sure that shift has them. Moving or removing shifts moves or removes the alarms by itself, so there are never duplicates. Call it straight away without asking.",
            obj("date" to str("The shift's date, YYYY-MM-DD; omit for every shift (and the next one shown)"))) { a ->
            val planned = Shifts.all(activity)
            val asked = date(a.s("date"))
            if (asked != null) {
                if (planned[asked] == null) return@Tool fail("There's no shift on ${asked.format(dayFmt)}.")
                Holiday.on(activity, asked)?.let { return@Tool fail("They're on holiday on ${asked.format(dayFmt)} (until ${Holiday.day(it.to)}), so its work alarms are off. End or shorten the holiday with set_holiday, or set an ordinary alarm.") }
                Alarms.want(activity, asked)
                if (asked in Alarms.skipped(activity)) Alarms.setSkipped(activity, asked, false)
            } else Alarms.set(activity, "auto", true)
            Alarms.syncWork(activity)
            val d = asked ?: Shifts.next(Holiday.working(activity), System.currentTimeMillis(), zone)?.first ?: return@Tool fail("There are no shifts coming up to set alarms for.")
            val shift = planned[d] ?: return@Tool fail("There's no shift on ${d.format(dayFmt)}.")
            val set = Alarms.forShift(activity, d)
            if (set.isEmpty()) return@Tool fail("The alarms for ${d.format(dayFmt)}'s shift would already have gone off.")
            if (!Reminders.canNotify(activity)) host.requestPermission(Manifest.permission.POST_NOTIFICATIONS)
            val bits = arrayListOf(Nudges.headsLine(activity, d, shift))
            val when_ = dayName(d).replaceFirstChar { it.uppercase() }
            Out(ok("set" to JSONArray(set.map { it.time.format(hm) }), "for_shift" to "$d ${shift.start.format(hm)}", "automatic_for_all_shifts" to Alarms.auto(activity), "morning" to bits.joinToString("; ")),
                Card("✓ ${set.size} alarm${if (set.size == 1) "" else "s"} set · $when_", set.first().time.format(hm), emptyList(), listOf(Act("Alarms", "alarms")), good = true,
                    chips = set.map { it.time.format(hm) }, note = bits.joinToString(" · ")),
                "Done: ${set.size} alarm${if (set.size == 1) "" else "s"} for ${dayName(d)}'s ${shift.start.format(hm)} shift, from ${set.first().time.format(hm)}." +
                    if (asked == null) " They'll follow your shifts from now on." else "")
        },

        Tool("skip_work_alarms", "Turns off the work alarms for one shift ('no alarms Saturday', 'I'm up already'), or back on with on=true.",
            obj("date" to str("The shift's date, YYYY-MM-DD"), "on" to bool("true to turn them back on"), required = listOf("date"))) { a ->
            val d = date(a.s("date")) ?: return@Tool fail("I couldn't read the date.")
            val on = a.optBoolean("on")
            Alarms.setSkipped(activity, d, !on)
            Out(ok("date" to d.toString(), "alarms_on" to on), said = if (on) "Work alarms back on for ${dayName(d)}." else "No work alarms for ${dayName(d)}.")
        },

        Tool("set_alarm", "Sets a real, ringing alarm (Crimson's alarm clock) for anything: waking up, taking medicine, leaving for an appointment, a reminder that must ring loudly. Once (the next time it's that time, or on a given date) or on chosen days. Several in one go: 'three alarms from 9:05 every 5 minutes' is ONE call with time 09:05, count 3, every_minutes 5; different times (7, 7:30 and 8) go in times. Always give it a short label saying what it's for.",
            obj("time" to str("HH:MM, 24-hour; the first one when there are several"), "count" to int("How many alarms, for a run of them"), "every_minutes" to int("Minutes between them, for a run"), "times" to list("Several separate times, HH:MM", str("HH:MM")), "label" to str("What it's for, e.g. Dentist, Take meds"), "date" to str("YYYY-MM-DD for a particular day (omit for the next time it comes round)"), "days" to list("Days it repeats on (omit for once)", choice("A day", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY")),
                )) { a ->
            val listed = a.optJSONArray("times")?.let { arr -> (0 until arr.length()).mapNotNull { time(arr.optString(it)) } }.orEmpty()
            val t = time(a.s("time")) ?: listed.firstOrNull() ?: return@Tool fail("I couldn't read that time.")
            val days = a.optJSONArray("days")?.let { arr -> (0 until arr.length()).mapNotNull { runCatching { java.time.DayOfWeek.valueOf(arr.getString(it).uppercase()) }.getOrNull() } }.orEmpty().toSet()
            val on = date(a.s("date"))
            if (on != null && on.atTime(t).isBefore(LocalDateTime.now())) return@Tool fail("${on.format(dayFmt)} at ${t.format(hm)} has already passed.")
            val count = a.optInt("count", 1)
            val every = a.optInt("every_minutes", 0).takeIf { it > 0 } ?: 5
            val clocks = (if (listed.size > 1) listed else if (count > 1) (0 until count.coerceAtMost(Alarms.MAX_SERIES)).map { t.plusMinutes(it * every.toLong()) } else listOf(t)).distinct()
            if (clocks.size > 1) {
                val label = a.s("label") ?: "Alarm"
                val now = LocalDateTime.now()
                val made = if (days.isNotEmpty()) clocks.map { Alarms.addOwn(activity, it, label, days) }
                    else {
                        val at = if (listed.size > 1) clocks.map { on?.atTime(it) ?: Alarms.nextAt(it, emptySet(), now) }.filter { it.isAfter(now) }
                            else Alarms.series(on?.atTime(t) ?: Alarms.nextAt(t, emptySet(), now), count, every, now)
                        Alarms.addSeries(activity, at, label)
                    }
                if (made.isEmpty()) return@Tool fail("Those times have already passed.")
                if (!Reminders.canNotify(activity)) host.requestPermission(Manifest.permission.POST_NOTIFICATIONS)
                val undoAll = undoable { made.forEach { Alarms.remove(activity, it.id) }; "Removed all ${made.size} alarms." }
                val times = made.map { it.time.format(hm) }
                return@Tool Out(ok("set" to JSONArray(times), "how_many" to made.size, "first_rings" to Alarms.describe(made.first())),
                    Card("✓ ${made.size} alarms set", times.first(), listOf(Card.Row(label, Alarms.describe(made.first()).substringAfter(' '))), listOf(Act("Alarms", "alarms"), undoAll), good = true, chips = times),
                    "${made.size} alarms set: ${times.dropLast(1).joinToString(", ")} and ${times.last()}.")
            }
            val al = Alarms.addOwn(activity, t, a.s("label") ?: "Alarm", days, on)
            if (!Reminders.canNotify(activity)) host.requestPermission(Manifest.permission.POST_NOTIFICATIONS)
            val undo = undoable { Alarms.remove(activity, al.id); "Removed the ${t.format(hm)} alarm." }
            Out(ok("set" to t.format(hm), "rings" to Alarms.describe(al)), Card("✓ Alarm set", t.format(hm), listOf(Card.Row(al.label, Alarms.describe(al).substringAfter(' '))), listOf(Act("Alarms", "alarms"), undo), good = true),
                "Alarm set for ${Alarms.describe(al)}.")
        },

        Tool("list_alarms", "The user's alarms (work ones and their own): times, what for, on or off.", obj()) { _ ->
            val all = Alarms.all(activity)
            Out(ok("alarms" to JSONArray(all.map { ok("time" to it.time.format(hm), "when" to Alarms.describe(it), "label" to it.label, "on" to it.enabled, "kind" to it.kind) })),
                Card("Your alarms", Alarms.next(activity)?.let { java.time.Instant.ofEpochMilli(it.due()).atZone(zone).toLocalTime().format(hm) },
                    all.filter { it.enabled }.take(10).map { Card.Row(it.label, Alarms.describe(it)) }.ifEmpty { listOf(Card.Row("None on", "")) }, listOf(Act("Alarms", "alarms"))),
                "${all.count { it.enabled }} alarms on.")
        },

        Tool("cancel_alarm", "Switches off one of the user's own alarms by its time (HH:MM).", obj("time" to str("HH:MM"), required = listOf("time"))) { a ->
            val t = time(a.s("time")) ?: return@Tool fail("I couldn't read that time.")
            val hit = Alarms.all(activity).firstOrNull { it.kind != "work" && it.time == t && it.enabled } ?: return@Tool fail("There's no alarm of yours at ${t.format(hm)} switched on.")
            Alarms.setEnabled(activity, hit.id, false)
            Out(ok("off" to t.format(hm)), said = "Switched off the ${t.format(hm)} alarm.")
        },

        Tool("set_timer", "Starts a countdown timer in the Clock app.", obj("minutes" to num("How long, in minutes"), "label" to str("What it's for"), required = listOf("minutes"))) { a ->
            val minutes = a.optDouble("minutes", 0.0).takeIf { !it.isNaN() && it > 0 } ?: return@Tool fail("How long should the timer be?")
            val secs = (minutes * 60).toInt().coerceIn(1, 24 * 3600)
            if (!start(Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH, secs).putExtra(AlarmClock.EXTRA_SKIP_UI, true).putExtra(AlarmClock.EXTRA_MESSAGE, a.s("label") ?: "Timer")))
                return@Tool fail("The Clock app wouldn't start the timer.")
            Out(ok("started_seconds" to secs), said = "Timer started.")
        },

        Tool("show_alarms", "Opens Crimson's alarms screen (work alarms, the user's own, sound and volume).", obj()) {
            start(Intent(activity, com.eldablos.crimson.alarm.AlarmsActivity::class.java))
            Out(ok("opened" to true), said = "Opened your alarms.")
        },

        Tool("add_reminder", "Sets a reminder: a notification on the phone (not a calendar event) at a time, or when the user comes near a shop, whichever is first. Can repeat (by time only). For food shopping their Kitchen shopping list is put in it by itself.",
            obj("text" to str("What to remind them of"), "at" to str("When: YYYY-MM-DDTHH:MM, local time. With near it's the latest it should wait; leave it out if they gave no time"),
                "near" to str("Only to remind them when they're close to a shop: 'any' for any food shop, or the chain they named (Lidl)"), "repeat" to choice("How it repeats", "none", "daily", "weekdays", "weekly"), required = listOf("text"))) { a ->
            val now = LocalDateTime.now()
            val near = a.s("near")?.let { NearShop.wanted(it) }
            val at = a.s("at")?.let { runCatching { LocalDateTime.parse(it.take(16)) }.getOrNull() ?: return@Tool fail("I couldn't read the time \"$it\".") } ?: (if (near != null) NearShop.fallback(now) else return@Tool fail("When should I remind you? Give me a time, or say when you're near a shop."))
            val repeat = if (near != null) "none" else a.s("repeat") ?: "none"
            if (repeat == "none" && !at.isAfter(now)) return@Tool fail("That time has already passed.")
            val first = if (at.isAfter(now)) at else Reminders.next(at, repeat, now) ?: at
            val r = Reminders.add(activity, a.optString("text"), first, repeat, near = near)
            if (!Reminders.canNotify(activity)) host.requestPermission(Manifest.permission.POST_NOTIFICATIONS)
            val snag = near?.let { NearShop.problem(activity, later = first.toLocalDate() != now.toLocalDate()) }
            if (near != null && !Where.allowed(activity)) host.requestPermission(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
            val undo = undoable { Reminders.cancel(activity, r.id); "Reminder cancelled." }
            val clock = first.format(hm) + if (first.toLocalDate() == now.toLocalDate()) "" else " on ${dayName(first.toLocalDate())}"
            val rows = if (near == null) listOf(Card.Row(r.text, Reminders.describe(r))) else listOf(Card.Row(r.text, ""), Card.Row("When you're near", NearShop.called(near)), Card.Row("If you don't pass one", clock))
            Out(ok("id" to r.id, "when" to Reminders.describe(r), "notifications_allowed" to Reminders.canNotify(activity), "in_the_way" to snag),
                Card("✓ Reminder set", null, rows, listOf(Act("My reminders", "say", "What reminders have I got?"), undo), good = true, note = snag),
                (if (near == null) "I'll remind you ${Reminders.describe(r)}." else "I'll remind you when you're near ${NearShop.called(near)}, or at $clock if you haven't passed one.") + (snag?.let { " $it" } ?: ""))
        },

        Tool("list_reminders", "The reminders that are set.", obj()) {
            val all = Reminders.all(activity)
            Out(ok("reminders" to JSONArray(all.map { ok("id" to it.id, "text" to it.text, "when" to Reminders.describe(it)) })),
                if (all.isEmpty()) null else Card("Reminders", "${all.size}", all.map { Card.Row(it.text, Reminders.describe(it)) }), if (all.isEmpty()) "No reminders set." else "${all.size} reminders.")
        },

        Tool("cancel_reminder", "Cancels a reminder, by its id or some of its words.", obj("which" to str("The reminder's id or words from it"), required = listOf("which"))) { a ->
            val r = Reminders.find(activity, a.optString("which")) ?: return@Tool fail("I couldn't find that reminder.")
            Reminders.cancel(activity, r.id)
            Out(ok("cancelled" to r.text), said = "Cancelled \"${r.text}\".")
        },

        Tool("get_calendar", "Events in the user's calendar between two dates (defaults to the next 7 days).", obj("from" to str("YYYY-MM-DD"), "to" to str("YYYY-MM-DD"))) { a ->
            if (activity.checkSelfPermission(Manifest.permission.READ_CALENDAR) != PackageManager.PERMISSION_GRANTED) {
                host.requestPermission(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR)
                return@Tool fail("Calendar access isn't allowed yet: I've asked for it. Try again once it's allowed.")
            }
            val from = date(a.s("from")) ?: LocalDate.now()
            val to = (date(a.s("to")) ?: from.plusDays(7)).coerceAtMost(from.plusDays(92))
            val out = JSONArray()
            val rows = ArrayList<Card.Row>()
            val uri = CalendarContract.Instances.CONTENT_URI.buildUpon().appendPath(from.atStartOfDay(zone).toInstant().toEpochMilli().toString())
                .appendPath(to.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli().toString()).build()
            activity.contentResolver.query(uri, arrayOf(CalendarContract.Instances.TITLE, CalendarContract.Instances.BEGIN, CalendarContract.Instances.END, CalendarContract.Instances.ALL_DAY,
                CalendarContract.Instances.EVENT_LOCATION), null, null, CalendarContract.Instances.BEGIN + " ASC")?.use { c ->
                while (c.moveToNext() && out.length() < 60) {
                    val allDay = c.getInt(3) == 1
                    val begin = java.time.Instant.ofEpochMilli(c.getLong(1)).atZone(if (allDay) java.time.ZoneOffset.UTC else zone)
                    val end = java.time.Instant.ofEpochMilli(c.getLong(2)).atZone(if (allDay) java.time.ZoneOffset.UTC else zone)
                    val title = c.getString(0).orEmpty().ifBlank { "(no title)" }
                    out.put(ok("title" to title, "date" to begin.toLocalDate().toString(), "start" to if (allDay) "all day" else begin.format(hm), "end" to if (allDay) null else end.format(hm), "where" to c.getString(4)))
                    if (rows.size < 10) rows += Card.Row(title, begin.toLocalDate().format(dayFmt) + if (allDay) "" else " · ${begin.format(hm)}")
                }
            }
            Out(ok("events" to out), if (rows.isEmpty()) null else Card("Calendar", null, rows), if (out.length() == 0) "Nothing in the calendar then." else "${out.length()} events.")
        },

        Tool("add_calendar_event", "Adds an event to the user's own calendar (appointments, plans). For work shifts use set_shifts instead; for nudges use add_reminder.",
            obj("title" to str("What it is"), "start" to str("YYYY-MM-DDTHH:MM, or YYYY-MM-DD for an all-day event"), "end" to str("YYYY-MM-DDTHH:MM; omit for one hour"), "where" to str("Place"), required = listOf("title", "start"))) { a ->
            if (!Shifts.canWrite(activity)) {
                host.requestPermission(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR)
                return@Tool fail("Calendar access isn't allowed yet: I've asked for it. Try again once it's allowed.")
            }
            val raw = a.optString("start")
            val allDay = raw.length <= 10
            val begin = if (allDay) date(raw)?.atStartOfDay() else runCatching { LocalDateTime.parse(raw.take(16)) }.getOrNull()
            begin ?: return@Tool fail("I couldn't read the start \"$raw\".")
            // An all-day event ends the morning after its last day; a timed one must end after it starts.
            val end = if (allDay) (date(a.s("end"))?.takeIf { !it.isBefore(begin.toLocalDate()) } ?: begin.toLocalDate()).plusDays(1).atStartOfDay()
                else a.s("end")?.let { runCatching { LocalDateTime.parse(it.take(16)) }.getOrNull() }?.takeIf { it.isAfter(begin) } ?: begin.plusHours(1)
            val cal = Shifts.calendars(activity).let { list -> list.firstOrNull { it.primary } ?: list.firstOrNull() } ?: return@Tool fail("There's no calendar on the phone to add to.")
            val v = ContentValues().apply {
                put(CalendarContract.Events.CALENDAR_ID, cal.id)
                put(CalendarContract.Events.TITLE, a.optString("title"))
                a.s("where")?.let { put(CalendarContract.Events.EVENT_LOCATION, it) }
                if (allDay) {
                    put(CalendarContract.Events.ALL_DAY, 1)
                    put(CalendarContract.Events.EVENT_TIMEZONE, "UTC")
                    put(CalendarContract.Events.DTSTART, begin.toLocalDate().atStartOfDay(java.time.ZoneOffset.UTC).toInstant().toEpochMilli())
                    put(CalendarContract.Events.DTEND, end.toLocalDate().atStartOfDay(java.time.ZoneOffset.UTC).toInstant().toEpochMilli())
                } else {
                    put(CalendarContract.Events.EVENT_TIMEZONE, zone.id)
                    put(CalendarContract.Events.DTSTART, begin.atZone(zone).toInstant().toEpochMilli())
                    put(CalendarContract.Events.DTEND, end.atZone(zone).toInstant().toEpochMilli())
                }
            }
            val uri = activity.contentResolver.insert(CalendarContract.Events.CONTENT_URI, v) ?: return@Tool fail("The calendar wouldn't take it.")
            val lastDay = end.toLocalDate().minusDays(1)
            val whenText = begin.toLocalDate().format(dayFmt) + if (allDay) (if (lastDay.isAfter(begin.toLocalDate())) " – ${lastDay.format(dayFmt)}" else " · all day") else " · ${begin.format(hm)} – ${end.format(hm)}"
            Out(ok("added" to a.optString("title"), "when" to whenText, "calendar" to cal.name),
                Card("✓ In your calendar", null, listOf(Card.Row(a.optString("title"), whenText)), listOf(Act("Open it", "view", "$uri|"),
                    undoable { activity.contentResolver.delete(uri, null, null); "Taken out of your calendar." }), good = true), "Added to your calendar.")
        },

        Tool("notes", "The user's notes / to-do list: list them, add one, tick one done, untick, or delete one.",
            obj("action" to choice("What to do", "list", "add", "tick", "untick", "delete"), "text" to str("The note's text (to add), or its number or some words from it (to tick, untick or delete)"), required = listOf("action"))) { a ->
            val text = a.s("text")
            when (a.optString("action")) {
                "add" -> { Lists.addNote(activity, text ?: return@Tool fail("What should the note say?")); Out(ok("added" to text), said = "Noted: $text") }
                "tick", "untick", "delete" -> {
                    val line = Lists.findNote(activity, text ?: return@Tool fail("Which note?")) ?: return@Tool fail("I couldn't find a note like \"$text\".")
                    val shown = line.removePrefix(Lists.DONE)
                    when (a.optString("action")) {
                        "delete" -> { Lists.removeNote(activity, line); Out(ok("deleted" to shown), said = "Deleted \"$shown\".") }
                        "tick" -> { Lists.tickNote(activity, line, true); Out(ok("ticked" to shown), said = "Ticked off \"$shown\".") }
                        else -> { Lists.tickNote(activity, line, false); Out(ok("unticked" to shown), said = "Unticked \"$shown\".") }
                    }
                }
                else -> {
                    val all = Lists.notes(activity)
                    Out(ok("notes" to JSONArray(all.mapIndexed { i, n -> ok("number" to i + 1, "text" to n.removePrefix(Lists.DONE), "done" to n.startsWith(Lists.DONE)) })),
                        if (all.isEmpty()) null else Card("Notes", null, all.mapIndexed { i, n -> Card.Row("${i + 1}. ${n.removePrefix(Lists.DONE)}", if (n.startsWith(Lists.DONE)) "✓" else "") }), if (all.isEmpty()) "No notes." else "${all.size} notes.")
                }
            }
        },

        Tool("habits", "The user's daily habits: list them with today's state and streaks, tick or untick one for today, add or remove one.",
            obj("action" to choice("What to do", "list", "tick", "untick", "add", "remove"), "name" to str("The habit's name (or part of it)"), required = listOf("action"))) { a ->
            val today = LocalDate.now()
            val all = Lists.habits(activity)
            val name = a.s("name")
            fun match() = name?.let { n -> all.firstOrNull { it.name.equals(n, true) } ?: all.firstOrNull { it.name.contains(n, true) || n.contains(it.name, true) } }
            when (a.optString("action")) {
                "add" -> { Lists.setHabits(activity, all + Lists.Habit(name ?: return@Tool fail("What's the habit called?"), emptySet())); Out(ok("added" to name), said = "Added the habit \"$name\".") }
                "remove" -> {
                    val h = match() ?: return@Tool fail("I couldn't find that habit.")
                    if (!host.confirm("Remove the habit \"${h.name}\" and its history?")) return@Tool Out(ok("removed" to false), said = "Left it.")
                    Lists.setHabits(activity, all.filter { it !== h }); Out(ok("removed" to h.name), said = "Removed \"${h.name}\".")
                }
                "tick", "untick" -> {
                    val h = match() ?: return@Tool fail("I couldn't find a habit like \"$name\". They are: ${all.joinToString(", ") { it.name }}.")
                    val done = a.optString("action") == "tick"
                    val updated = Lists.Habit(h.name, if (done) h.done + today else h.done - today)
                    Lists.setHabits(activity, all.map { if (it === h) updated else it })
                    Out(ok("habit" to h.name, "done_today" to done, "streak" to Lists.streak(updated.done, today)), said = if (done) "Ticked \"${h.name}\": ${Lists.streak(updated.done, today)} days running." else "Unticked \"${h.name}\".")
                }
                else -> Out(ok("habits" to JSONArray(all.map { ok("name" to it.name, "done_today" to (today in it.done), "streak_days" to Lists.streak(it.done, today)) })),
                    if (all.isEmpty()) null else Card("Habits", "${all.count { today in it.done }} of ${all.size}", all.map { Card.Row(it.name, if (today in it.done) "✓ done" else "to do") }), "${all.count { today in it.done }} of ${all.size} done today.")
            }
        },

        Tool("countdowns", "Countdowns to dates the user cares about: list them, add one, or remove one.",
            obj("action" to choice("What to do", "list", "add", "remove"), "name" to str("What it's for"), "date" to str("YYYY-MM-DD (to add)"), required = listOf("action"))) { a ->
            val all = Lists.countdowns(activity)
            val today = LocalDate.now()
            when (a.optString("action")) {
                "add" -> {
                    val d = date(a.s("date")) ?: return@Tool fail("What date is it?")
                    val name = a.s("name") ?: return@Tool fail("What's it for?")
                    Lists.setCountdowns(activity, all.filter { !it.name.equals(name, true) } + Lists.Countdown(name, d, today))
                    Out(ok("added" to name, "days_to_go" to ChronoUnit.DAYS.between(today, d)), said = "${ChronoUnit.DAYS.between(today, d)} days until $name.")
                }
                "remove" -> {
                    val c = a.s("name")?.let { n -> all.firstOrNull { it.name.contains(n, true) } } ?: return@Tool fail("I couldn't find that countdown.")
                    Lists.setCountdowns(activity, all.filter { it !== c }); Out(ok("removed" to c.name), said = "Removed the countdown to ${c.name}.")
                }
                else -> {
                    val up = all.filter { !it.date.isBefore(today) }
                    Out(ok("countdowns" to JSONArray(up.map { ok("name" to it.name, "date" to it.date.toString(), "days_to_go" to ChronoUnit.DAYS.between(today, it.date)) })),
                        if (up.isEmpty()) null else Card("Countdowns", null, up.map { Card.Row(it.name, "${ChronoUnit.DAYS.between(today, it.date)} days") }), if (up.isEmpty()) "No countdowns." else "${up.size} countdowns.")
                }
            }
        },

        Tool("spending", "What the user has spent: log something they bought, or total it up between two dates (defaults to this week).",
            obj("action" to choice("What to do", "add", "list"), "amount" to num("Pounds spent (to add)"), "what" to str("What it was on (to add)"), "from" to str("YYYY-MM-DD"), "to" to str("YYYY-MM-DD"), required = listOf("action"))) { a ->
            if (a.optString("action") == "add") {
                val amount = a.optDouble("amount", 0.0).takeIf { !it.isNaN() && it > 0 } ?: return@Tool fail("How much was it?")
                val item = Spending.add(activity, amount, a.s("what") ?: "something")
                val week = Spending.between(activity, Shifts.monday(LocalDate.now()), LocalDate.now()).sumOf { it.amount }
                return@Tool Out(ok("logged" to money(amount), "category" to item.category, "this_week_total" to money(week)), said = "Logged ${money(amount)} on ${item.what}. ${money(week)} this week.")
            }
            val from = date(a.s("from")) ?: Shifts.monday(LocalDate.now())
            val to = date(a.s("to")) ?: LocalDate.now()
            val items = Spending.between(activity, from, to)
            val kinds = Spending.byKind(items)
            Out(ok("from" to from.toString(), "to" to to.toString(), "total" to money(items.sumOf { it.amount }), "by_kind" to JSONArray(kinds.map { ok("kind" to it.first, "total" to money(it.second)) }),
                "items" to JSONArray(items.takeLast(40).map { ok("date" to it.date.toString(), "amount" to money(it.amount), "what" to it.what) })),
                if (items.isEmpty()) null else Card("Spent · ${from.format(dayFmt)} – ${to.format(dayFmt)}", money(items.sumOf { it.amount }), kinds.map { Card.Row(it.first, money(it.second)) }), "${money(items.sumOf { it.amount })} spent.")
        },

        Tool("scan_receipt", "Reads the shop, supermarket or restaurant receipt(s) the user has attached (English, Lithuanian or any language; pounds, euros or other money), and does everything with it: names each item in English, turns it into pounds at that day's rate, logs the spending, and puts the food in their Crimson Kitchen (stock, shopping list, prices). Call it straight away for any receipt; don't read it out yourself.",
            obj("again" to bool("True only if it said the receipt was already in and the user says to add it anyway"))) { a -> scan(a) },

        Tool("log_food", "Logs what the user ate or drank in their Crimson Kitchen food diary, which counts calories and protein against their daily goal, uses up what they have at home and adjusts the rest of the day. For anything they say they had ('I had 2 eggs on toast and a latte', in English or Lithuanian). You estimate the numbers. For a photo of food use log_food_photo instead.",
            obj("items" to list("One per food or drink", obj("name" to str("Short plain English name"), "grams" to num("Weight or millilitres eaten; a normal UK adult portion if not said"), "pieces" to num("How many, for things you count (eggs, slices, rashers)"),
                "kcal" to num("Calories in all of it"), "protein" to num("Grams in all of it"), "carbs" to num("Grams in all of it"), "fat" to num("Grams in all of it"), required = listOf("name", "grams", "kcal", "protein", "carbs", "fat"))),
                "planned" to list("Meals they ate just as planned in Kitchen (then don't repeat those in items)", choice("Meal", "breakfast", "lunch", "snack", "dinner", "evening")),
                "meal" to choice("Which meal; leave out if it's just now or not clear", "breakfast", "lunch", "snack", "dinner", "evening"), "date" to str("YYYY-MM-DD if it wasn't today"))) { a ->
            logFood(a)
        },

        Tool("log_food_photo", "Looks at the photo(s) the user attached of food or drink (a plate, a takeaway, a kebab, a packet or its label), works out what it is and its calories, protein, carbs and fat part by part, and logs it in their Crimson Kitchen food diary. Call it straight away for any photo of food; don't estimate from the photo yourself. Pass on anything they said about it.",
            obj("note" to str("What the user said about it: what it is, how much of it they had, where from"), "meal" to choice("Only if they said", "breakfast", "lunch", "snack", "dinner", "evening"), "date" to str("YYYY-MM-DD if it wasn't today"),
                "only_look" to bool("True if they only want to know what's in it ('how many calories is this?', 'should I eat this?') and haven't said they're eating it"))) { a ->
            val files = fresh.ifEmpty { host.attachments().takeLast(1) }.filter { !it.isPdf }
            val r = Plates.read(activity, files.map { it.file.readBytes() }, a.s("note").orEmpty())
            val seen = r.seen ?: return@Tool fail(r.error ?: "I couldn't make that out.")
            val doubt = if (seen.fromWords) "Worked out from your words: the photo couldn't be looked at" else if (seen.sure == "high" && seen.unsure == null) "Estimated from the photo" else "Estimated from the photo" + (seen.unsure?.let { ". Not sure about: $it" } ?: "")
            if (a.optBoolean("only_look")) {
                val all = Plates.multiply(seen.items, seen.portions)
                val l = (0 until all.length()).map { all.getJSONObject(it) }
                fun sum(k: String) = l.sumOf { it.optDouble(k, 0.0).takeIf { v -> !v.isNaN() } ?: 0.0 }.toInt()
                return@Tool Out(ok("not_logged" to true, "dish" to seen.dish, "items" to all, "unsure" to seen.unsure, "day_now" to brief(Kitchen.peek(activity))),
                    Card(seen.dish, "≈ ${kc(sum("kcal"))} kcal", l.map { Card.Row(foodRow(it), "${kc(it.optInt("kcal"))} kcal") }, listOf(Act("I'm having it, log it", "say", "I'm having it: log those with log_food")), note = "Protein ${sum("protein")} g · $doubt"),
                    "That looks like ${seen.dish.replaceFirstChar { it.lowercase() }}: about ${kc(sum("kcal"))} kcal and ${sum("protein")} g of protein.")
            }
            logFood(JSONObject().put("items", seen.items).put("meal", a.s("meal") ?: seen.meal ?: JSONObject.NULL).put("date", a.s("date") ?: JSONObject.NULL), seen.dish, doubt, seen.portions)
        },

        Tool("change_food", "Corrects something already in the food diary: a different amount ('it was 3 eggs, not 2': times 1.5), different calories ('the packet says 420'), or takes it out ('I didn't eat the crisps', 'remove the latte').",
            obj("which" to str("The food, in its words from the diary; 'last' is everything in the last thing logged ('I only had half of that': last, times 0.5); 'all' with remove clears the day"), "remove" to bool("True to take it out"), "times" to num("Multiply the amount by this"), "grams" to num("The right weight"), "kcal" to num("The right calories"), "date" to str("YYYY-MM-DD if not today"), required = listOf("which"))) { a ->
            val id = Kitchen.id("c")
            val e = JSONObject().put("id", id).put("type", "fix")
            for (k in listOf("which", "remove", "times", "grams", "kcal", "date")) if (!a.isNull(k)) e.put(k, a.get(k))
            val k = Kitchen.send(activity, e)
            k.error?.let { return@Tool fail(it) }
            if (k.later) return@Tool Out(ok("saved" to true, "note" to later), said = "Noted. $later")
            val r = k.result(id) ?: return@Tool fail("Kitchen didn't take that in.")
            r.s("error")?.let { return@Tool fail(it) }
            val names = (r.optJSONArray("removed") ?: r.optJSONArray("changed"))?.let { x -> (0 until x.length()).map { x.optString(it) } } ?: emptyList()
            val said = if (r.has("removed")) "${names.joinToString(", ")} taken out." else "${names.joinToString(", ")} is ${kc(r.optInt("kcal"))} kcal now."
            Out(ok("done" to true, "result" to r, "day_now" to brief(k.report)), foodCard("✓ Corrected", k.report, names.map { Card.Row(it, if (r.has("removed")) "removed" else "${kc(r.optInt("kcal"))} kcal") }, listOf(kitchenUndo(id, "Put back as it was."))), "$said ${dayLine(k.report)}")
        },

        Tool("last_meal", "The last thing logged in the food diary: checks in the diary itself how many times it's counted ('did you count that twice?', 'is it in Kitchen?'), and makes it more ('I had it twice': portions 2; 'I had the same again': more 1). Always use it for those; never answer them from memory.",
            obj("portions" to num("How many they had in all, if it should be that many"), "more" to num("How many more to add"))) { a ->
            val last = Plates.last(activity) ?: return@Tool fail("I haven't logged any food since midnight. Use food_today to see what's in the diary.")
            val now = Kitchen.report(activity)
            now.error?.let { return@Tool fail(it) }
            val r = now.report ?: return@Tool fail("Kitchen didn't answer, so I can't check. Open it once and ask me again.")
            val have = last.counted(r.optJSONArray("ate"))
            fun n(k: String) = a.optDouble(k, 0.0).takeIf { !it.isNaN() && it > 0 && it <= 10 }
            val want = n("portions") ?: n("more")?.let { have + it } ?: 0.0
            val dish = last.dish.replaceFirstChar { it.lowercase() }
            if (want > have + .05) return@Tool logFood(JSONObject().put("items", last.items).put("meal", last.meal ?: JSONObject.NULL), last.dish, null, want - have).let { o ->
                if (o.json.has("error") || o.json.has("saved")) return@let o
                Plates.remember(activity, last)
                Out(o.json.put("counted_in_all", want), o.card, "Added ${if (Math.abs(want - have - 1) < .05) "one more" else Plates.num(want - have) + " more"} of $dish, so it's in ${Plates.count(want)}. ${dayLine((o.json.optJSONObject("day_now")))}")
            }
            val each = kc(Math.round(last.each).toInt())
            val said = if (have < .04) "No: ${dish} isn't in your diary now. ${dayLine(r)}" else "In your diary, $dish is counted ${Plates.count(have)}: ${kc(Math.round(last.each * have).toInt())} kcal${if (Math.abs(have - 1) > .04) " ($each each)" else ""}. ${dayLine(r)}"
            Out(ok("dish" to last.dish, "times_counted" to have, "kcal_each" to last.each, "day_now" to brief(r)), foodCard("In your diary", r, listOf(Card.Row(last.dish, if (have < .04) "not counted" else "×${Plates.num(Math.round(have * 10) / 10.0)}"), Card.Row("One portion", "$each kcal")),
                listOf(Act("Add one more", "say", "I had the same again"))), said)
        },

        Tool("food_today", "How the user's food is going, from Crimson Kitchen: calories and protein eaten today against their goal and what's left, what they ate, what's planned, ideas for the next meal that fit what's left (use these for 'what should I eat?'), the last week day by day, what food is at home and what needs using up, the shopping list, and their weight.", obj()) { _ ->
            val k = Kitchen.report(activity)
            k.error?.let { return@Tool fail(it) }
            val r = k.report ?: return@Tool fail("Kitchen didn't answer in time. Open it once and ask me again.")
            val ate = r.optJSONArray("ate")?.let { x -> (0 until x.length()).map { x.getJSONObject(it) } } ?: emptyList()
            val n = r.optJSONObject("next")
            val said = listOfNotNull(if (ate.isEmpty() && r.has("goal")) "Nothing logged yet today: ${kc(r.getJSONObject("goal").optInt("kcal"))} kcal to go." else dayLine(r), nextLine(r)?.let { "Next, $it." },
                "Open Crimson Kitchen once to set your goal.".takeIf { !r.optBoolean("setup", true) }).joinToString(" ")
            Out(brief(r)!!, foodCard("Food today", r, ate.map { Card.Row(it.optString("name"), "${kc(it.optInt("kcal"))} kcal") }, listOfNotNull(Act("What should I eat next?", "say", "What should I eat next?").takeIf { n != null })), said)
        },

        Tool("log_weight", "Logs the user's weight in Crimson Kitchen, which keeps their calorie goal right ('I weighed 72.4 this morning'). Turn stones or pounds into kilos.",
            obj("kg" to num("Weight in kilos"), "date" to str("YYYY-MM-DD if not today"), required = listOf("kg"))) { a ->
            val id = Kitchen.id("w")
            val e = JSONObject().put("id", id).put("type", "weight").put("kg", a.optDouble("kg", 0.0).takeIf { !it.isNaN() } ?: 0.0)
            a.s("date")?.let { e.put("date", it) }
            val k = Kitchen.send(activity, e)
            k.error?.let { return@Tool fail(it) }
            if (k.later) return@Tool Out(ok("saved" to true, "note" to later), said = "Noted. $later")
            val r = k.result(id) ?: return@Tool fail("Kitchen didn't take that in.")
            r.s("error")?.let { return@Tool fail(it) }
            val w = r.optDouble("aWeek").takeIf { !it.isNaN() }
            val goal = k.report?.optJSONObject("weight")?.optDouble("goal")?.takeIf { !it.isNaN() }
            val trend = w?.let { "${if (it >= 0) "Up" else "Down"} about ${"%.2f".format(Locale.ROOT, kotlin.math.abs(it))} kg a week lately." }
            Out(ok("saved" to true, "result" to r, "goal_kg" to goal), Card("✓ Weight", "${r.optDouble("kg")} kg", listOfNotNull(goal?.let { Card.Row("Goal", "$it kg") }), listOf(kitchenUndo(id, "Taken back out.")), good = true, note = trend), "Saved ${r.optDouble("kg")} kg.${trend?.let { " $it" } ?: ""}")
        },

        Tool("search_files", "Searches the files on the user's phone (documents, PDFs, spreadsheets, photos, screenshots, videos, downloads) by name, kind, date words ('last week', 'October') and the text inside Word, Excel and text files. Returns numbered results.",
            obj("query" to str("What to look for, in plain words: e.g. 'payslip pdf october', 'screenshots yesterday'"), required = listOf("query"))) { a ->
            val q = a.optString("query")
            val list = runCatching { Files.search(activity, q, 8) }.getOrDefault(emptyList())
            found = list
            val full = Files.fullAccess()
            val json = ok("results" to JSONArray(list.mapIndexed { i, f -> ok("number" to i + 1, "name" to f.name, "kind" to f.kind, "folder" to f.folder, "modified" to f.date.toString(), "size_kb" to f.size / 1024) }),
                "can_see_all_files" to full)
            if (!full) json.put("note", "Only photos, videos, music and this app's own files are visible until the user allows 'All files access' (button on the card).")
            val acts = ArrayList<Act>()
            if (!full) acts += Act("Allow all files", "intent", "files")
            Out(json, if (list.isEmpty() && full) null else Card(if (list.isEmpty()) "Nothing found" else "Files", if (list.isEmpty()) null else "${list.size}",
                list.map { f -> Card.Row(f.name, "${f.kind} · ${f.date.format(dayFmt)}", Act("Open", "view", "${f.uri}|${f.mime}")) }, acts), if (list.isEmpty()) "Nothing found." else "Found ${list.size}.")
        },

        Tool("read_file", "Reads a file so you can answer questions about it, summarise it or check it: one of the numbered search results, or a file the user attached to the chat (number 0 = the latest attachment). PDFs and pictures are read too.",
            obj("number" to int("The file's number from search_files, or 0 for the latest attachment"), "question" to str("What to find out from it; omit to get its full text"), required = listOf("number"))) { a ->
            val n = a.optInt("number", 0)
            val picked: DocText.Picked = if (n <= 0) host.attachments().lastOrNull() ?: return@Tool fail("Nothing's attached to the chat.")
            else found.getOrNull(n - 1)?.let { f -> DocText.copy(activity, f.uri, f.mime) } ?: return@Tool fail("There's no result number $n: search first.")
            if (picked.file.length() > 7_000_000) return@Tool fail("That file's too big to read (over 7 MB).")
            val text = DocText.text(picked)
            if (text != null) return@Tool Out(ok("name" to picked.name, "text" to text.take(24_000), "cut_short" to (text.length > 24_000)), said = "Read ${picked.name}.")
            // A PDF's own words when the phone can pull them out: no AI needed.
            if (picked.isPdf) DocText.pdfText(picked)?.let { t -> return@Tool Out(ok("name" to picked.name, "text" to t.take(24_000), "cut_short" to (t.length > 24_000)), said = "Read ${picked.name}.") }
            val mime = if (picked.isPdf) "application/pdf" else picked.mime.takeIf { it.contains('/') && !it.endsWith("*") } ?: "image/jpeg"
            val ask = a.s("question") ?: "Write out everything in this file as plain text: every heading, figure, date, name and table row, in order. Don't summarise."
            val sys = "You read files for an assistant. Be exact with every number, date and name. Plain text, no commentary."
            val answer = (if (Gemini.key(activity) != null) Gemini.ask(activity, sys, JSONArray().put(Gemini.inline(picked.file.readBytes(), mime)).put(JSONObject().put("text", ask))) else null)
                // Groq: pictures to a model that can see (a PDF as its first page, as a picture).
                ?: run {
                    val img = if (picked.isPdf) DocText.pdfPages(activity, picked, 1).firstOrNull()?.readBytes() else picked.file.readBytes()
                    img?.let { Groq.ask(activity, sys, ask, android.util.Base64.encodeToString(it, android.util.Base64.NO_WRAP), if (picked.isPdf) "image/jpeg" else mime) }
                }
                ?: return@Tool fail("I couldn't read that file just now.")
            Out(ok("name" to picked.name, "text" to answer.take(24_000)), said = "Read ${picked.name}.")
        },

        Tool("open_file", "Opens one of the numbered search results on the phone, or shares it to another app.",
            obj("number" to int("The file's number from search_files"), "share" to bool("True to share it instead of opening")) ) { a ->
            val f = found.getOrNull(a.optInt("number", 1) - 1) ?: return@Tool fail("There's no result with that number: search first.")
            android.os.Handler(android.os.Looper.getMainLooper()).post { if (a.optBoolean("share")) Files.share(activity, f) else Files.open(activity, f) }
            Out(ok("opened" to f.name), said = "Opened ${f.name}.")
        },

        Tool("weather", "The weather forecast where the user is, for a date (defaults to today): highs, lows, rain chance, and through the day.", obj("date" to str("YYYY-MM-DD"))) { a ->
            if (DashboardStore.place(activity) == null) return@Tool fail("No place is set for the weather yet: tap the place name at the top of the weather screen.")
            val f = Forecast.cached(activity)?.takeIf { System.currentTimeMillis() - it.fetchedAt < 45 * 60_000L } ?: runCatching { Forecast.fetch(activity) }.getOrNull() ?: Forecast.cached(activity)
                ?: return@Tool fail("I couldn't get the forecast just now.")
            val d = date(a.s("date")) ?: LocalDate.now()
            val day = f.dayOf(d) ?: return@Tool fail("The forecast doesn't reach ${d.format(dayFmt)} (it covers about a week).")
            val hours = f.hoursOf(d).filter { it.time.hour % 3 == 0 }
            val json = ok("date" to d.toString(), "summary" to Weather.describe(day.code, true).label, "high_c" to day.high, "low_c" to day.low, "rain_chance_percent" to day.rain, "wind_max_kmh" to day.windMax,
                "through_the_day" to JSONArray(hours.map { ok("time" to it.time.format(hm), "temp_c" to it.temp, "rain_percent" to it.rain, "sky" to Weather.describe(it.code, it.isDay).label) }))
            if (d == LocalDate.now()) json.put("now", ok("temp_c" to f.temp, "feels_like_c" to f.feels, "sky" to Weather.describe(f.code, f.isDay).label))
            Out(json, Card("Weather · ${dayName(d)}", "${day.low}° – ${day.high}°", listOf(Card.Row(Weather.describe(day.code, true).label, "rain ${day.rain}%")) +
                hours.filter { it.time.hour in 6..21 }.map { Card.Row(it.time.format(hm), "${it.temp}° · rain ${it.rain}%") }), "${day.low}° to ${day.high}°, rain ${day.rain}%.")
        },

        Tool("tube", "London Underground, Elizabeth line, Overground and DLR status from TfL for a date (defaults to today), including planned closures; days > 1 covers a stretch (a weekend, a week). The user's own line comes first.",
            obj("date" to str("YYYY-MM-DD"), "days" to int("How many days from that date (1 to 14)"))) { a ->
            val d = date(a.s("date")) ?: LocalDate.now()
            val days = a.optInt("days", 1).coerceIn(1, 14)
            val r = Travel.report(activity, d, fetch = true, days = days) ?: return@Tool fail("TfL didn't answer just now.")
            val commute = Travel.commute(activity, d)
            val mine = commute.mapNotNull { id -> r.lines.firstOrNull { it.id == id } }
            val trouble = r.lines.filter { !it.fine && it.mode != "national-rail" }
            fun line(l: Travel.Line) = ok("line" to Travel.lineName(l), "status" to l.status, "why" to Travel.why(l).ifEmpty { null }, "when" to l.period.ifEmpty { null })
            Out(ok("date" to d.toString(), "days" to days, "users_lines" to JSONArray(mine.map { line(it) }), "disrupted" to JSONArray(trouble.map { line(it) }), "everything_else" to "good service"),
                Card("Tube · ${dayName(d)}${if (days > 1) " + ${days - 1} days" else ""}", if (trouble.isEmpty()) "All good" else "${trouble.size} disrupted",
                    mine.map { Card.Row(Travel.lineName(it), it.status) } + trouble.filter { it.id !in commute }.take(8).map { Card.Row(Travel.lineName(it), it.status + if (it.period.isNotEmpty()) " · ${it.period}" else "") },
                    listOf(Act("TfL status", "url", "https://tfl.gov.uk/tube-dlr-overground/status/")), good = trouble.isEmpty()), if (trouble.isEmpty()) "Good service everywhere." else "${trouble.size} lines disrupted.")
        },

        Tool("remember", "Saves a fact about the user for good (preferences, codes, people, corrections to how you should do things), so you know it in every later conversation.",
            obj("key" to str("A short name for it, e.g. 'locker code', 'manager'"), "value" to str("The fact itself"), required = listOf("key", "value"))) { a ->
            Memory.remember(activity, a.optString("key"), a.optString("value"))
            Out(ok("remembered" to a.optString("key")), said = "I'll remember that.")
        },

        Tool("forget", "Forgets a saved fact, by its name.", obj("key" to str("The fact's name or part of it"), required = listOf("key"))) { a ->
            if (Memory.forget(activity, a.optString("key"))) Out(ok("forgotten" to a.optString("key")), said = "Forgotten.") else fail("I don't have anything saved like that.")
        },

        Tool("set_routine", "Changes the user's saved routine and pay settings: how many minutes before a shift the first alarm rings, how many alarms and the gap between them, how long the journey to work takes, and the hourly pay. Only pass what's changing.",
            obj("alarm_lead_minutes" to int("Minutes before the shift starts that the first alarm rings (2 hours = 120)"), "alarm_count" to int("How many alarms"), "alarm_gap_minutes" to int("Minutes between alarms"),
                "commute_minutes" to int("Minutes to get to work"), "hourly_pay" to num("Total pay per hour in pounds, including TRONC"))) { a ->
            fun i(k: String) = if (a.has(k) && !a.isNull(k)) a.optInt(k) else null
            Memory.setAlarmRoutine(activity, i("alarm_lead_minutes"), i("alarm_count"), i("alarm_gap_minutes"))
            Alarms.syncWork(activity)
            i("commute_minutes")?.let { Memory.setCommuteMinutes(activity, it) }
            a.optDouble("hourly_pay", 0.0).takeIf { !it.isNaN() && it in 5.0..200.0 }?.let { Memory.setHourlyRate(activity, it); com.eldablos.crimson.money.MoneyWidget.refresh(activity) }
            val example = Memory.alarmTimes(activity, LocalTime.of(7, 0))
            Out(ok("alarm_lead_minutes" to Memory.alarmLead(activity), "alarm_count" to Memory.alarmCount(activity), "alarm_gap_minutes" to Memory.alarmGap(activity), "commute_minutes" to Memory.commuteMinutes(activity),
                "hourly_pay" to Pay.setup(activity).hourly, "example_for_a_7am_shift" to JSONArray(example.map { it.format(hm) })),
                Card("Routine saved", null, listOf(Card.Row("Alarms", "${Memory.alarmCount(activity)}, every ${Memory.alarmGap(activity)} min"), Card.Row("First alarm", "${Work.hours(Memory.alarmLead(activity).toLong())} before the shift"),
                    Card.Row("For a 07:00 start", "${example.first().format(hm)} – ${example.last().format(hm)}"), Card.Row("Journey", "${Memory.commuteMinutes(activity)} min"), Card.Row("Pay", "${money(Pay.setup(activity).hourly)}/h")), good = true), "Saved.")
        },

        Tool("set_uni", "Sets or clears the user's university session on a date, or every week on that weekday.",
            obj("date" to str("YYYY-MM-DD (its weekday is used when every_week is true)"), "start" to str("HH:MM; omit to clear"), "end" to str("HH:MM"), "every_week" to bool("True for every week on that weekday"), required = listOf("date"))) { a ->
            val d = date(a.s("date")) ?: return@Tool fail("I couldn't read that date.")
            val st = time(a.s("start"))
            val en = time(a.s("end"))
            val session = if (st != null && en != null) Uni.Session(st, en) else null
            Uni.set(activity, d, session, a.optBoolean("every_week"))
            Thread { runCatching { Uni.sync(activity.applicationContext) }; com.eldablos.crimson.money.MoneyWidget.refresh(activity.applicationContext) }.start()
            Out(ok("uni" to (session?.times() ?: "cleared"), "every_week" to a.optBoolean("every_week")), said = if (session == null) "Uni cleared." else "Uni set: ${session.times()}.")
        },

        Tool("make_document", "Makes a document file (PDF, Word or Excel) and saves it to Downloads/Jarvis. Write the content yourself in simple markup: '# Title', '## Heading', '- ' bullets, '1. ' numbered, and tables as rows of cells split by '|' (first row = column names).",
            obj("kind" to choice("The file type", "pdf", "word", "excel"), "title" to str("The document's title"), "content" to str("The whole document in the simple markup"), required = listOf("kind", "title", "content"))) { a ->
            val kind = when (a.optString("kind")) { "word" -> Documents.Kind.WORD; "excel" -> Documents.Kind.EXCEL; else -> Documents.Kind.PDF }
            val doc = Documents.parse(a.optString("content"), a.optString("title").ifBlank { "Document" })
            val uri = Documents.save(activity, doc, kind) ?: return@Tool fail("I couldn't save the file.")
            Out(ok("saved" to Documents.fileName(doc, kind), "folder" to "Downloads/Jarvis"),
                Card("${kind.label.lowercase().replaceFirstChar { it.uppercase() }} ready", null, listOf(Card.Row(doc.title, "${doc.words} words")),
                    listOf(Act("Open", "view", "$uri|${kind.mime}"), Act("Share", "share", "$uri|${kind.mime}")), good = true), "Made \"${doc.title}\".")
        },

        Tool("send_message", "Opens WhatsApp, text messages or email with a message already written, for the user to check and send (you can't send it yourself).",
            obj("app" to choice("Which app", "whatsapp", "sms", "email"), "to" to str("Who to: a contact's name, a phone number, or an email address"), "subject" to str("Email subject"), "text" to str("The message"), required = listOf("app", "text"))) { a ->
            val text = a.optString("text")
            val to = a.s("to")
            val number = to?.let { phoneOf(it) }
            val okd = when (a.optString("app")) {
                "email" -> start(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:" + (to?.takeIf { it.contains('@') } ?: ""))).putExtra(Intent.EXTRA_SUBJECT, a.s("subject") ?: "").putExtra(Intent.EXTRA_TEXT, text))
                "sms" -> start(Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + (number ?: ""))).putExtra("sms_body", text))
                else -> (number != null && start(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/${international(number)}?text=${Uri.encode(text)}")).setPackage("com.whatsapp"))) ||
                    start(Intent(Intent.ACTION_SEND).setType("text/plain").setPackage("com.whatsapp").putExtra(Intent.EXTRA_TEXT, text)) ||
                    start(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Send with"))
            }
            if (!okd) return@Tool fail("I couldn't open that app.")
            Out(ok("opened" to a.optString("app"), "recipient_found" to (number != null || to?.contains('@') == true), "note" to "The user still has to press send."), said = "It's ready to send.")
        },

        Tool("open_app", "Opens an app on the phone by name.", obj("name" to str("The app's name"), required = listOf("name"))) { a ->
            val name = a.optString("name").trim()
            val pm = activity.packageManager
            val apps = OpenAppActivity.launcherApps(activity).map { OpenAppActivity.appLabel(pm, it) to it }
            val hit = apps.firstOrNull { it.first.equals(name, true) } ?: apps.firstOrNull { it.first.startsWith(name, true) } ?: apps.firstOrNull { it.first.contains(name, true) }
                ?: return@Tool fail("There's no app called \"$name\" on the phone.")
            start(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setClassName(hit.second.activityInfo.packageName, hit.second.activityInfo.name).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            Out(ok("opened" to hit.first), said = "Opened ${hit.first}.")
        },

        Tool("organise_folder", "Puts an app in one of the user's home-screen folders, takes it out, or moves it ('put Spotify in Main', 'take Notes out of Work'). With no app: lists the folders and what's in them.",
            obj("app" to str("The app's name"), "folder" to str("The folder's name (omit to use the best match)"), "remove" to bool("True to take it out instead"), "move" to bool("True to take it out of its other folders too"))) { a ->
            val folders = NewApps.folders(activity)
            if (folders.isEmpty()) return@Tool fail("There are no folders (App Strips) on the home screen yet.")
            val pm = activity.packageManager
            val apps = OpenAppActivity.launcherApps(activity).map { OpenAppActivity.appLabel(pm, it) to android.content.ComponentName(it.activityInfo.packageName, it.activityInfo.name) }
            val want = a.s("app") ?: return@Tool Out(ok("folders" to JSONArray(folders.map { f -> ok("name" to f.name, "apps" to JSONArray(apps.filter { it.second.packageName in f.packages }.map { it.first })) })),
                Card("Your folders", null, folders.map { Card.Row(it.name, "${it.packages.size} apps") }), "You have ${folders.size} folders.")
            val (label, app) = apps.firstOrNull { it.first.equals(want, true) } ?: apps.firstOrNull { it.first.startsWith(want, true) } ?: apps.firstOrNull { it.first.contains(want, true) }
                ?: return@Tool fail("There's no app called \"$want\" on the phone.")
            val named = a.s("folder")?.let { n -> folders.firstOrNull { it.name.equals(n, true) } ?: folders.firstOrNull { it.name.contains(n, true) } ?: return@Tool fail("There's no folder called \"$n\". You have ${folders.joinToString { it.name }}.") }
            val before = folders.associate { it.id to StripStore.spots(activity, it.id) }
            fun redraw(ids: Collection<Int>) = ids.forEach { StripWidgetProvider.update(activity, android.appwidget.AppWidgetManager.getInstance(activity), it) }
            val holding = folders.filter { app.packageName in it.packages }
            val out = if (a.optBoolean("remove")) (named?.let { listOf(it) } ?: holding) else if (a.optBoolean("move")) holding.filter { it.id != named?.id } else emptyList()
            val into = if (a.optBoolean("remove")) null else named ?: NewApps.rank(app.packageName, label, folders).first()
            if (into != null && !StripStore.add(activity, into.id, app)) return@Tool fail("${into.name} is full.")
            out.forEach { f -> StripStore.setSpots(activity, f.id, StripStore.spots(activity, f.id).map { if (it?.packageName == app.packageName) null else it }) }
            val touched = (out.map { it.id } + listOfNotNull(into?.id)).distinct()
            redraw(touched)
            val said = when {
                into != null -> "$label is in ${into.name}."
                out.isEmpty() -> "$label isn't in a folder."
                else -> "Took $label out of ${out.joinToString(" and ") { it.name }}."
            }
            val undo = undoable { touched.forEach { StripStore.setSpots(activity, it, before[it].orEmpty()) }; redraw(touched); "Put your folders back." }
            Out(ok("done" to said), if (touched.isEmpty()) null else Card("✓ Folders", label, listOf(Card.Row(into?.name ?: "Removed from", if (into != null) "Added" else out.joinToString { it.name })), listOf(undo), good = true), said)
        },

        Tool("web_search", "Looks something up on Google for current or factual information (news, prices, opening times, how-tos, anything after your training). Returns an answer with what it found.",
            obj("query" to str("What to find out, as a full question"), required = listOf("query"))) { a ->
            val q = a.optString("query")
            val answer = (if (Gemini.key(activity) != null) Gemini.ask(activity, "Answer from what you find on Google. Be accurate and specific: give dates, figures and names, and say where they're from. Plain text, short.",
                JSONArray().put(JSONObject().put("text", q)), search = true) else null)
                ?: Groq.search(activity, q)
                ?: return@Tool fail("The search didn't work just now.")
            Out(ok("answer" to answer.take(6000)), said = answer.take(600))
        },
    )

    /** A phone number for [who]: the number itself, or the first mobile of the contact with that name (when contacts are allowed). */
    private fun phoneOf(who: String): String? {
        if (Regex("^[+\\d][\\d\\s()-]{6,}$").matches(who.trim())) return who.trim()
        if (who.contains('@')) return null
        if (activity.checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            host.requestPermission(Manifest.permission.READ_CONTACTS)
            return null
        }
        return try {
            activity.contentResolver.query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI, arrayOf(ContactsContract.CommonDataKinds.Phone.NUMBER, ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME),
                "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} LIKE ?", arrayOf("%${who.trim()}%"), null)?.use { c ->
                var best: String? = null
                while (c.moveToNext()) {
                    val name = c.getString(1).orEmpty()
                    if (name.equals(who.trim(), true)) return@use c.getString(0)
                    if (best == null) best = c.getString(0)
                }
                best
            }
        } catch (e: Exception) {
            null
        }
    }

    /** A number as WhatsApp wants it: digits with the country code ("07123 456789" is a UK number: 447123456789). */
    private fun international(number: String): String {
        val digits = number.filter { it.isDigit() }
        return when {
            digits.startsWith("00") -> digits.drop(2)
            digits.startsWith("0") -> "44" + digits.drop(1)
            else -> digits
        }
    }

    fun byName(name: String): Tool? = all.firstOrNull { it.name == name }

    /** The tools as Gemini's function declarations. */
    fun declarations(): JSONArray = JSONArray().also { a ->
        all.forEach { t ->
            val d = JSONObject().put("name", t.name).put("description", t.description)
            // A tool that takes nothing must leave its parameters out altogether (Gemini rejects an empty object).
            if ((t.params.optJSONObject("properties")?.length() ?: 0) > 0) d.put("parameters", t.params)
            a.put(d)
        }
    }

    /** Runs a tool by name, never throwing: a failure comes back as an error the model can explain. */
    fun run(name: String, args: JSONObject): Out {
        val tool = byName(name) ?: return fail("There's no tool called $name.")
        return try {
            tool.run(args)
        } catch (e: Exception) {
            com.eldablos.crimson.core.SysLog.error("Assistant", "$name failed: ${e.javaClass.simpleName} ${e.message.orEmpty().take(120)}")
            fail("That went wrong inside the app (${e.javaClass.simpleName}).")
        }
    }
}
