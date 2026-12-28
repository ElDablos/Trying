package com.eldablos.crimsonclean

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

const val DAY = 86_400_000L

/** What an app is for, where that changes the advice. [careful]: rarely opened, but missed when it's gone. [oneIsEnough]: two of them do the same job. */
enum class Kind(val label: String, val careful: String? = null, val oneIsEnough: Boolean = false) {
    AUTH("sign-in codes", "It may hold sign-in codes. Move them first, or you could be locked out of accounts."),
    BANK("money", "It's a money app. Check you can still get into the account without it."),
    ID("ID and government", "It may hold ID or official records."),
    HEALTH("health", "It may hold health records or prescriptions."),
    WORK("work", "It looks like a work app."),
    VPN("VPN", "It's a VPN, which works without being opened."),
    HOME("smart home", "It may control something in your home."),
    DEVICE("a connected device", "It may run your watch, earbuds or another device."),
    TRAVEL("travel", "Check there are no tickets or bookings in it."),
    UTILITY("bills and network", "You may need it for a bill or your phone contract."),
    BROWSER("browser", oneIsEnough = true), MUSIC("music", oneIsEnough = true), MAPS("maps", oneIsEnough = true),
    NOTES("notes", "Check there are no notes you want in it.", true), EMAIL("email", oneIsEnough = true), CLOUD("cloud storage", "Check your files are somewhere else too.", true),
    WEATHER("weather", oneIsEnough = true), AI("AI assistant", oneIsEnough = true), FOOD("food delivery", oneIsEnough = true), TAXI("taxi", oneIsEnough = true),
    TV("TV and films", oneIsEnough = true), EDITOR("photo and video editing", oneIsEnough = true), SCANNER("scanner", oneIsEnough = true),
    CHAT("messages", "Check there are no chats you want to keep."),
    GAME("game", "Your progress may be lost unless it's saved to an account."),
    OTHER("");

    /** Never told to remove outright. */
    val guarded get() = ordinal <= UTILITY.ordinal
}

enum class Verdict(val label: String) { REMOVE("Remove"), CALL("Your call"), KEEP("Keep") }

/** Something an app may see or do. */
enum class Access(val label: String) { LOCATION("Location"), ALWAYS("Location all the time"), CAMERA("Camera"), MIC("Microphone"), CONTACTS("Contacts"), SMS("Text messages"), CALLS("Calls"), PHOTOS("Photos and videos"), CALENDAR("Calendar"), BODY("Body sensors") }

/** Everything found out about an app. Times are 0 when there's no record, sizes are in bytes. [months]: time open in each of the last six, oldest first. */
data class App(
    val pkg: String, val label: String, val system: Boolean = false, val launchable: Boolean = true,
    val installed: Long = 0, val updated: Long = 0, val lastUsed: Long = 0, val recent: Long = 0, val months: List<Long> = emptyList(), val background: Long = 0,
    val code: Long = 0, val data: Long = 0, val cache: Long = 0, val net: Long = 0,
    /** The shop it came from, or null for a file. */ val source: String? = "Play Store",
    val access: Set<Access> = emptySet(), /** A job it does for the phone, such as "Your keyboard". */ val role: String? = null,
    val game: Boolean = false, val widgets: Boolean = false, val archivable: Boolean = false, val enabled: Boolean = true,
) {
    val size get() = code + data
}

class Judged(val app: App, val kind: Kind, val verdict: Verdict, /** The main reason, in one line. */ val why: String, val more: List<String>, val warnings: List<String>, /** Days since it was opened, as far as anyone can tell. */ val idle: Int)

/** Decides what to say about each app. Pure, and careful: it only says "remove" when the phone's own history backs it up. */
object Judge {
    private val rules: List<Pair<Kind, Regex>> = listOf(
        Kind.AUTH to "authenticat|authy|\\b2fa\\b|\\botp\\b|bitwarden|1password|lastpass|dashlane|keepass|password|smart-?id|duo mobile|okta",
        Kind.BANK to "\\bbank|monzo|revolut|starling|barclays|hsbc|natwest|lloyds|halifax|santander|nationwide|\\bchase\\b|paypal|klarna|clearpay|\\bwise\\b|transferwise|swedbank|luminor|\\bseb\\b|amex|american express|wallet|coinbase|binance|trading 212|vanguard|pension|experian|clearscore|\\btide\\b|moneybox|\\bplum\\b",
        Kind.ID to "gov\\.uk|govuk|\\bhmrc\\b|\\bdvla\\b|passport|\\byoti\\b|\\bid check\\b|settlement|citizen",
        Kind.HEALTH to "\\bnhs\\b|health|doctor|patient|pharmac|medic|prescription|\\bgp\\b",
        Kind.WORK to "\\bnory\\b|slack|\\bteams\\b|cropster|workday|deputy|rotacloud|\\bzoom\\b|\\bokta\\b|\\bpleo\\b|sumup|\\bsquare\\b|7shifts|planday|payslip",
        Kind.VPN to "\\bvpn\\b|nordvpn|wireguard|tailscale|surfshark|expressvpn|protonvpn",
        Kind.HOME to "\\btapo\\b|\\bkasa\\b|\\bhue\\b|smartthings|google home|\\balexa\\b|air\\+|philips|\\btuya\\b|smart life|\\bring\\b|\\bnest\\b|\\bhive\\b|\\btado\\b|\\bsonos\\b|roborock|\\bikea home|home controls|doorbell|dyson",
        Kind.DEVICE to "wearable|\\bwatch\\b|\\bbuds\\b|\\bfitbit\\b|garmin|\\bplugin\\b|\\bgopro\\b|\\bprinter\\b|\\bhp smart\\b|epson|canon print|sony \\| sound",
        Kind.TRAVEL to "trainline|\\btfl\\b|national rail|railcard|ryanair|easyjet|wizz ?air|british airways|booking\\.com|airbnb|\\bflix ?bus|eurostar|ticketmaster|\\bdice\\b|eventbrite|skyscanner|citymapper|ringgo|paybyphone",
        Kind.UTILITY to "octopus|british gas|\\bedf\\b|\\beon\\b|\\bovo\\b|thames water|vodafone|\\bee\\b|\\bo2\\b|\\bthree\\b|\\bgiffgaff\\b|lebara|\\bvoxi\\b|\\bsky mobile\\b|virgin media|council|insurance|\\baviva\\b|\\badmiral\\b",
        Kind.CHAT to "whatsapp|telegram|messenger|\\bsignal\\b|\\bviber\\b|discord|\\bskype\\b|wechat",
        Kind.BROWSER to "\\bbrowser\\b|\\bchrome\\b|firefox|\\bopera\\b|\\bbrave\\b|duckduckgo|vivaldi|\\bedge\\b",
        Kind.MUSIC to "spotify|yt music|youtube music|apple music|deezer|\\btidal\\b|soundcloud|amazon music|audiomack",
        Kind.MAPS to "\\bmaps\\b|\\bwaze\\b|what3words",
        Kind.NOTES to "\\bnotes?\\b|\\bkeep\\b|evernote|\\bnotion\\b|onenote|obsidian",
        Kind.EMAIL to "\\bgmail\\b|\\boutlook\\b|\\bemail\\b|\\bmail\\b|proton mail",
        Kind.CLOUD to "dropbox|onedrive|google drive|\\bdrive\\b|\\bmega\\b|icloud|\\bbox\\b",
        Kind.WEATHER to "weather|accuweather|windy",
        Kind.AI to "chatgpt|\\bclaude\\b|gemini|copilot|perplexity|\\bgrok\\b|deepseek|character\\.ai|\\bpoe\\b",
        Kind.FOOD to "deliveroo|uber ?eats|just ?eat|too good to go",
        Kind.TAXI to "\\buber\\b|\\bbolt\\b|free ?now|\\baddison lee\\b|\\bgett\\b|\\bola\\b",
        Kind.TV to "netflix|disney|prime video|\\bnow tv\\b|\\bstremio\\b|iplayer|\\bitvx\\b|channel 4|paramount|\\bplex\\b|apple tv|crunchyroll|discovery\\+",
        Kind.EDITOR to "lightroom|snapseed|\\bvsco\\b|picsart|capcut|\\bcanva\\b|inshot|photoshop|facetune|photoroom|remini",
        Kind.SCANNER to "scanner|\\bscan\\b|camscanner|adobe scan",
    ).map { it.first to Regex(it.second, RegexOption.IGNORE_CASE) }

    /** From the name first, then the package's own words ("uk.co.monzo" → "uk co monzo"). */
    fun kind(app: App): Kind {
        val words = app.pkg.replace('.', ' ').replace('_', ' ')
        return rules.firstOrNull { it.second.containsMatchIn(app.label) }?.first
            ?: (if (app.game) Kind.GAME else null)
            ?: rules.firstOrNull { it.second.containsMatchIn(words) }?.first ?: Kind.OTHER
    }

    /** [known]: how far back the phone's record of what was opened goes. [kept]: the owner said keep. */
    fun all(apps: List<App>, now: Long, known: Long, kept: Set<String> = emptySet()): List<Judged> {
        val kinds = apps.associateWith { kind(it) }
        return apps.map { a ->
            val k = kinds.getValue(a)
            // The one of its kind that's used far more than this.
            val rival = if (!k.oneIsEnough) null else kinds.filter { (b, kb) -> kb == k && b.pkg != a.pkg && b.enabled && b.recent > 20 * 60_000L && b.recent >= 5 * a.recent }.keys.maxByOrNull { it.recent }
            judge(a, k, now, known, rival, a.pkg in kept)
        }
    }

    fun judge(a: App, kind: Kind, now: Long, known: Long, rival: App?, kept: Boolean): Judged {
        val opened = a.lastUsed > 0
        val since = if (opened) a.lastUsed else maxOf(a.installed, known)
        val idle = ((now - since) / DAY).toInt().coerceAtLeast(0)
        val age = ((now - a.installed) / DAY).toInt()
        val running = a.background > now - 30 * DAY
        val used = when {
            opened && idle == 0 -> "Opened today"
            opened && idle == 1 -> "Opened yesterday"
            opened && idle < 30 -> "Last opened $idle days ago"
            opened -> "Not opened in ${span(idle)}"
            a.installed > known -> "Never opened since you got it on ${date(a.installed, now)}"
            else -> "Not opened in at least ${span(idle)}"
        }
        val more = ArrayList<String>()
        val warnings = ArrayList<String>()
        if (a.recent >= 60_000) more += "Open for about ${time(a.recent)} in the last 4 weeks"
        if (rival != null) more += "You use ${rival.label} instead (${time(rival.recent)} in 4 weeks)"
        if (a.cache > 200 * MB) more += "${size(a.cache)} of it is temporary files"
        if (a.net > 500 * MB) more += "Used ${size(a.net)} of data in the last 30 days"
        if (running && idle > 7) more += "Still runs in the background"
        if (a.updated > 0 && now - a.updated > 540 * DAY) more += "Not updated in ${span(((now - a.updated) / DAY).toInt())}"
        kind.careful?.let { warnings += it }
        if (a.widgets && idle >= 21) warnings += "It has widgets. If one is on your home screen, keep it."
        if (a.source == null) warnings += "It didn't come from an app store, so you'd need its file to get it back."
        if (!a.launchable) warnings += "It has no icon, so another app may be using it."

        fun out(v: Verdict, why: String) = Judged(a, kind, v, why, (if (why == used) more else listOf(used) + more).filter { it != why }, if (v == Verdict.KEEP) emptyList() else warnings, idle)
        if (kept) return out(Verdict.KEEP, "You said to keep it")
        if (a.pkg.startsWith("com.eldablos.")) return out(Verdict.KEEP, "One of your own Crimson apps")
        if (a.role != null) return out(Verdict.KEEP, a.role)
        if (!a.launchable && (a.system || Regex("^com\\.(samsung|sec|google|android)\\b").containsMatchIn(a.pkg) || "plugin" in a.pkg)) return out(Verdict.KEEP, "Part of your phone or another app")
        if (idle < 30) {
            val little = a.recent < 5 * 60_000L && age >= 30
            if (little && a.size >= GB && !kind.guarded && !a.system) return out(Verdict.CALL, "Big for how little you use it")
            if (!opened && a.installed > known && age in 7..29) return out(Verdict.CALL, used)
            if (!opened && a.installed <= known) return Judged(a, kind, Verdict.CALL, if (idle < 2) "Your phone has no record of when you used it" else "Not opened in $idle days, which is as far back as your phone remembers", more, warnings, idle)
            return out(Verdict.KEEP, used)
        }
        // From here on it hasn't been opened for a month or more.
        val v = when {
            // Built in: it can be switched off, not removed.
            a.system -> if (idle >= 90) Verdict.CALL else Verdict.KEEP
            kind.guarded || !a.launchable || running -> Verdict.CALL
            idle >= 90 || !opened && a.installed > known -> Verdict.REMOVE
            idle >= 45 && rival != null -> Verdict.REMOVE
            else -> Verdict.CALL
        }
        return out(v, used)
    }

    /** What an app that isn't being used can still get at, worst first; null if it's in use or there's nothing. */
    fun snooping(j: Judged): List<Access>? = j.app.access.sortedBy { listOf(Access.ALWAYS, Access.MIC, Access.CAMERA, Access.SMS, Access.LOCATION).indexOf(it).let { i -> if (i < 0) 99 else i } }
        .filter { !(it == Access.LOCATION && Access.ALWAYS in j.app.access) }.takeIf { it.isNotEmpty() && j.idle >= 30 && !j.app.system && j.app.enabled }

    const val MB = 1_000_000L
    const val GB = 1_000_000_000L

    fun span(days: Int): String = when {
        days < 60 -> if (days == 1) "1 day" else "$days days"
        days < 365 -> "${days / 30} months"
        days < 548 -> "a year"
        else -> "${(days + 182) / 365} years"
    }

    fun time(ms: Long): String { val m = ms / 60_000; return when { m < 1 -> "under a minute"; m < 60 -> "$m min"; m < 600 && m % 60 >= 5 -> "${m / 60} h ${m % 60} min"; else -> "${m / 60} h" } }

    /** The way Samsung's settings count it: thousands, not 1,024s. */
    fun size(b: Long): String = when {
        b >= 10 * GB -> "${Math.round(b / 1e9)} GB"
        b >= GB -> String.format(Locale.UK, "%.1f GB", b / 1e9)
        b >= MB -> "${Math.round(b / 1e6)} MB"
        b >= 1000 -> "${b / 1000} KB"
        else -> "$b bytes"
    }

    fun date(at: Long, now: Long): String {
        val z = ZoneId.systemDefault(); val d = Instant.ofEpochMilli(at).atZone(z)
        return d.format(DateTimeFormatter.ofPattern(if (d.year == Instant.ofEpochMilli(now).atZone(z).year) "d MMM" else "d MMM yyyy", Locale.UK))
    }
}
