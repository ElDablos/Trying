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
