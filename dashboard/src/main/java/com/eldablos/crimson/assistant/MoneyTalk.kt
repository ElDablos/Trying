package com.eldablos.crimson.assistant

import org.json.JSONObject
import java.time.LocalDate

/**
 * Savings and payday, said the way you'd say it: "I moved £50 into my savings yesterday", "I didn't put anything
 * aside this week", "we're getting paid a day early". Only wordings that can mean one thing; the rest goes to the AI.
 * Pure, for tests. [parse] takes the words in lower case, without the full stop.
 */
object MoneyTalk {
    private const val MONEY = "£?(\\d{1,5}(?:,\\d{3})?(?:\\.\\d{1,2})?)(?: ?£| pounds| quid)?"
    private const val I = "(?:so |and |but |also |ok |okay )?(?:i |i've |i have |ive )?(?:just |only |finally |also |actually )?"
    private const val POT = "(?:the |my )?(?:savings?(?: pot| account| goal)?|pot)"
    private const val WHEN = "(?: (today|yesterday|last \\w+|(?:on )?(?:the )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|on (?:the )?.{3,20}))?"
    private const val WHY = "(?:,? (?:(?:just )?this (?:time|year|week|month|fortnight|once)|next (?:time|week)|(?:as |it's |its )?(?:just )?a one[- ]off|(?:because|cos|coz|due|for|as) .+))*"
    private const val PAYDAY = "(?:my |the |our )?(?:next )?pay ?day"

    fun parse(t: String, today: LocalDate): Quick.Call? {
        fun goal(vararg a: Pair<String, Any?>) = Quick.Call("savings_goal", JSONObject().also { o -> a.forEach { (k, v) -> if (v != null) o.put(k, v) } })
        fun pay(vararg a: Pair<String, Any?>) = Quick.Call("move_payday", JSONObject().also { o -> a.forEach { (k, v) -> if (v != null) o.put(k, v) } })
        fun num(s: String) = s.replace(",", "").toDouble()

        // Extra on a payday that's coming: "put £100 extra into my savings next payday".
        Regex("$I(?:put|save|add|move|i'll put|i'll save|i want to put|i want to save) (?:an )?(?:extra )?$MONEY (?:extra )?(?:aside |away )?(?:(?:in|into|to|towards) (?:the |my )?([a-z' ]{2,24}?)(?: goal| pot)? )?(?:on |from )?(?:my )?(this payday|next payday|.{3,24})").matchEntire(t)?.takeIf { "extra" in t }?.let { m ->
            val on = if (m.groupValues[3].endsWith("payday")) null else Quick.day(m.groupValues[3], today, today)?.takeIf { it.isAfter(today) } ?: return@let
            return goal("extra" to num(m.groupValues[1]), "for" to m.groupValues[2].takeIf { it.isNotEmpty() && !Regex("savings?").matches(it) }, "on" to on?.toString())
        }

        // Money in: "I put £40 aside", "moved 50 to my savings on Tuesday", "put £30 towards Japan".
        Regex("$I(?:put|moved|move|saved|save|added|add|transferred|transfer|sent|paid) $MONEY(?: more| extra)?(?: (?:aside|away|(?:in|into|in to|to) $POT|(?:towards|to|into|for) (?:the |my )?([a-z' ]{2,20}?)(?: (?:pot|goal|savings?|fund))))?$WHEN").matchEntire(t)?.let { m ->
            // "I put 40 in": in what? Only with savings words, or "saved".
            if (!Regex("saved|save|aside|away|savings?|pot|goal|fund|towards").containsMatchIn(t)) return null
            val on = past(m.groupValues[3], today) ?: return null
            return goal("add" to num(m.groupValues[1]), "for" to m.groupValues[2].takeIf { it.isNotEmpty() }, "on" to on.toString())
        }
        // Money out.
        Regex("$I(?:take|took|taken|borrowed|withdrew|spent|had to take) $MONEY(?: out)? (?:of|from|out of) (?:$POT|(?:the |my )?([a-z' ]{2,20}?) (?:pot|goal|savings?|fund))$WHEN").matchEntire(t)?.let { m ->
            val on = past(m.groupValues[3], today) ?: return null
            return goal("add" to -num(m.groupValues[1]), "for" to m.groupValues[2].takeIf { it.isNotEmpty() }, "on" to on.toString())
        }
        // The whole share, late or not, with no figure.
        Regex("$I(?:put|moved|paid|transferred|done|sorted) (?:it |the money |this payday's |the savings |my savings )?(?:aside|away|(?:in|into|to) $POT|savings)(?: late)?$WHEN").matchEntire(t)?.let { m ->
            val on = past(m.groupValues[1], today) ?: return null
            return goal("share" to true, "on" to on.toString())
        }
        // Nothing this time, or not next time.
        val period = "(?: (?:on |for )?(this|last|next)? ?(?:week|payday|fortnight|time|month|pay))?"
        Regex("$I(?:didn't|didnt|did not|haven't|havent|have not|never|couldn't|couldnt|could not|can't|cant|cannot|won't|wont|will not|won't be able to|forgot to|failed to|won't manage to) (?:put|move|moved|save|saved|manage to save|add|set) ?(?:any|anything|any money|money|nothing|it|some)?(?: (?:aside|away|(?:in|into|to) $POT))?$period").matchEntire(t)?.let { m ->
            if (!Regex("save|aside|away|savings?|pot").containsMatchIn(t)) return null
            return goal("missed" to if (m.groupValues[1] == "next" || Regex("\\b(can't|cant|cannot|won't|wont|will not)\\b").containsMatchIn(t)) "next" else "last")
        }
        Regex("$I(missed|skipped|forgot|miss|skip) (?:my |the |a |saving |putting )*(?:savings?|money aside|saving payment|savings payment)$period").matchEntire(t)?.let { m ->
            return goal("missed" to if (m.groupValues[2] == "next" || m.groupValues[1] == "skip" && m.groupValues[2] != "last") "next" else "last")
        }
        if (Regex("(?:re-?calculate|re-?work|update|redo|work out)(?: my| the)? (?:savings?|goals?)(?: goals?| again| plan)?").matches(t)) return goal()
        Regex("(?:i've |i have |there's |i )?(?:actually |already )?(?:got |have )?$MONEY (?:already )?(?:in $POT|saved)(?: already| so far| now| in total| altogether)+").matchEntire(t)?.let { return goal("saved" to num(it.groupValues[1])) }

        // Back on track, the way you picked.
        Regex("catch (?:me )?up(?: on (?:my |the )?([a-z' ]{2,24}?))?(?: goal| pot)?(?: (next payday|in one go|over (?:the )?(?:next )?(\\d|one|two|three) (?:paydays?|pays)))").matchEntire(t)?.let { m ->
            val n = when (m.groupValues[3]) { "", "1", "one" -> 1; "two" -> 2; "three" -> 3; else -> m.groupValues[3].toInt() }
            return goal("catch_up" to n, "for" to m.groupValues[1].takeIf { it.isNotEmpty() && !Regex("savings?").matches(it) })
        }
        Regex("spread (?:it|(?:my |the )?([a-z' ]{2,24}?)) out(?: evenly)?").matchEntire(t)?.let { m -> return goal("catch_up" to 0, "for" to m.groupValues[1].takeIf { it.isNotEmpty() && !Regex("savings?").matches(it) }) }
        Regex("finish (?:my |the )?([a-z' ]{2,24}?)(?: goal| pot)? by (.+)").matchEntire(t)?.let { m ->
            val by = Quick.day(m.groupValues[2], today, today) ?: return null
            return goal("by" to by.toString(), "for" to m.groupValues[1].takeIf { !Regex("savings?").matches(it) })
        }

        // Bills and the paydays they come out of.
        fun once(name: String, what: String, days: List<String>, amount: Double? = null) = Quick.Call("money_plan", JSONObject().put("one_payday", org.json.JSONArray().also { l -> days.forEach { d -> l.put(JSONObject().put("name", name).put("payday", d).put("what", what).also { o -> if (amount != null) o.put("amount", amount) }) } }))
        /** "this", "next", or a date said any way. */
        fun payday(s: String): String? = s.trim().removePrefix("my ").removePrefix("the ").removeSuffix(" payday").removeSuffix(" pay").trim().let { x -> if (x == "this" || x == "next") x else Quick.day(x, today, today.minusDays(13))?.toString() }
        Regex("$I(?:i'm |i am |we're )?(?:(?:not|won't be|will not be) paying|(?:won't|will not|don't want to|do not want to|not going to|can't) pay|skip|skipping) (?:my |the |any )?([a-z' ]{2,24}?)(?: (?:from|with|out of|on|for|using))? ((?:my |the )?(?:this|next|\\d{1,2}(?:st|nd|rd|th)?.{0,12}?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\\w* \\d{1,2}(?:st|nd|rd|th)?)(?: pay ?day| pay)?)(?: money)?").matchEntire(t)?.let { m ->
            if (Regex("savings?|goal").containsMatchIn(m.groupValues[1])) return@let
            return payday(m.groupValues[2])?.let { once(m.groupValues[1], "skip", listOf(it)) }
        }
        Regex("$I(?:i'll |i will |i )?(?:pay |paying |take )?(?:my |the )?([a-z' ]{2,24}?) (?:comes out of|comes from|is paid from|from|out of|with|on) (?:my |the )?(.{3,18}?) and (?:my |the )?(.{3,18}?)(?: paydays?| pay)?(?: instead| only)?").matchEntire(t)?.takeIf { "payday" in t || "comes out" in t || t.startsWith("i pay") || t.startsWith("i'll pay") }?.let { m ->
            val b = Quick.day(m.groupValues[3], today, today.minusDays(13)) ?: return@let
            // "The 15th and 29th January": both in January.
            val a = Regex("(\\d{1,2})(?:st|nd|rd|th)?").matchEntire(m.groupValues[2])?.let { runCatching { b.withDayOfMonth(it.groupValues[1].toInt()) }.getOrNull() } ?: Quick.day(m.groupValues[2], today, today.minusDays(13)) ?: return@let
            return once(m.groupValues[1], "use", listOf(a.toString(), b.toString()))
        }
        Regex("$I(?:i )?pay (?:my |the )?([a-z' ]{2,24}?) in (?:two|2) (?:halves|parts|goes|payments|bits)(?:,? .*)?|(?:my |the )?([a-z' ]{2,24}?) comes out of (?:my )?(first|last|one|two|1|2)(?: pay ?days?)? (?:a|each|every|of the|of each|of every|per) month").matchEntire(t)?.let { m ->
            val g = m.groupValues
            return Quick.Call("money_plan", JSONObject().put("bills", org.json.JSONArray().put(JSONObject().put("name", g[1] + g[2]).put("paydays_a_month", if (g[3] in listOf("first", "last", "one", "1")) 1 else 2).also { if (g[3] == "first" || g[3] == "last") it.put("from_last", g[3] == "last") })))
        }
        Regex("(?:i've |i have |i )(?:just |already )?paid (?:my |the )([a-z' ]{2,24}?)(?: bill)?(?: today| already| now)?").matchEntire(t)?.let { return once(it.groupValues[1], "paid", listOf("this")) }
        Regex("(?:i'm |i am |i'll |i will |we're )?(?:be )?(?:getting|get|only getting) $MONEY( extra| more| bonus)?(?: paid)?(?: on| in)? ((?:my |the )?(?:this|next) (?:payday|pay))").matchEntire(t)?.let { m ->
            return payday(m.groupValues[3])?.let { once("pay", if (m.groupValues[2].isEmpty()) "amount" else "extra", listOf(it), num(m.groupValues[1])) }
        }

        // The money plan: "my rent is £600 a month on the 1st", "£60 a week on food", "I get about £900 a payday".
        val every = "(?:a|per|every|each) (week|fortnight|month|year|payday)|(weekly|monthly|yearly)"
        fun often(a: String, b: String) = a.ifEmpty { b.removeSuffix("ly") }.let { if (it == "payday") "fortnight" else it }
        fun plan(name: String, amount: String, how: String, day: String): Quick.Call? {
            val n = name.trim().removeSuffix(" bill")
            if (Regex("pay|wages?|salary|income|take[- ]home|goal|savings?|shift|hours?|it|that|this|he|she|they").matches(n)) return null
            val o = JSONObject().put("name", n).put("amount", num(amount)).put("every", how)
            day.toIntOrNull()?.let { o.put("day", it) }
            return Quick.Call("money_plan", JSONObject().put(if (Regex("food|groceries|eating out|going out|entertainment|fun|clothes|shopping|drinks|coffee|nights out|takeaways?|treats").matches(n)) "spending" else "bills", org.json.JSONArray().put(o)))
        }
        val on = "(?: (?:on|due|due on)? ?(?:the )?(\\d{1,2})(?:st|nd|rd|th))?"
        Regex("(?:my |the )?([a-z' ]{2,24}?)(?: is| costs?| costs me| comes to)? (?:about |around )?$MONEY (?:$every)$on").matchEntire(t)?.let { m ->
            val g = m.groupValues
            if (Regex("(?:i |we |i'?m |i've ).*|.*\\b(?:save|spend|pay|put|get|paid|earn)\\b.*").matches(g[1])) return@let
            return plan(g[1], g[2], often(g[3], g[4]), g[5])
        }
        Regex("(?:i |we )?(?:want to |can |only want to |'?d like to )?(?:spend|pay)(?: about| around| up to)? $MONEY (?:$every) (?:on|for) (?:my |the )?([a-z' ]{2,24}?)$on").matchEntire(t)?.let { m ->
            val g = m.groupValues
            return plan(g[4], g[1], often(g[2], g[3]), g[5])
        }
        Regex("(?:i |we )(?:get|take home|bring home|usually get|get paid|normally get)(?: about| around| roughly)? $MONEY (?:a|per|each|every) (?:payday|fortnight|two weeks)").matchEntire(t)?.let { return Quick.Call("money_plan", JSONObject().put("pay", num(it.groupValues[1]))) }

        // Payday, moved this once.
        val who = "(?:so |also |btw )?(?:this (?:year|time|week|month),? )?(?:i'm |im |i am |i'll |i will |i |we're |we are |we'll |we will |we |they're |they are |they |work is |work's |work |my (?:work|company|job)(?: is|'s| will)? |the company is )?"
        val paid = "$who(?:be )?(?:getting |get )?(?:paid|pay (?:us|me)|paying (?:us|me))"
        val moves = "(?:(?:move|change|set|put|bring) $PAYDAY(?: to| forward| back| for)?|$PAYDAY(?:'s| is| will be| has| got| was)?(?: been)?(?: moved| changed| coming| going to be)?(?: to| for| forward)?)"
        Regex("(?:$paid|$moves)(?: by)? (a|one|1|two|2|three|3) days? (early|earlier|forward|late|later|back)$WHY").matchEntire(t)?.let { m ->
            val n = when (m.groupValues[1]) { "a", "one", "1" -> 1; "two", "2" -> 2; else -> 3 }
            return pay("days" to if (m.groupValues[2].startsWith("earl") || m.groupValues[2] == "forward") -n else n)
        }
        if (Regex("(?:(?:put|set|move|change) )?$PAYDAY(?:'s| is)?(?: back)?(?: to| on)? (?:back to )?(?:normal|usual|the usual day|its usual day|the normal day)(?: again)?|undo (?:the )?pay ?day move").matches(t)) return pay("usual" to true)
        Regex("(?:$paid(?: early| late)?(?: on)?|$moves(?: early| late)?(?: on)?) ((?:this |next )?(?:the )?.{3,22}?)(?: instead)?$WHY").matchEntire(t)?.let { m ->
            // "Next Thursday" could be either one.
            val x = m.groupValues[1].removePrefix("this ").let { if (it.startsWith("next ")) return null else it }
            return Quick.day(x, today, today)?.let { pay("to" to it.toString()) }
        }
        return null
    }

    /** Questions about it that need no AI: "how much can I spend?", "how do I catch up?". */
    fun asks(t: String): Quick.Call? = when {
        Regex("(?:show |show me |open |what's |see )?my (?:money plan|budget)|(?:help me )?(?:plan|budget) my money|how much (?:can|should) i spend(?: on (?:food|going out|entertainment|fun|food and (?:entertainment|going out|fun)))?(?: (?:a|per|each|this) (?:week|payday|month|fortnight))?").matches(t) -> Quick.Call("money_plan")
        Regex("how (?:do|can|should) i (?:catch up|get back on track)(?: (?:on|with) my (?:savings?|goals?)(?: goals?)?)?|(?:am i|how far) behind on my (?:savings?|goals?)|how much extra (?:should|do) i (?:need to )?(?:put (?:away|aside)|save)").matches(t) -> Quick.Call("savings_goal")
        else -> null
    }

    /** "yesterday", "on Tuesday", "last Friday", "on the 29th": a day that's been. Nothing said is today. */
    private fun past(s: String, today: LocalDate): LocalDate? {
        val x = s.trim().removePrefix("on ").removePrefix("the ").trim()
        if (x.isEmpty() || x == "today") return today
        if (x == "yesterday") return today.minusDays(1)
        val last = x.startsWith("last ")
        val d = x.removePrefix("last ")
        if (Regex("(mon|tues|wednes|thurs|fri|satur|sun)day").matches(d)) return Quick.day(d, today, today)?.let { if (it == today && !last) it else it.minusDays(7) }
        if (last) return null
        Regex("(\\d{1,2})(?:st|nd|rd|th)").matchEntire(d)?.let { m -> return (0L..40L).map { today.minusDays(it) }.firstOrNull { it.dayOfMonth == m.groupValues[1].toInt() } }
        return Quick.day(d, today, today.minusDays(120))?.takeIf { !it.isAfter(today) }
    }
}
