package com.eldablos.crimson.assistant

import android.app.Activity
import android.content.Context
import com.eldablos.crimson.core.DocText
import com.eldablos.crimson.core.Memory
import com.eldablos.crimson.core.SysLog
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** The conversation, kept on the phone: what's shown (bubbles, cards) and what the model is sent as history. */
object Chat {
    private fun file(context: Context) = File(context.filesDir, "assistant_chat.json")

    /** What's on screen: {"t": "me" | "ai" | "tool" | "card" | "note", "text": …, "card": …}. */
    var items: JSONArray = JSONArray()
        private set

    /** The turns sent to Gemini (its own format), oldest first. */
    var contents: JSONArray = JSONArray()

    private var loaded = false

    @Synchronized
    fun load(context: Context) {
        if (loaded) return
        loaded = true
        try {
            val o = JSONObject(file(context).readText())
            items = o.optJSONArray("items") ?: JSONArray()
            contents = o.optJSONArray("contents") ?: JSONArray()
        } catch (e: Exception) {
            // A fresh start.
        }
    }

    @Synchronized
    fun add(item: JSONObject) { items.put(item) }

    @Synchronized
    fun save(context: Context) {
        try {
            // The last 80 things shown, and a history that starts on something you said.
            while (items.length() > 80) items.remove(0)
            contents = trimmed(contents, 36)
            file(context).writeText(JSONObject().put("items", items).put("contents", contents).toString())
        } catch (e: Exception) {
            SysLog.warn("Assistant", "Couldn't save the chat: ${e.javaClass.simpleName}")
        }
    }

    @Synchronized
    fun clear(context: Context) {
        items = JSONArray()
        contents = JSONArray()
        file(context).delete()
    }

    // --- Earlier chats ---

    class Past(val file: File, val title: String, val at: Long)

    private fun dir(context: Context) = File(context.filesDir, "chats").also { it.mkdirs() }

    /** Puts the chat on screen away in the history (if there's anything in it) and starts a fresh one. */
    @Synchronized
    fun archive(context: Context) {
        if (items.length() == 0) return clear(context)
        val title = (0 until items.length()).mapNotNull { items.optJSONObject(it) }.firstOrNull { it.optString("t") == "me" }?.optString("text")
            ?.replace(Regex("📎[^\n]*\n?"), "")?.trim()?.take(60)?.ifBlank { null } ?: "Chat"
        try {
            File(dir(context), "${System.currentTimeMillis()}.json").writeText(JSONObject().put("title", title).put("items", items).put("contents", contents).toString())
            // The newest 40 are kept.
            dir(context).listFiles()?.sortedByDescending { it.name }?.drop(40)?.forEach { it.delete() }
        } catch (e: Exception) {
            SysLog.warn("Assistant", "Couldn't keep the chat: ${e.javaClass.simpleName}")
        }
        clear(context)
    }

    fun past(context: Context): List<Past> = (dir(context).listFiles() ?: emptyArray()).sortedByDescending { it.name }.mapNotNull { f ->
        runCatching { Past(f, JSONObject(f.readText()).optString("title", "Chat"), f.nameWithoutExtension.toLongOrNull() ?: f.lastModified()) }.getOrNull()
    }

    /** Brings an earlier chat back to carry on with; the one on screen goes to the history. */
    @Synchronized
    fun open(context: Context, past: Past) {
        val o = runCatching { JSONObject(past.file.readText()) }.getOrNull() ?: return
        archive(context)
        items = o.optJSONArray("items") ?: JSONArray()
        contents = o.optJSONArray("contents") ?: JSONArray()
        past.file.delete()
        save(context)
    }

    fun forgetPast(context: Context) { dir(context).listFiles()?.forEach { it.delete() } }

    /** The last [max] turns of [all], starting at a turn where you said something (never mid tool call). Pure. */
    fun trimmed(all: JSONArray, max: Int): JSONArray {
        if (all.length() <= max) return all
        var from = all.length() - max
        while (from < all.length()) {
            val turn = all.optJSONObject(from)
            val first = turn?.optJSONArray("parts")?.optJSONObject(0)
            if (turn?.optString("role") == "user" && first != null && first.has("text")) break
            from++
        }
        val out = JSONArray()
        for (i in from until all.length()) out.put(all.get(i))
        return out
    }
}

/**
 * The assistant's thinking loop. Your message goes to Gemini with the tools it may use; when it asks for one,
 * the app runs it and hands back the result, until Gemini answers in words. Everyday requests (alarms, a shift,
 * a reminder) are answered by the tool itself, which saves a second trip. With no connection or no free
 * requests left, the model on the phone takes over, with the conversation so far.
 */
class Agent(private val activity: android.content.Context, private val tools: Tools, private val listener: Listener) {
    interface Listener {
        /** A step has started ("Setting work alarms"); returns its number for [stepDone]. */
        fun step(label: String): Int
        fun stepDone(id: Int, ok: Boolean, summary: String)
        fun card(card: Card)
        /** The reply so far, as it streams in. */
        fun partial(text: String)
    }

    class Reply(val text: String, val via: String, val failed: Boolean = false, val tools: List<String> = emptyList())

    private val cancel = java.util.concurrent.atomic.AtomicBoolean(false)

    /** Stops the answer being worked on (what's already been done stays done). */
    fun stop() {
        cancel.set(true)
        Brains.abort()
    }

    private val labels = mapOf(
        "get_shifts" to "Checking your shifts", "set_shifts" to "Saving shifts", "set_holiday" to "Setting your holiday", "remove_shifts" to "Removing shifts", "clock" to "Work clock", "get_pay" to "Working out pay",
        "set_work_alarms" to "Setting work alarms", "skip_work_alarms" to "Changing work alarms", "list_alarms" to "Checking your alarms", "cancel_alarm" to "Switching an alarm off", "set_alarm" to "Setting an alarm", "set_timer" to "Starting a timer", "show_alarms" to "Opening alarms",
        "add_reminder" to "Setting a reminder", "list_reminders" to "Checking reminders", "cancel_reminder" to "Cancelling a reminder", "get_calendar" to "Checking your calendar",
        "add_calendar_event" to "Adding to your calendar", "notes" to "Notes", "habits" to "Habits", "countdowns" to "Countdowns", "spending" to "Spending", "scan_receipt" to "Reading your receipt", "log_food" to "Counting that up", "log_food_photo" to "Looking at your food", "change_food" to "Correcting your food", "food_today" to "Checking your food", "last_meal" to "Checking your diary", "log_weight" to "Saving your weight",
        "search_files" to "Searching your files", "read_file" to "Reading the file", "open_file" to "Opening the file", "weather" to "Checking the weather", "tube" to "Checking TfL",
        "remember" to "Remembering", "forget" to "Forgetting", "set_routine" to "Saving your routine", "set_uni" to "Updating uni", "make_document" to "Making the document",
        "send_message" to "Writing the message", "open_app" to "Opening the app", "organise_folder" to "Sorting your folders", "web_search" to "Searching the web",
        "save_payslip" to "Reading your payslip", "set_clocked_times" to "Changing your clocked times", "get_payslips" to "Checking your payslips", "set_balance" to "Saving what's left", "savings_goal" to "Savings goal", "move_payday" to "Moving payday", "money_plan" to "Money plan",
    )

    /** Tools whose own words and card are the whole answer: no need to ask Gemini how to put it. */
    private val selfSpoken = setOf("set_work_alarms", "skip_work_alarms", "cancel_alarm", "set_alarm", "set_timer", "show_alarms", "add_reminder", "cancel_reminder", "set_shifts", "remove_shifts", "clock",
        "remember", "forget", "set_routine", "open_file", "open_app", "send_message", "set_holiday", "save_payslip", "set_balance", "savings_goal", "move_payday", "money_plan", "set_clocked_times", "organise_folder", "scan_receipt", "log_food", "log_food_photo", "change_food", "last_meal", "log_weight")
    /** These only look: after them, nothing has changed. */
    private val lookups = setOf("get_shifts", "get_pay", "get_payslips", "list_alarms", "show_alarms", "list_reminders", "get_calendar", "food_today", "weather", "search_files", "read_file")
    /** Lists of food are full of "and": these speak for themselves even so. */
    private val foody = setOf("scan_receipt", "log_food", "log_food_photo", "change_food", "last_meal", "log_weight")

    companion object {
        /** Whether an answer says something was just done ("I've added a second entry", "your total is now…"). Pure. */
        fun claims(text: String): Boolean = text.replace('’', '\'').let { t ->
            Regex("\\b(I've|I have|I)( just| now| also| already)* (added|logged|counted|recorded|updated|changed|corrected|doubled|removed|deleted|saved|set|moved|booked|cancelled|canceled|created|adjusted|scheduled|entered)\\b", RegexOption.IGNORE_CASE).containsMatchIn(t) ||
                Regex("\\b(total|intake|balance|alarm|reminder|shift)\\b[^.?!]{0,30}\\b(is now|has been|is set|are set)\\b", RegexOption.IGNORE_CASE).containsMatchIn(t)
        }

        class Sent(val text: String, val files: List<DocText.Picked>, val failed: Boolean)
        /** The last message with files, for trying it again. */
        @Volatile var sent: Sent? = null

        fun assistantName(context: Context): String = context.getSharedPreferences("assistant", Context.MODE_PRIVATE).getString("name", null) ?: "Jarvis"
        fun setAssistantName(context: Context, name: String) = context.getSharedPreferences("assistant", Context.MODE_PRIVATE).edit().putString("name", name.trim().take(24).ifBlank { "Jarvis" }).apply()

        /** The next fortnight's shifts in a line, so "make Friday's an hour later" is understood first time. */
        private fun coming(context: Context, today: LocalDate): String = com.eldablos.crimson.core.Shifts.all(context).filterKeys { !it.isBefore(today) && it.isBefore(today.plusDays(15)) }.toSortedMap()
            .entries.joinToString("; ") { (d, s) -> "$d ${s.times()}" }.ifEmpty { "none in the next two weeks" }

        private fun payday(context: Context, today: LocalDate): String = com.eldablos.crimson.core.Pay.let { p ->
            val s = p.setup(context)
            val end = p.nextPaid(today, s).second
            p.payday(end, s).let { "$it" + if (it != p.usualPayday(end)) " (moved from ${p.usualPayday(end)})" else "" }
        }

        /** Today's food in a line, from what Kitchen last said. */
        private fun food(context: Context): String = runCatching { com.eldablos.crimson.core.Kitchen.peek(context) }.getOrNull()?.let { r ->
            val plan = r.optJSONArray("planned")?.let { a -> (0 until a.length()).map { a.getJSONObject(it) }.joinToString("; ") { "${it.optString("meal")}: ${it.optString("name")}" } }.orEmpty()
            val goal = r.optJSONObject("goal")?.let { " of ${it.optInt("kcal")}" }.orEmpty()
            "Today so far: ${r.optJSONObject("eaten")?.optInt("kcal") ?: 0}$goal kcal." + if (plan.isEmpty()) "" else " Still planned: $plan."
        }.orEmpty()

        /** What every request starts with: who it is, the date, what it knows about you, and how to behave. */
        fun system(context: Context, now: LocalDateTime = LocalDateTime.now()): String {
            val user = Memory.name(context)
            val day = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy, HH:mm", Locale.UK)
            val short = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)
            val today = now.toLocalDate()
            val dates = (0..13).joinToString("; ") { k -> today.plusDays(k.toLong()).let { d -> "${if (k == 0) "today" else if (k == 1) "tomorrow" else d.format(short)} = $d" } }
            return """
You are ${assistantName(context)}, $user's personal assistant, living in an app on their Android phone. You speak British English: warm, brief, quietly witty, never gushing.

Now: ${now.format(day)} (${ZoneId.systemDefault().id}). Dates: $dates.

What you know about $user:
${Memory.summary(context)}- Shifts coming up: ${coming(context, today)}
How to work:
- Act first, ask later. Use your tools straight away with sensible defaults instead of asking questions: if something is unclear, do the most likely thing and say what you assumed, so $user can correct you.
- Alarms are Crimson's own alarm clock (not the phone's Clock app): work alarms follow $user's shifts by themselves once on. "Set my alarms" / "alarms for work": call set_work_alarms at once with no date. Never ask which day. "No alarms Saturday": skip_work_alarms. "Wake me at 7", "alarm at 3 to take my meds", "alarm Friday 9am for the dentist": set_alarm with a short label (and date for a particular day). Several alarms ("three alarms from 9:05 every 5 minutes"): one set_alarm call with count and every_minutes. "Remind me…" is a silent notification (add_reminder) unless $user says alarm, loud or ring: then it's set_alarm.
- Anything about $user's own shifts changing is set_shifts, straight away, however it's worded: new ones ("I'm working Saturday 7 till 6"), new hours ("they've put me on a late Tuesday, 2 till close at 11"), one end only ("I'm finishing at 6 instead": send just date and end), moved ("Friday's gone to Saturday": moved_from), gone ("don't need me Thursday": days_off). Several at once go in one call. No day said: the one you were just talking about, or else the next shift. Work times like "7 till 6" mean 07:00 to 18:00. If moving onto a day that already has a shift, ask which stays.
- "I'm on holiday from the 28th to the 10th", "I'm away till Sunday", "back at work on Monday": set_holiday (it switches work alarms and work reminders off for those days). "I'm back" or "cancel my holiday": set_holiday with end=true. A single "day off" is set_shifts with days_off, not a holiday.
- A rota screenshot (Nory Team and the like: a week heading such as "09 - 15 Nov", one row per day): call set_shifts once with every shift on it. The big time on the right is the scheduled shift; a smaller grey time beside a green tick under it is when $user really clocked in and out (worked_start/worked_end). "Day off" rows go in days_off. Work out each date from the week heading and the day names.
- A payslip (screenshot, photo or PDF): call save_payslip straight away with this period's figures (not the year-to-date column). Adjustments like an advance, pension and student loan are positive amounts.
- "I've got £300 left till payday": set_balance. "I want to save £500 by 12 March", "I put £40 away", "how's my saving going": savings_goal (it keeps count; it can't move money). Whatever happens with that money goes there too, straight away, and it works the rest out again: put in late or between paydays (add, and on for the day), nothing put aside this week or payday (missed), taken out (add, negative), "I've actually got £200 in there" (saved), more time or a new amount (by, amount). When they're behind it suggests how to catch up: pass its figures on, and catch_up once they've picked.
- Bills, budgeting, "how much can I spend on food?", "help me plan my money": money_plan. Several bills go in one call. It plans each payday on its own, so put anything they explain into it rather than just agreeing: "I pay rent in two halves" (paydays_a_month 2), "not from my 31 Dec pay, from the two in January" (one_payday: skip that one, use the others), a one-off bill (due), a rise ("goes up to £650 in March": new_amount, new_from), a contract ending (ends), a bonus or a smaller pay (one_payday, name pay). Then talk it through like a friend who's good with money: use its figures and suggestions, never your own sums, and offer the one change that would help most. Something bought ("I spent £12 on lunch") is still spending.
- Payday is every other Friday. "We're paid a day early because of New Year", "payday's Thursday this time": move_payday. It moves just that one; the rest stay. "Payday's back to normal": usual. Next payday: ${payday(context, today)}.
- Food goes through Crimson Kitchen, $user's food and health app. Anything they ate or drank ("today I've had…", English or Lithuanian): log_food at once, one item each, with your best careful estimate for the amounts (typical UK portions, oil, butter and sauces included; real figures for known brands and chains). Don't ask for weights. A photo of food, a takeaway, a packet or a food label, even with nothing said: log_food_photo at once (only_look if they're only asking about it). Different meals in one message: one call per meal. Eaten as planned: planned. Wrong or changed: change_food. "Did you count that twice?", "I had it twice", "same again": last_meal. "How many calories left?", "what should I eat?", "what have I got in?": food_today. Weight: log_weight. ${food(context)}
- A receipt photo (any shop, English or Lithuanian): scan_receipt at once. It logs the spending too, so never also call spending for it.
- Clock times are always changeable: "I clocked in at 8:08", "I forgot to clock out, I left at 6", "change today's clock-in" → set_clocked_times (today by default). Never say a clock time can't be changed. Use clock only to clock in or out now.
- Facts about $user's shifts, pay, calendar, files, notes and reminders come from tools, never from guesses. Never work out pay, tax, hours or alarm times yourself.
- "Remind me…" is add_reminder (a notification on the phone), not the calendar. "When I'm near a shop", "when I pass Lidl": near. A shopping reminder with no time and no place ("remind me to do the food shopping today"): near any, without asking. With a time: just the time. Appointments go in the calendar with add_calendar_event. Work shifts only ever go through set_shifts.
- When $user states a lasting fact, preference, correction or routine, save it without being asked (remember, or set_routine for alarms, journey time and hourly pay).
- Several things in one message: call all the tools needed together.
- You can't press buttons inside other apps or send messages yourself: send_message opens the app with the text ready.
- Tool results usually show $user a card already. Don't repeat it: add the one or two sentences that matter and the obvious next step.
- Never say you've added, logged, counted, changed, saved or set anything unless a tool did it in this very answer, and never work out new totals yourself. Asked whether something was done: check with a tool.
- If a tool returns an error, say plainly what went wrong and how to put it right.
- Keep replies short. Plain sentences; **bold** for the one figure that matters; a short list only when it helps. No headings or tables.
""".trim()
        }

        /** History for a model that can't take tool calls: each one written out in words. Pure. */
        fun flatten(contents: JSONArray): JSONArray {
            val out = JSONArray()
            for (i in 0 until contents.length()) {
                val turn = contents.optJSONObject(i) ?: continue
                val parts = turn.optJSONArray("parts") ?: continue
                val text = StringBuilder()
                var keep: JSONArray? = null
                for (k in 0 until parts.length()) {
                    val p = parts.optJSONObject(k) ?: continue
                    when {
                        p.optBoolean("thought") -> {}
                        p.has("functionCall") -> p.getJSONObject("functionCall").let { text.append("[used ${it.optString("name")} ${it.optJSONObject("args") ?: "{}"}]\n") }
                        p.has("functionResponse") -> p.getJSONObject("functionResponse").let { text.append("[${it.optString("name")} returned ${it.optJSONObject("response").toString().take(1500)}]\n") }
                        p.has("text") -> text.append(p.optString("text")).append('\n')
                        p.has("inlineData") -> (keep ?: JSONArray().also { keep = it }).put(p)
                    }
                }
                val np = keep ?: JSONArray()
                if (text.isNotBlank()) np.put(JSONObject().put("text", text.toString().trim()))
                if (np.length() > 0) out.put(JSONObject().put("role", turn.optString("role", "user")).put("parts", np))
            }
            return out
        }

        /** The last few turns as a short transcript ("Vee: …" / "You: …"), for the model on the phone. Pure. */
        fun transcript(contents: JSONArray, user: String, turns: Int = 8): String {
            val flat = flatten(contents)
            val from = maxOf(0, flat.length() - turns)
            return (from until flat.length()).mapNotNull { flat.optJSONObject(it) }.joinToString("\n") { t ->
                val text = (0 until (t.optJSONArray("parts")?.length() ?: 0)).mapNotNull { t.getJSONArray("parts").optJSONObject(it)?.optString("text")?.takeIf { s -> s.isNotBlank() } }.joinToString(" ")
                (if (t.optString("role") == "model") "You: " else "$user: ") + text.take(400)
            }
        }
    }

    /** A tool has run for the message being answered. */
    private var acted = false
    private val used = ArrayList<String>()

    /** Sends what you said (with any [attached] files) and returns the answer. Blocking: call off the main thread. */
    fun send(text: String, attached: List<DocText.Picked>): Reply {
        // "Try again", or the Retry button: the photo goes with it again.
        val before = sent
        val again = attached.isEmpty() && before != null && (text == before.text || before.failed && Quick.isAgain(text))
        val files = if (again) before!!.files.filter { it.file.exists() } else attached
        val ask = if (again && files.isNotEmpty()) before!!.text else text
        val r = answer(ask, files)
        if (files.isNotEmpty()) sent = Sent(ask, files, r.failed)
        return r
    }

    private fun answer(text: String, attached: List<DocText.Picked>): Reply {
        Chat.load(activity)
        cancel.set(false)
        acted = false
        used.clear()
        tools.fresh = attached
        if (attached.isEmpty()) quick(text)?.let { return it }
        // A receipt, and nothing else asked: one trip to the AI, not three.
        if (attached.isNotEmpty() && Quick.isReceipt(text)) return run(text, Quick.Call("scan_receipt"), keepFailure = true)!!
        // The same for a photo of what you're eating; what you said about it goes along.
        if (attached.isNotEmpty() && attached.none { it.isPdf } && Quick.isMeal(text)) return run(text, Quick.Call("log_food_photo", JSONObject().put("note", text)), keepFailure = true)!!
        // A payslip PDF the phone can read for itself never leaves it.
        attached.singleOrNull()?.takeIf { it.isPdf && Regex("payslip", RegexOption.IGNORE_CASE).containsMatchIn(text) && Regex("save|check", RegexOption.IGNORE_CASE).containsMatchIn(text) }
            ?.let { f -> if (runCatching { DocText.pdfText(f)?.let { com.eldablos.crimson.core.Payslips.parse(it) } }.getOrNull() != null) run(text, Quick.Call("save_payslip"))?.let { return it } }
        val parts = JSONArray()
        val notes = ArrayList<String>()
        for (f in attached) {
            val plain = runCatching { DocText.text(f) }.getOrNull()
            when {
                plain != null -> parts.put(JSONObject().put("text", "Attached file \"${f.name}\":\n${plain.take(30_000)}"))
                f.file.length() <= 7_000_000 -> parts.put(Gemini.inline(f.file.readBytes(), if (f.isPdf) "application/pdf" else f.mime.takeIf { it.contains('/') && !it.endsWith("*") } ?: "image/jpeg"))
                else -> notes += "\"${f.name}\" was too big to attach (over 7 MB)"
            }
        }
        parts.put(JSONObject().put("text", text + if (notes.isEmpty()) "" else "\n(${notes.joinToString("; ")})"))
        val turn = JSONObject().put("role", "user").put("parts", parts)
        val deep = attached.isNotEmpty() || Regex("\\b(check|compare|explain|why|plan|write|letter|essay|document|summar)", RegexOption.IGNORE_CASE).containsMatchIn(text)

        val reply = if (Brains.available(activity)) gemini(turn, text, deep) else null
        if (cancel.get()) return Reply("Stopped.", "", failed = true, tools = used.toList())
        // Once it has done something, a failure isn't retried on the phone's model (that would do it twice).
        if (reply != null && (!reply.failed || acted)) return reply
        // Gemini couldn't (no key, no signal, out of free requests, overloaded): the model on the phone, if there is one.
        // It can't see, so a photo is never its business: better to say what went wrong.
        if (attached.isEmpty() && LocalBrain.installed(activity)) {
            local(text)?.let { return it }
        }
        return reply ?: Reply("I need a Gemini key to think with: it's free, and takes a minute to set up in settings.", "", failed = true)
    }

    /** An everyday request done on the phone, with no AI. Null (with nothing done) when it isn't one, or it didn't work out. */
    private fun quick(said: String): Reply? {
        val call = try { ShiftTalk.parse(said, com.eldablos.crimson.core.Shifts.all(activity), LocalDateTime.now()) ?: Quick.parse(said, LocalDateTime.now()) } catch (e: Exception) { null } ?: return null
        return run(said, call)
    }

    private fun run(said: String, call: Quick.Call, keepFailure: Boolean = false): Reply? {
        val started = System.currentTimeMillis()
        val step = if (keepFailure) listener.step(labels[call.tool] ?: call.tool) else null
        val out = tools.run(call.tool, call.args)
        if (out.json.has("error")) {
            if (step == null) return null
            listener.stepDone(step, false, out.said)
            // Remembered, so the answer to "what is it?" makes sense
            remember(JSONArray(Chat.contents.toString()).put(JSONObject().put("role", "user").put("parts", JSONArray().put(JSONObject().put("text", "$said (with a photo)"))))
                .put(JSONObject().put("role", "model").put("parts", JSONArray().put(JSONObject().put("text", "${out.said} [${call.tool} failed, nothing logged]")))))
            return Reply(out.said, "", failed = true, tools = listOf(call.tool))
        }
        acted = true
        used += call.tool
        listener.stepDone(step ?: listener.step(labels[call.tool] ?: call.tool.replace('_', ' ')), out.json.optBoolean("done", true), out.said)
        out.card?.let { listener.card(it) }
        val text = out.said.ifBlank { "Done." }
        // Kept in the conversation, so "make it ten minutes later" still makes sense to the AI.
        val contents = JSONArray(Chat.contents.toString())
        contents.put(JSONObject().put("role", "user").put("parts", JSONArray().put(JSONObject().put("text", said))))
        contents.put(JSONObject().put("role", "model").put("parts", JSONArray().put(JSONObject().put("text", text + (call.args.takeIf { it.length() > 0 }?.let { " [${call.tool} $it]" } ?: "")))))
        remember(contents)
        return Reply(text, "instant · %.1fs".format(Locale.ROOT, (System.currentTimeMillis() - started) / 1000.0), tools = used.toList())
    }

    private fun gemini(turn: JSONObject, said: String, deep: Boolean): Reply {
        val started = System.currentTimeMillis()
        var contents = JSONArray(Chat.contents.toString()).put(turn)
        val system = JSONObject().put("parts", JSONArray().put(JSONObject().put("text", system(activity))))
        val toolSpec = JSONArray().put(JSONObject().put("functionDeclarations", tools.declarations()))
        // One request at a time is unlikely to want more than one thing when it's short and has no "and".
        val single = !Regex("\\b(and|then|also|plus)\\b|,|;", RegexOption.IGNORE_CASE).containsMatchIn(said)
        var flattened = false
        var emptyTries = 0
        var checkAt = -1
        fun via() = (Brains.lastModel ?: "AI") + " · " + "%.1fs".format(Locale.ROOT, (System.currentTimeMillis() - started) / 1000.0)
        for (step in 0 until 10) {
            if (cancel.get()) break
            val body = JSONObject().put("systemInstruction", system).put("contents", contents).put("tools", toolSpec)
            val r = Brains.generate(activity, body, said, deep, cancel, onSwitch = { from, to ->
                listener.stepDone(listener.step("$from couldn't · trying $to"), true, "")
            }) { listener.partial(it) }
            val json = r.json
            if (json == null) {
                if (cancel.get()) break
                // A 400 mid-conversation is usually a model that won't take another's tool calls: say them in words, once.
                if (!flattened && r.code == 400 && !r.error.orEmpty().contains("API key", true)) {
                    flattened = true
                    contents = flatten(contents)
                    continue
                }
                if (acted) {
                    contents.put(JSONObject().put("role", "model").put("parts", JSONArray().put(JSONObject().put("text", "(I was cut off before I could answer.)"))))
                    remember(contents)
                }
                return Reply(when {
                    acted -> "That's done (see above), but I lost the AI before I could say more: " + (if (r.offline) "no connection." else if (r.quota) "the free requests ran out for now." else "it stopped answering.")
                    r.offline -> "I can't reach the AI: no connection."
                    r.quota -> "The free requests have run out for now (on every key I have). They come back later today." + if (Groq.key(activity) == null || Gemini.key(activity) == null) " Adding the other free key in settings doubles them." else ""
                    r.code == 503 || r.code == 500 || r.code == 502 -> "The AI's busy right now (its servers are overloaded). Try again in a minute."
                    r.code == 408 -> "The AI didn't answer in time: its servers are swamped just now. Try again in a minute."
                    r.code == 403 || r.code == 401 || r.error.orEmpty().contains("API key", true) -> "A key wasn't accepted. Check it in settings."
                    r.code == 413 -> "That was too big to send in one go. Try a shorter message or a smaller file."
                    r.code == 400 -> "The AI turned that request down (${r.error.orEmpty().take(160)})."
                    else -> "The AI didn't answer (${r.error.orEmpty().take(120)})."
                }, "", failed = true, tools = used.toList())
            }
            val parts = Gemini.parts(json)
            val calls = (0 until parts.length()).mapNotNull { parts.optJSONObject(it)?.optJSONObject("functionCall") }
            if (calls.isEmpty()) {
                val text = Gemini.text(json)
                if (text.isBlank()) {
                    // Nothing came back (a malformed tool call, or it stopped early): one more go, then own up.
                    if (emptyTries++ < 1) continue
                    if (acted) {
                        contents.put(JSONObject().put("role", "model").put("parts", JSONArray().put(JSONObject().put("text", "(Done, as shown above.)"))))
                        remember(contents)
                        return Reply("Done.", via(), tools = used.toList())
                    }
                    val blocked = json.optJSONObject("promptFeedback")?.optString("blockReason").orEmpty()
                    return Reply(if (blocked.isNotEmpty()) "Gemini wouldn't answer that one ($blocked)." else "I didn't get an answer to that. Try putting it another way.", via(), failed = true)
                }
                // Says it did something, but did nothing: it's told so and has to do it or put it right. Its claim isn't kept.
                val bluff = used.all { it in lookups } && claims(text)
                if (bluff && checkAt < 0) {
                    checkAt = contents.length()
                    contents.put(JSONObject().put("role", "user").put("parts", JSONArray().put(JSONObject().put("text", "(Automatic check, not from the user: you were about to say something had been done, but no tool was called, so nothing has changed. If they want it done, call the tool now. If they're asking whether it was, look it up with a tool. Otherwise answer without claiming to have done anything.)"))))
                    listener.partial("Checking…")
                    continue
                }
                val honest = if (bluff) "I haven't changed anything just now. Tell me exactly what to add or change and I'll do it." else text
                if (checkAt in 0 until contents.length()) contents.remove(checkAt)
                contents.put(JSONObject().put("role", "model").put("parts", JSONArray().put(JSONObject().put("text", honest))))
                remember(contents)
                return Reply(honest, via(), tools = used.toList())
            }
            // Its turn goes back exactly as it came (it carries the model's own working that the next step needs).
            contents.put(JSONObject().put("role", "model").put("parts", parts))
            val responses = JSONArray()
            val said2 = ArrayList<String>()
            var allSelf = true
            for (call in calls) {
                val name = call.optString("name")
                val id = listener.step(labels[name] ?: name.replace('_', ' '))
                acted = true
                used += name
                val out = tools.run(name, call.optJSONObject("args") ?: JSONObject())
                val ok = !out.json.has("error")
                listener.stepDone(id, ok, out.said)
                out.card?.let { listener.card(it) }
                if (name !in selfSpoken || !ok || out.said.isBlank()) allSelf = false
                said2 += out.said
                val fr = JSONObject().put("name", name).put("response", out.json)
                if (call.has("id")) fr.put("id", call.optString("id"))
                responses.put(JSONObject().put("functionResponse", fr))
            }
            contents.put(JSONObject().put("role", "user").put("parts", responses))
            // A plain request, done by tools that say it all themselves: their words are the answer (one trip, not two).
            if ((step == 0 || checkAt >= 0 && step == 1) && allSelf && (single || calls.all { it.optString("name") in foody })) {
                val text = said2.joinToString(" ")
                if (checkAt in 0 until contents.length()) contents.remove(checkAt)
                contents.put(JSONObject().put("role", "model").put("parts", JSONArray().put(JSONObject().put("text", text))))
                remember(contents)
                return Reply(text, via(), tools = used.toList())
            }
        }
        if (cancel.get()) {
            contents.put(JSONObject().put("role", "model").put("parts", JSONArray().put(JSONObject().put("text", "(Stopped.)"))))
            remember(contents)
            return Reply("Stopped.", "", failed = true, tools = used.toList())
        }
        contents.put(JSONObject().put("role", "model").put("parts", JSONArray().put(JSONObject().put("text", "(I stopped there: too many steps.)"))))
        remember(contents)
        return Reply("That took more steps than I allow myself. Tell me which part to carry on with.", via(), failed = true, tools = used.toList())
    }

    /** Keeps the conversation for next time, with attached files swapped for a note that they were there. */
    private fun remember(contents: JSONArray) {
        for (i in 0 until contents.length()) {
            val parts = contents.optJSONObject(i)?.optJSONArray("parts") ?: continue
            for (k in 0 until parts.length()) {
                if (parts.optJSONObject(k)?.has("inlineData") == true) parts.put(k, JSONObject().put("text", "[a file was attached here]"))
            }
        }
        Chat.contents = contents
    }

    // --- On the phone ---

    private val localTools = listOf("get_shifts", "set_shifts", "set_holiday", "remove_shifts", "clock", "get_pay", "set_work_alarms", "set_alarm", "set_timer", "add_reminder", "list_reminders",
        "notes", "habits", "spending", "food_today", "weather", "remember", "set_routine", "search_files")

    /** The model on the phone picks one tool (or just answers), knowing the conversation so far; the tool's own words are the reply. */
    private fun local(text: String): Reply? {
        val started = System.currentTimeMillis()
        val list = tools.all.filter { it.name in localTools }.joinToString("\n") { t ->
            val props = t.params.optJSONObject("properties")
            val args = props?.keys()?.asSequence()?.joinToString(", ") { k -> "$k: ${props.optJSONObject(k)?.optString("description").orEmpty().take(60)}" }.orEmpty()
            "- ${t.name}($args): ${t.description.substringBefore('.').take(110)}"
        }
        val today = LocalDate.now()
        val user = Memory.name(activity)
        val system = "You are ${assistantName(activity)}, a phone assistant working offline. Today is ${LocalDateTime.now().format(DateTimeFormatter.ofPattern("EEEE d MMMM yyyy, HH:mm", Locale.UK))}; tomorrow is ${today.plusDays(1)}.\n" +
            "What you know about $user:\n${Memory.summary(activity)}\n" +
            "If the request needs one of these tools, reply with ONLY one line of JSON: {\"tool\": \"name\", \"args\": {…}} (dates as YYYY-MM-DD, times as HH:MM, 24-hour). " +
            "For alarms for work, use set_work_alarms with no arguments. Act on the most likely meaning instead of asking.\n" +
            "Otherwise answer in one or two short sentences. Never invent facts about the user's shifts or pay: use a tool.\nTools:\n$list"
        val history = transcript(Chat.contents, user)
        val prompt = (if (history.isNotBlank()) "Conversation so far:\n$history\n\n" else "") + "$user now says: $text"
        val id = listener.step("Thinking on the phone (offline)")
        val out = LocalBrain.ask(activity, system, prompt)
        listener.stepDone(id, out != null, "")
        out ?: return null
        val via = "On-phone · " + "%.1fs".format(Locale.ROOT, (System.currentTimeMillis() - started) / 1000.0)
        val call = Regex("(?s)\\{.*\"tool\".*\\}").find(out)?.value?.let { runCatching { JSONObject(it) }.getOrNull() }
        val answer: Reply = if (call == null) Reply(out.ifBlank { "I couldn't work that one out offline." }, via) else {
            val name = call.optString("tool")
            if (name !in localTools) Reply("I can't do that one offline.", via, failed = true) else {
                val sid = listener.step(labels[name] ?: name)
                used += name
                val result = tools.run(name, call.optJSONObject("args") ?: JSONObject())
                listener.stepDone(sid, !result.json.has("error"), result.said)
                result.card?.let { listener.card(it) }
                Reply(result.said.ifBlank { "Done." }, via, failed = result.json.has("error"), tools = used.toList())
            }
        }
        Chat.contents.put(JSONObject().put("role", "user").put("parts", JSONArray().put(JSONObject().put("text", text))))
        Chat.contents.put(JSONObject().put("role", "model").put("parts", JSONArray().put(JSONObject().put("text", answer.text))))
        return answer
    }
}
