package com.eldablos.crimson.assistant

import com.eldablos.crimson.core.Shifts.Shift
import org.json.JSONArray
import org.json.JSONObject
import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime

/**
 * Shift changes said the way people say them, worked out against the shifts you already have, with no AI:
 * "I'm working Saturday 7 till 6", "I'm off Friday", "change Tuesday to 10-6", "I finish at 6 on Monday",
 * "start an hour later tomorrow", "move Friday to Saturday", "swap Friday with Sunday". The answer is the whole
 * change as one `set_shifts` call (so it has one Undo). Anything with two readings is null and goes to the AI. Pure.
 */
object ShiftTalk {
    private const val WEEKDAY = "(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?"
    private const val MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
    private const val DAY = "(?:today|tomorrow|(?:$WEEKDAY,? )?(?:the )?\\d{1,2}(?:st|nd|rd|th)?(?: of)? $MONTH|(?:$WEEKDAY,? )?$MONTH \\d{1,2}(?:st|nd|rd|th)?" +
        "|(?:$WEEKDAY,? )?(?:the )?\\d{1,2}(?:st|nd|rd|th)|(?:$WEEKDAY )?\\d{1,2}/\\d{1,2}|(?:this )?$WEEKDAY)"
    private const val DAYS = "($DAY(?:(?:, and |, | and | & )$DAY)*|$WEEKDAY (?:to|till|until|-) $WEEKDAY)"
    private const val TIME = "(?:\\d{1,2}(?:[:.]\\d\\d)? ?(?:am|pm)?|noon|midday|midnight)"
    private const val RANGE = "(?:from |at )?($TIME) ?(?:to|till|til|until|-|–) ?($TIME)"
    private const val ME = "(?:i'?m |i am |i'?ll be |i will be |i'?ve |i have |i )"

    /** Two shifts on one day, or a change that can't be: not for here. */
    private class Unclear : Exception()

    fun parse(said: String, shifts: Map<LocalDate, Shift>, now: LocalDateTime): Quick.Call? {
        val t = tidy(said) ?: return null
        val edits = try {
            one(t, shifts, now) ?: clauses(t, shifts, now)
        } catch (e: Unclear) { null } ?: return null
        if (edits.isEmpty()) return null
        val args = JSONObject()
        val set = JSONArray()
        val off = JSONArray()
        for ((d, s) in edits.toSortedMap()) {
            if (s == null) off.put(d.toString())
            else set.put(JSONObject().put("date", d.toString()).put("start", hm(s.start)).put("end", hm(s.end)).also { if (s.name != "SHIFT") it.put("name", s.name) })
        }
        if (set.length() > 0) args.put("shifts", set)
        if (off.length() > 0) args.put("days_off", off)
        return Quick.Call("set_shifts", args)
    }

    private fun tidy(said: String): String? {
        if ('\n' in said || said.length > 140) return null
        var t = said.trim().lowercase().replace('’', '\'').replace(Regex("\\s+"), " ")
        val asked = t.endsWith("?")
        t = t.trimEnd('.', '!', '?', ' ')
        t = t.replace(Regex("^(?:(?:hey|ok|okay) )?jarvis[, ]+"), "")
        val polite = Regex("^(?:please |can you |could you |can u |actually,? |so |ok,? |oh,? |hey,? |just |also,? )+")
        // "Am I working Saturday?" is a question; "can you move Friday to Saturday?" isn't.
        if (asked && !Regex("^(?:please |hey,? )?(?:can|could) (?:you|u) ").containsMatchIn(t)) return null
        t = t.replace(polite, "").replace(Regex("(?: instead(?! of)| please| now| actually| thanks| thank you| mate)+$"), "")
        // The words that change nothing: "at work", "this Friday".
        return t.replace(Regex(" (?:at|for) work\\b|(?<=\\boff) work\\b"), "").replace(Regex("\\b(?:this|on this coming|coming) (?=$WEEKDAY)"), "").trim()
    }

    /** "I'm working Saturday 7 till 6 and off Sunday": each part on its own, all of them understood or none. */
    private fun clauses(t: String, shifts: Map<LocalDate, Shift>, now: LocalDateTime): Map<LocalDate, Shift?>? {
        val parts = t.split(Regex("(?:, and |, but |, then |, | and | but | then )")).map { it.trim() }.filter { it.isNotEmpty() }
        if (parts.size !in 2..7) return null
        val out = HashMap<LocalDate, Shift?>()
        var working = false
        for (p in parts) {
            val e = one(p, shifts, now) ?: (if (working) one("i'm working $p", shifts, now) else null) ?: return null
            // "Saturday 7 till 6, Sunday 8 till 4" carries on from "I'm working".
            if (e.values.any { it != null }) working = true
            for ((d, s) in e) { if (d in out) throw Unclear(); out[d] = s }
        }
        return out
    }

    private fun one(t: String, shifts: Map<LocalDate, Shift>, now: LocalDateTime): Map<LocalDate, Shift?>? {
        fun m(rx: String) = Regex(rx).matchEntire(t)?.groupValues?.drop(1)
        fun old(d: String): Pair<LocalDate, Shift> = day(d, shifts, now, true).let { it to (shifts[it] ?: throw Unclear()) }

        // --- Working: new shifts, or new hours for one ---
        val work = "(?:$ME?(?:also |now |actually )?(?:working|work|doing|on shift|on|in|covering|got a shift|got work|picked up a shift|picked up|got)|(?:add|put|give|book)(?: me)?(?: down| in)?(?: a| an| another| my)?(?: extra)?(?: work)?(?: shifts?)?(?: in)?|shifts?)"
        (m("$work (?:on |for )?$DAYS,? (?:for |is )?$RANGE") ?: m("$work $RANGE (?:on |for |this )?$DAYS")?.let { listOf(it[2], it[0], it[1]) })?.let { (d, a, b) ->
            val s = range(a, b)
            return days(d, shifts, now, false).associateWith { s }
        }
        val change = "(?:change|move|make|set|update|switch|edit|adjust)"
        val shiftOn = "(?:my |the )?(?:$DAY(?:'?s)?(?: shift| hours| times?)?|(?:shift|hours) (?:on |for )?$DAY)"
        fun dayIn(x: String): String = Regex("$DAY(?='?s? |'?s?$)").findAll(x).lastOrNull { it.value.isNotBlank() }?.value ?: throw Unclear()
        (m("$change ($shiftOn),? (?:to be |to |be |so it's |as )?$RANGE") ?: m("($shiftOn) (?:is|are|has changed to|has been changed to|changed to|moved to|will be) (?:now )?$RANGE"))?.let { (d, a, b) ->
            val date = day(dayIn(d), shifts, now, true)
            return mapOf(date to range(a, b).named(shifts[date]))
        }

        // --- One end of it: "I finish at 6 on Monday", "change my start on Monday to 8" ---
        val end = "(start|starting|begin|finish|finishing|end|ending|stay until|stay till|staying until|staying till|working until|working till)(?:s|es)?"
        val me = "$ME?(?:now |only |actually )?"
        (m("$me$end (?:at |by )?($TIME) (?:on )?($DAY)") ?: m("$me$end (?:on )?($DAY) (?:at |by )?($TIME)")?.let { listOf(it[0], it[2], it[1]) }
            ?: m("(?:on )?($DAY),? $me$end (?:at |by )?($TIME)")?.let { listOf(it[1], it[2], it[0]) }
            ?: m("(?:my )?($shiftOn) (?:now )?$end (?:at )?($TIME)")?.let { listOf(it[1], it[2], dayIn(it[0])) }
            ?: m("$change (?:my |the )?(start|finish|end)(?: time)? (?:on |for )?($DAY) (?:to |at )?($TIME)")?.let { listOf(it[0], it[2], it[1]) }
            ?: m("$change (?:my )?($DAY)(?:'?s)? (?:shift )?(?:to )?(start|finish|end)(?: time)? (?:to |at )?($TIME)")?.let { listOf(it[1], it[2], it[0]) })?.let { (which, at, d) ->
            val (date, was) = old(d)
            return mapOf(date to if (first(which)) was.starting(near(at, was.start) { valid(it, was.end) }) else was.ending(near(at, was.end) { valid(was.start, it) }))
        }
        // "Start an hour later tomorrow", "I finish 30 minutes early on Friday".
        val much = "(an hour|1 hour|half an hour|half hour|an hour and a half|\\d{1,3} ?(?:minutes?|mins?|hours?|hrs?)) (later|late|earlier|early)"
        (m("$me$end $much (?:on )?($DAY)") ?: m("$me$end (?:on )?($DAY) $much")?.let { listOf(it[0], it[2], it[3], it[1]) }
            ?: m("(?:on )?($DAY),? $me$end $much")?.let { listOf(it[1], it[2], it[3], it[0]) })?.let { (which, by, way, d) ->
            val (date, was) = old(d)
            val n = minutes(by) * if (way.startsWith("late")) 1 else -1
            val s = if (first(which)) was.starting(was.start.plusMinutes(n)) else was.ending(was.end.plusMinutes(n))
            if (!valid(s.start, s.end)) throw Unclear()
            return mapOf(date to s)
        }

        // --- Off ---
        (m("$ME?(?:now |actually )?(?:got |having |taking )?(?:the day )?off (?:on )?$DAYS") ?: m("$ME?(?:now )?(?:got |having |taking )?$DAYS off")
            ?: m("(?:$ME(?:not|no longer|not actually) (?:working|in|on shift|on)|i (?:don't|dont|do not) (?:work|have work|have a shift)|i(?:'?m| am) not needed|no (?:work|shifts?)|day off) (?:on )?$DAYS")
            ?: m("(?:cancel|remove|delete|take away|take off|take out|drop|clear|scrap|lose|get rid of) (?:my |the |all my )?(?:work )?shifts? (?:on |for |from )?$DAYS")
            ?: m("(?:cancel|remove|delete|take away|take off|take out|drop|clear|scrap|lose|get rid of) (?:my |the )?$DAYS(?:'?s)? shifts?")
            ?: m("take $DAYS off") ?: m("they(?:'ve)? (?:cancelled|canceled|dropped|taken away|took away) (?:my |the )?$DAYS(?:'?s)? shifts?")
            ?: m("(?:my )?(?:shift on )?$DAYS(?:'?s)?(?: shift)? (?:is|has been|was|got|are) (?:now )?(?:cancelled|canceled|off)"))?.let { (d) ->
            return days(d, shifts, now, true).associateWith { null }
        }

        // --- Moving one to another day, with new hours or not ---
        (m("(?:move|change|switch|shift) ($shiftOn) (?:to|on to|onto) (?:the )?($DAY)(?:,? $RANGE)?")
            ?: m("$me(?:working|work|doing) ($DAY)(?:,? $RANGE)? instead of ($DAY)")?.let { listOf(it[3], it[0], it[1], it[2]) }
            ?: m("$me(?:working|work|doing) ($DAY) instead of ($DAY)(?:,? $RANGE)?")?.let { listOf(it[1], it[0], it[2], it[3]) })?.let { (from, to, a, b) ->
            val (d, was) = old(dayIn(from))
            val d2 = day(to, shifts, now, false)
            // Somewhere there's already a shift: which one goes is a question.
            if (d2 == d || shifts[d2] != null) throw Unclear()
            return mapOf(d to null, d2 to if (a.isEmpty()) was else range(a, b).named(was))
        }
        m("swap ($shiftOn) (?:with|for|and|to) ($shiftOn)")?.let { (x, y) ->
            val (d, was) = old(dayIn(x))
            val d2 = day(dayIn(y), shifts, now, false)
            if (d2 == d) throw Unclear()
            return mapOf(d to shifts[d2], d2 to was)
        }
        return null
    }

    private fun first(which: String) = which.startsWith("start") || which == "begin"

    private fun days(s: String, shifts: Map<LocalDate, Shift>, now: LocalDateTime, existing: Boolean): List<LocalDate> {
        Regex("($WEEKDAY) (?:to|till|until|-) ($WEEKDAY)").matchEntire(s)?.let { r ->
            val a = day(r.groupValues[1], shifts, now, existing)
            val b = Quick.day(r.groupValues[2], a, a) ?: throw Unclear()
            return generateSequence(a) { it.plusDays(1) }.takeWhile { !it.isAfter(b) }.toList()
        }
        val each = s.split(Regex(", and |, (?=(?:today|tomorrow|the |$WEEKDAY|\\d))| and | & ")).map { day(it, shifts, now, existing) }
        if (each.toSet().size != each.size) throw Unclear()
        return each
    }

    /** The date meant. A weekday that's today's own could be a week away: the one with a shift, or a question. */
    private fun day(s: String, shifts: Map<LocalDate, Shift>, now: LocalDateTime, existing: Boolean): LocalDate {
        val today = now.toLocalDate()
        val d = Quick.day(s, today, today) ?: throw Unclear()
        if (d == today && Regex("(?:this )?$WEEKDAY").matches(s)) {
            val here = shifts[today] != null
            val next = shifts[today.plusDays(7)] != null
            if (existing && here != next) return if (here) today else today.plusDays(7)
            throw Unclear()
        }
        return d
    }

    /** Both ends: "7 till 6" is 07:00–18:00, "2 to 10" is 14:00–22:00, "10pm to 6" is overnight. */
    fun range(a: String, b: String): Shift {
        val start = exact(a) ?: bare(a).let { (h, min) ->
            when (h) {
                in 6..11 -> LocalTime.of(h, min)
                12 -> LocalTime.of(12, min)
                in 1..4 -> LocalTime.of(h + 12, min)
                // Five could be either.
                else -> throw Unclear()
            }
        }
        val end = exact(b) ?: bare(b).let { (h, min) -> listOf(LocalTime.of(h % 12, min), LocalTime.of(h % 12 + 12, min)).filter { Shift(start, it, "").minutes in 120..12 * 60 }.minByOrNull { Shift(start, it, "").minutes } ?: throw Unclear() }
        if (!valid(start, end)) throw Unclear()
        return Shift(start, end, "SHIFT")
    }

    /** One end, read as whichever half of the day is nearer to what it was. */
    private fun near(s: String, was: LocalTime, ok: (LocalTime) -> Boolean): LocalTime {
        val times = exact(s)?.let { listOf(it) } ?: bare(s).let { (h, min) -> listOf(LocalTime.of(h % 12, min), LocalTime.of(h % 12 + 12, min)) }
        return times.filter(ok).minByOrNull { val m = Math.abs(Duration.between(was, it).toMinutes()); minOf(m, 24 * 60 - m) } ?: throw Unclear()
    }

    /** A time with am or pm, in 24 hours, or a word. */
    private fun exact(s: String): LocalTime? {
        val x = s.trim()
        if (x == "noon" || x == "midday") return LocalTime.NOON
        if (x == "midnight") return LocalTime.MIDNIGHT
        val g = Regex("(\\d{1,2})(?:[:.](\\d\\d))? ?(am|pm)?").matchEntire(x)?.groupValues ?: throw Unclear()
        val h = g[1].toInt()
        val min = g[2].ifEmpty { "0" }.toInt()
        if (min > 59 || h > 23) throw Unclear()
        if (g[3].isNotEmpty()) { if (h !in 1..12) throw Unclear(); return LocalTime.of(h % 12 + if (g[3] == "pm") 12 else 0, min) }
        return if (h == 0 || h > 12 || g[1].startsWith("0")) LocalTime.of(h, min) else null
    }

    private fun bare(s: String): Pair<Int, Int> = s.trim().split(':', '.').let { it[0].trim().toInt() to (it.getOrNull(1)?.trim()?.toInt() ?: 0) }

    /** A real shift: two hours to fourteen. */
    private fun valid(a: LocalTime, b: LocalTime) = Shift(a, b, "").minutes in 120..14 * 60

    private fun minutes(s: String): Long = when (s) {
        "an hour", "1 hour" -> 60
        "half an hour", "half hour" -> 30
        "an hour and a half" -> 90
        else -> s.takeWhile { it.isDigit() }.toLong() * if ("h" in s) 60 else 1
    }

    private fun Shift.starting(t: LocalTime) = Shift(t, end, name)
    private fun Shift.ending(t: LocalTime) = Shift(start, t, name)
    private fun Shift.named(was: Shift?) = Shift(start, end, was?.name ?: name)
    private fun hm(t: LocalTime) = "%02d:%02d".format(java.util.Locale.ROOT, t.hour, t.minute)
}
