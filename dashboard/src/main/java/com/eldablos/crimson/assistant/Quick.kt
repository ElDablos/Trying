package com.eldablos.crimson.assistant

import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime

/**
 * Everyday requests understood on the phone, with no AI and no wait: clocking in and out, alarms, timers,
 * short reminders, opening an app, the next payslip. Only wordings that can mean one thing are taken
 * ("7:30" with no am or pm isn't); everything else goes to the AI as before. Pure, for tests.
 */
object Quick {
    class Call(val tool: String, val args: JSONObject = JSONObject())

    /** The tool to run for [said], or null when it's one for the AI. */
    fun parse(said: String, now: LocalDateTime): Call? {
        val name = Regex("^(hey |ok |okay )?jarvis[, ]+", RegexOption.IGNORE_CASE)
        val raw = said.trim().replace(name, "").replace(Regex("\\s+"), " ").trimEnd('.', '!', '?', ' ')
        if (raw.isEmpty() || raw.length > 90 || '\n' in said) return null
        val t = raw.lowercase().replace('’', '\'').removePrefix("please ").removePrefix("can you ").removePrefix("could you ").removeSuffix(" please").trim()
        fun call(tool: String, vararg args: Pair<String, Any>) = Call(tool, JSONObject().also { o -> args.forEach { o.put(it.first, it.second) } })

        // Clocking in and out. A time in the past is the real time; a bare hour is only clear for the morning.
        Regex("(?:i'?ve |i |i'm |just )*(?:clock|clocked|clocking) (?:me )?(in|out)(?: (?:at )?(.+?))?(?: today| now)?").matchEntire(t)?.let { m ->
            // "Clocked in?" is a question, not a request.
            if (said.trim().endsWith("?")) return null
            val way = m.groupValues[1]
            val at = m.groupValues[2].takeIf { it.isNotEmpty() && it != "now" && it != "today" } ?: return call("clock", "action" to way)
            // "8:08" to clock in is this morning as long as that has been and gone; clocking out needs am, pm or 24-hour.
            val time = clear(at) ?: (if (way == "in") loose(at)?.takeIf { it.hour in 4..11 } else null) ?: return null
            if (time.isAfter(now.toLocalTime())) return null
            return call("set_clocked_times", "clock_$way" to hm(time))
        }

        // Time off, when both dates can only mean one thing.
        if (!said.trim().endsWith("?")) {
            val off = "(?:holiday|holidays|annual leave|vacation)"
            if (Regex("(?:cancel|end) my $off|(?:i'?m|i am) back from (?:my )?$off").matches(t)) return call("set_holiday", "end" to true)
            Regex("(?:(?:i'?m|i am|i'll be|i will be) (?:going )?|put me |set me )?(?:on )?(?:my )?$off(?: from (.+?))? (?:to|till|til|until|-) (.+)").matchEntire(t)?.let { m ->
                val today = now.toLocalDate()
                val from = m.groupValues[1].takeIf { it.isNotEmpty() }?.let { day(it, today, today.minusDays(31)) ?: return null }
                val to = day(m.groupValues[2], from ?: today, from ?: today) ?: return null
                return if (from == null) call("set_holiday", "to" to to.toString()) else call("set_holiday", "from" to from.toString(), "to" to to.toString())
            }
        }

        // Money put aside or missed, and payday moving. (A question is one for the AI.)
        MoneyTalk.asks(t)?.let { return it }
        if (!said.trim().endsWith("?")) MoneyTalk.parse(t, now.toLocalDate())?.let { return it }

        // A savings goal, or how it's going.
        Regex("(?:i want to |i need to |i'd like to |help me |let's )?save (?:up )?£?(\\d{1,5}(?:,\\d{3})?)(?: pounds| quid)?(?: for (?:a |an |my |the )?([a-z' ]{2,24}?))? (?:by|before) (.+)").matchEntire(t)?.let { m ->
            val by = day(m.groupValues[3], now.toLocalDate(), now.toLocalDate()) ?: return null
            return call("savings_goal", *listOfNotNull("amount" to m.groupValues[1].replace(",", "").toInt(), "by" to by.toString(), m.groupValues[2].takeIf { it.isNotEmpty() }?.let { "for" to it }).toTypedArray())
        }
        if (Regex("(?:how's|hows|how is|how are) my savings?(?: goal)?(?: going| doing)?|how much have i saved|(?:show |show me |see |what are )?my (?:savings? )?goals?").matches(t)) return call("savings_goal")
        if (Regex("(?:cancel|remove|stop|delete) my savings? goal").matches(t)) return call("savings_goal", "clear" to true)

        // Timers.
        Regex("(?:set |start )?(?:a |an )?(?:timer (?:for )?)?(\\d{1,3}|a|an|half an) ?-?(minutes?|mins?|hours?|hrs?|hour)(?: timer)?").matchEntire(t)?.takeIf { "timer" in t }?.let { m ->
            return call("set_timer", "minutes" to minutes(m.groupValues[1], m.groupValues[2]))
        }

        // A run of alarms: "three alarms from 6am every 5 minutes".
        Regex("(?:set |make |add )?(?:me )?(\\w+) alarms (?:from|at|starting at|starting|starting from) (.+?),? (?:every (\\d{1,2})|(\\d{1,2})) ?(?:minutes?|mins?)(?: apart)?").matchEntire(t)?.let { m ->
            val count = number(m.groupValues[1])?.takeIf { it in 2..12 } ?: return null
            val first = clear(m.groupValues[2]) ?: return null
            return call("set_alarm", "time" to hm(first), "count" to count, "every_minutes" to m.groupValues[3].ifEmpty { m.groupValues[4] }.toInt())
        }
        // One alarm.
        Regex("(?:set |make |add )?(?:me )?(?:an |a )?alarm (?:for |at )?(.+)").matchEntire(t)?.let { m -> clear(m.groupValues[1])?.let { return call("set_alarm", "time" to hm(it)) } }
        Regex("wake me(?: up)? (?:at )?(.+?)(?: (?:tomorrow|in the morning))?").matchEntire(t)?.let { m ->
            // Waking up is a morning thing: "7" is 07:00.
            val time = clear(m.groupValues[1]) ?: loose(m.groupValues[1])?.takeIf { it.hour in 4..11 } ?: return null
            // "Tomorrow" is only the next time round if today's has gone.
            if ("tomorrow" in t && time.isAfter(now.toLocalTime())) return call("set_alarm", "time" to hm(time), "date" to now.toLocalDate().plusDays(1).toString(), "label" to "Wake up")
            return call("set_alarm", "time" to hm(time), "label" to "Wake up")
        }

        // Reminders so many minutes away.
        val unit = "(\\d{1,3}|an|a|half an) (minutes?|mins?|hours?|hrs?)"
        val inTime = Regex("remind me in $unit to (.+)").matchEntire(t)?.let { Triple(it.groupValues[1], it.groupValues[2], it.groupValues[3]) }
            ?: Regex("remind me to (.+) in $unit").matchEntire(t)?.let { Triple(it.groupValues[2], it.groupValues[3], it.groupValues[1]) }
        inTime?.let { (n, u, what) ->
            // In your own capitals, as you typed it.
            val from = raw.lowercase().replace('’', '\'').indexOf(what)
            val words = (if (from >= 0) raw.substring(from, from + what.length) else what).replaceFirstChar { it.uppercase() }
            val at = now.plusMinutes(minutes(n, u).toLong()).withSecond(0).withNano(0)
            return call("add_reminder", "text" to words, "at" to at.toString().take(16))
        }

        // About the last thing eaten: answered from the diary, never from what an AI remembers
        val q = t.trimEnd('?', '.', '!', ' ')
        if (Regex("(did|dis|have|has|is|was|are) (you|u|it|this|that|they) .*(count|log|add|put|in)\\w* .*(twice|once|both|double|two times|2 times)").matches(q) || Regex("(update|sync|refresh) (the |my )?(crimson )?kitchen( app)?|is (the |my )?kitchen (app )?up to date").matches(q)) return call("last_meal")
        Regex("(no,? |but )?(i (had|ate) (it|this|that|them)|(count|log) (it|this|that|them)) (twice|two times|2 times|three times|3 times)|i (had|ate) (two|2|three|3) of (it|this|that|these|those|them)|count both").matchEntire(q)?.let { return call("last_meal", "portions" to if (Regex("three|3").containsMatchIn(q)) 3 else 2) }
        if (Regex("(i (had|ate) )?(the )?same again|i (had|ate) (it|that|this) again|(count|log) (it|that|this) again").matches(q)) return call("last_meal", "more" to 1)

        return when (t) {
            "my alarms", "show my alarms", "what alarms have i got", "what alarms do i have", "list my alarms", "what alarms are set" -> call("list_alarms")
            "my reminders", "show my reminders", "what reminders have i got", "what reminders do i have", "list my reminders" -> call("list_reminders")
            "how many calories left", "how many calories have i got left", "how many calories do i have left", "calories today", "my calories", "how many calories have i had", "how many calories have i had today", "how many calories today",
            "what have i eaten today", "food today", "my food today" -> call("food_today")
            "i only had half of that", "i only had half", "i only ate half", "i only ate half of that", "i had half of that" -> call("change_food", "which" to "last", "times" to .5)
            "it was a bigger portion", "it was bigger", "it was a big one" -> call("change_food", "which" to "last", "times" to 1.3)
            "it was a smaller portion", "it was smaller", "it was a small one" -> call("change_food", "which" to "last", "times" to .75)
            "my pay", "my payslip", "what's my next payslip", "whats my next payslip", "what is my next payslip", "next payslip", "how much am i getting paid" -> call("get_pay")
            else -> Regex("open (?:up )?(?:the )?([\\w .&+'-]{2,24}?)(?: app)?").matchEntire(t)?.groupValues?.get(1)
                ?.takeIf { a -> listOf(" and ", " then ", " file", "document", " in ", " my ").none { it in " $a " } && !a.startsWith("my ") }?.let { call("open_app", "name" to it) }
        }
    }

    /** Said with a photo of food: "my lunch", "having this kebab", "suvalgiau pusę". Another day, or a question, is for the AI. Pure. */
    fun isMeal(said: String): Boolean = said.lowercase().let { t ->
        Regex("(?<!\\p{L})(my (food|meal|breakfast|lunch|dinner|snack|tea|supper|plate)|i'?m (eating|having|drinking)|(eating|having|ate|had|log|count) (this|that|it|half|all|some|a|an|the|my)|this is what i|(will|gonna|going to|about to|'ll) (eat|have)|(making|made|cooking|cooked|ordered) (this|these|it|some|a|my)|for (breakfast|lunch|dinner|tea|supper)|(su)?valg(au|iau|ysiu)|mano (maistas|pietūs|pietus|vakarienė|pusryčiai))(?!\\p{L})").containsMatchIn(t) &&
            !Regex("(?<!\\p{L})(yesterday|vakar|(mon|tues|wednes|thurs|fri|satur|sun)day|receipts?|recipe|cook|remind|menu|pdf|should|shift|rota|meeting|allerg\\p{L}*)(?!\\p{L})|\\?").containsMatchIn(t) && t.length < 240
    }

    /** "Try again", after something that didn't work. Pure. */
    fun isAgain(said: String): Boolean = Regex("(please |ok(ay)?,? )?((try|do|look at|check)( it| that| this| the photo)? again|retry|again|one more time|have another (go|look)|try now)( please| now)?").matches(said.lowercase().trim().trimEnd('.', '!', '?'))

    /** A photo sent as a receipt, with nothing else asked of it. Pure. */
    fun isReceipt(said: String): Boolean = said.lowercase().let { t ->
        // Letters of any language: a plain word boundary only knows the English ones
        Regex("(?<!\\p{L})(receipts?|kvit(as|ą|ai|us|o)|[čc]ek(is|į|i|iai|ius|io))(?!\\p{L})").containsMatchIn(t) &&
            !Regex("(?<!\\p{L})(ate|eaten|eat|remind|expense|work|pdf|document|split|suvalg\\p{L}*)(?!\\p{L})|\\?\\s*$").containsMatchIn(t) && t.length < 120
    }

    private val MONTHS = listOf("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec")
    private val WEEK = listOf("mon", "tue", "wed", "thu", "fri", "sat", "sun")

    /**
     * A day in words: "today", "friday", "the 3rd", "28 dec", "january 10th", "3/1" (day first). One with no year is
     * the first to come round from [earliest]; a weekday or a bare "the 3rd" the first from [from]. Null if it isn't clear.
     */
    fun day(s: String, from: LocalDate, earliest: LocalDate): LocalDate? {
        val x = s.trim().replace(Regex("^(and including|including) "), "")
        if (x == "today") return from
        if (x == "tomorrow") return from.plusDays(1)
        val week = "(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?"
        if (Regex(week).matches(x)) return (0L..6L).map { from.plusDays(it) }.first { it.dayOfWeek.value == WEEK.indexOf(x.take(3)) + 1 }
        val y = x.replace(Regex("^$week,? (?:the )?(?=\\d)"), "").removePrefix("the ").replace(" of ", " ")
        Regex("(\\d{1,2})(?:st|nd|rd|th)").matchEntire(y)?.let { m ->
            return (0L..62L).map { from.plusDays(it) }.firstOrNull { it.dayOfMonth == m.groupValues[1].toInt() }
        }
        val name = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
        val (d, m, yr) = Regex("(\\d{1,2})(?:st|nd|rd|th)? $name(?: (\\d{4}))?").matchEntire(y)?.let { Triple(it.groupValues[1], MONTHS.indexOf(it.groupValues[2].take(3)) + 1, it.groupValues[3]) }
            ?: Regex("$name (\\d{1,2})(?:st|nd|rd|th)?(?: (\\d{4}))?").matchEntire(y)?.let { Triple(it.groupValues[2], MONTHS.indexOf(it.groupValues[1].take(3)) + 1, it.groupValues[3]) }
            ?: Regex("(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?").matchEntire(y)?.let { Triple(it.groupValues[1], it.groupValues[2].toInt(), it.groupValues[3]) } ?: return null
        fun on(year: Int) = runCatching { LocalDate.of(year, m, d.toInt()) }.getOrNull()
        if (yr.isNotEmpty()) return on(yr.toInt())
        return listOfNotNull(on(earliest.year), on(earliest.year + 1)).firstOrNull { !it.isBefore(earliest) }
    }

    private fun hm(t: LocalTime) = "%02d:%02d".format(java.util.Locale.ROOT, t.hour, t.minute)

    private fun minutes(n: String, unit: String): Int {
        val each = if (unit.startsWith("h")) 60 else 1
        return when (n) { "a", "an" -> each; "half an" -> each / 2; else -> n.toInt() * each }
    }

    private fun number(w: String): Int? = w.toIntOrNull() ?: listOf("zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve").indexOf(w).takeIf { it >= 0 }

    /** A time that can only be read one way: with am or pm, or written in 24 hours ("06:30", "18:15", "midday"). */
    fun clear(s: String): LocalTime? {
        val x = s.trim()
        if (x == "noon" || x == "midday") return LocalTime.NOON
        Regex("(\\d{1,2})(?:[:.](\\d\\d))? ?(am|pm|a\\.m|p\\.m|in the morning|in the evening|tonight)").matchEntire(x)?.let { m ->
            val h = m.groupValues[1].toInt()
            if (h !in 1..12) return null
            val pm = m.groupValues[3].let { it.startsWith("p") || "evening" in it || it == "tonight" }
            // "12 tonight" is midnight to most and noon to a clock: not clear.
            if (h == 12 && "am" !in m.groupValues[3] && "pm" !in m.groupValues[3]) return null
            return of(h % 12 + if (pm) 12 else 0, m.groupValues[2])
        }
        Regex("(\\d\\d)[:.](\\d\\d)").matchEntire(x)?.let { m ->
            val h = m.groupValues[1].toInt()
            // "10:30" could be either half of the day; "06:30" and "18:15" couldn't.
            return if (h in 10..12) null else of(h, m.groupValues[2])
        }
        return null
    }

    /** "7", "7:30": read as it stands. */
    private fun loose(s: String): LocalTime? = Regex("(\\d{1,2})(?:[:.](\\d\\d))?").matchEntire(s.trim())?.let { of(it.groupValues[1].toInt(), it.groupValues[2]) }

    private fun of(h: Int, m: String): LocalTime? = runCatching { LocalTime.of(h, m.ifEmpty { "0" }.toInt()) }.getOrNull()
}

/**
 * What the box offers while you type: things you've asked before, then things Jarvis can do, whichever start
 * like what you've typed. One ending in "…" is a start to finish; the others are ready to send. Pure.
 */
object Suggest {
    val COMMON = listOf(
        "Clock me in", "Clock me out", "Clock me in at …", "Change my clock-in to …", "Change yesterday's clock-out to …",
        "Set an alarm for …", "Set 3 alarms from 6am every 5 minutes", "Wake me up at …", "What alarms have I got?", "Skip my work alarms tomorrow",
        "Remind me to …", "Remind me in 30 minutes to …", "What reminders have I got?", "Set a 10 minute timer",
        "What's my next payslip?", "What if I pick up 8 more hours?", "I want to save £… by …", "How's my savings goal?", "How do I catch up?", "How much can I spend?", "My rent is £… a month", "I pay my rent in two halves", "I'm not paying rent this payday", "Show all my payslips", "I've got £… left till payday",
        "What's on this week?", "When do I work next?", "Show my shifts this fortnight", "I'm working Saturday …", "I'm off on …", "Change Friday's shift to …", "Move Friday's shift to …", "Take away my shift on …", "I finish at … on Friday", "I'm on holiday from … to …", "I'm back from holiday",
        "How's the tube tomorrow?", "Do I need a coat today?", "What's the weather at the weekend?",
        "Put … in a folder", "What's in my folders?", "Open …", "Add to my calendar: …", "Take a note: …", "What do you know about me?", "Remember that …", "Find my payslip file", "Write a letter to …",
    )

    fun match(typed: String, asked: List<String>, max: Int = 4): List<String> {
        val t = typed.trim().lowercase().replace('’', '\'')
        if (t.length < 2) return emptyList()
        val words = t.split(' ').filter { it.isNotEmpty() }
        fun score(s: String): Int {
            val l = s.lowercase().replace('’', '\'')
            if (l.trimEnd('?', '…', ' ') == t.trimEnd('?', ' ')) return 0
            if (l.startsWith(t)) return 3
            // Every word typed starts a word in it.
            val have = l.split(' ', '-')
            return if (words.all { w -> have.any { it.startsWith(w) } }) (if (words.size > 1 || t.length > 2) 1 else 0) else 0
        }
        val mine = asked.filter { it.length in 4..60 && !it.contains('\n') && !it.contains("📎") }
        return (mine.map { it to score(it) * 2 + 1 } + COMMON.map { it to score(it) * 2 }).filter { it.second >= 2 }
            .sortedByDescending { it.second }.map { it.first }.distinctBy { it.lowercase().trimEnd('?', '.', ' ') }.take(max)
    }
}
