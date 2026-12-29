package com.eldablos.crimsonclean

import java.io.File

/** One file (or, with [dir], an empty folder). [media] is its number in the phone's gallery, 0 if it isn't there. */
data class Item(
    val path: String, val size: Long, val time: Long, val media: Long = 0, val video: Boolean = false, val image: Boolean = false,
    val fav: Boolean = false, val taken: Long = time, val w: Int = 0, val h: Int = 0, val length: Long = 0, val dir: Boolean = false,
) {
    val name get() = path.substringAfterLast('/')
    val folder get() = path.substringBeforeLast('/').substringAfterLast('/')
    val ext get() = name.substringAfterLast('.', "").lowercase()
}

/** A file being offered. [sure]: ticked to begin with, because nothing is lost. [best]: the one to keep of its group. */
class Pick(val item: Item, val note: String, val sure: Boolean = false, val best: Boolean = false)

/** [keepOne]: they're versions of one thing, so one always stays. */
class Group(val title: String, val sub: String?, val picks: List<Pick>, val keepOne: Boolean = false) {
    val extras get() = picks.filter { !it.best }
}

enum class Cat(val label: String, val about: String, val media: Boolean = false) {
    COPIES("Exact copies", "The same file more than once, checked byte for byte. One of each always stays.", true),
    ALIKE("Near-identical photos", "Shots taken moments apart that look the same. The sharpest is marked Best.", true),
    BLURRY("Blurry or dark photos", "Photos where nothing looks sharp, or that are nearly black. Some may be blurry on purpose.", true),
    SHOTS("Old screenshots", "Screenshots more than 30 days old.", true),
    VIDEOS("Big videos", "Your largest videos first.", true),
    APKS("App installers", "Files used to install apps. Once it's installed, the file isn't needed."),
    DOWNLOADS("Old downloads", "Things in Downloads you haven't touched in 60 days."),
    WHATSAPP("WhatsApp media", "More than 30 days old. Anything you remove also stops opening in the chat."),
    BIG("Other big files", "Everything else over 100 MB."),
    LEFTOVERS("Leftovers", "Unfinished downloads, zips you've already opened and empty folders."),
}

/** What's known about an installer file: [app] it's for, and whether that version or newer is [installed] already. */
class Installer(val app: String, val version: String, val installed: Boolean, val current: String?)

/** Sorts files into what could go. Pure. Every file is offered once at most, in the place that says most about it. */
object Sorter {
    private val important = Regex("payslip|p60|p45|p11d|contract|invoice|receipt|passport|visa|licen[cs]e|certificate|ticket|boarding|booking|insurance|tenancy|lease|mortgage|statement|\\btax\\b|\\bcv\\b|resume|letter|prescription|medical|backup|recovery|\\bkeys?\\b", RegexOption.IGNORE_CASE)
    private val partial = setOf("crdownload", "part", "partial", "download", "opdownload", "tmp")
    /** The owner's own folders. A copy anywhere else may be there because an app put it there. */
    private val own = setOf("DCIM", "Pictures", "Download", "Documents", "Movies", "Music", "Recordings")

    /** Many apps' things side by side: being in the same one says nothing. */
    private val shared = setOf("Android", "WhatsApp")

    /** Something people regret deleting, going by its name. */
    fun important(name: String) = important.containsMatchIn(name.replace('_', ' ').replace('-', ' '))

    fun top(path: String, root: String) = path.removePrefix("$root/").substringBefore('/')
    fun screenshot(i: Item) = (i.image || i.video) && ("/screenshots/" in i.path.lowercase() || i.name.startsWith("Screenshot", true))
    fun whatsapp(i: Item) = "/com.whatsapp/" in i.path || "/WhatsApp/Media/" in i.path
    private fun camera(i: Item) = "/DCIM/" in i.path

    /** Which of some identical files to keep: a favourite, then the camera's own, then one an app has in its own folder before one in Downloads, then the earliest with the plainest name. */
    fun original(same: List<Item>, root: String): Item = same.sortedWith(
        compareBy<Item>({ !it.fav }, { !camera(it) }, { top(it.path, root) == "Download" }, { top(it.path, root) !in own }, { Regex("\\(\\d+\\)|copy|~\\d", RegexOption.IGNORE_CASE).containsMatchIn(it.name) }, { it.time }, { it.path.length }, { it.path }),
    ).first()

    /** [copies]: files already shown to be identical, in groups. [installer] reads an installer file. [folders]: every folder there is, for zips. */
    fun sort(files: List<Item>, copies: List<List<Item>>, empty: List<Item>, folders: Set<String>, now: Long, root: String, installer: (Item) -> Installer?): Map<Cat, List<Group>> {
        val taken = HashSet<String>()
        val out = LinkedHashMap<Cat, List<Group>>()
        fun days(i: Item) = ((now - maxOf(i.time, i.taken)) / DAY).toInt()
        fun old(i: Item) = days(i).let { if (it < 1) "Today" else "${Judge.span(it)} old" }

        out[Cat.COPIES] = copies.filter { it.size > 1 }.map { same ->
            val keep = original(same, root)
            taken += same.map { it.path }
            Group(keep.name, "${same.size} copies, ${Judge.size(keep.size)} each", listOf(Pick(keep, "Keep · in ${keep.folder}", best = true)) + (same - keep).map {
                // In the owner's folders, or a second one in the very folder the kept one is in: nothing misses it
                val at = top(it.path, root)
                val mine = !it.fav && (at in own || at == top(keep.path, root) && at !in shared && !whatsapp(it))
                Pick(it, if (whatsapp(it)) "In a WhatsApp chat" else "In ${it.folder}", sure = mine)
            }, keepOne = true)
        }.sortedByDescending { g -> g.extras.sumOf { it.item.size } }

        val rest = files.filter { it.path !in taken }
        fun claim(test: (Item) -> Boolean) = rest.filter { it.path !in taken && test(it) }.onEach { taken += it.path }.sortedByDescending { it.size }

        val apks = claim { it.ext in setOf("apk", "apkm", "xapk", "apks") }.map { i ->
            val a = installer(i)
            Pick(i, when {
                a == null -> old(i)
                a.installed -> if (a.current != null && a.current != a.version) "Old version of ${a.app}. You have ${a.current}" else "${a.app} ${a.version}, already installed"
                a.current != null -> "${a.app} ${a.version}, newer than the one you have"
                else -> "${a.app} ${a.version}, not installed"
            }, sure = a?.installed == true)
        }
        out[Cat.APKS] = groups("Already installed" to apks.filter { it.sure }, "Not installed" to apks.filter { !it.sure })

        val parts = claim { it.ext in partial && days(it) >= 7 && top(it.path, root) == "Download" }.map { Pick(it, "Never finished · ${old(it)}", sure = true) }
        val zips = claim { it.ext in setOf("zip", "rar", "7z") && it.path.substringBeforeLast('.') in folders }.map { Pick(it, "Already unpacked next to it") }
        out[Cat.LEFTOVERS] = groups("Unfinished downloads" to parts, "Zips you've opened" to zips, "Empty folders" to empty.map { Pick(it, it.path.removePrefix("$root/").substringBeforeLast('/', "").ifEmpty { "Main folder" }, sure = true) })

        val wa = claim { whatsapp(it) && days(it) >= 30 && "/Databases/" !in it.path && "/Backups/" !in it.path && it.size > 0 }
        fun part(i: Item) = when { "/Sent/" in i.path -> "Sent by you"; "Voice Notes" in i.path -> "Voice notes"; i.video || "Video" in i.path -> "Videos"; "Documents" in i.path -> "Documents"; i.image || "Images" in i.path -> "Photos"; else -> "Everything else" }
        out[Cat.WHATSAPP] = listOf("Videos", "Sent by you", "Photos", "Voice notes", "Documents", "Everything else").map { n -> n to wa.filter { part(it) == n }.map { Pick(it, old(it)) } }.let { groups(*it.toTypedArray()) }

        out[Cat.SHOTS] = byAge(claim { screenshot(it) && days(it) >= 30 && !it.fav }.map { Pick(it, old(it)) }, now)

        val down = claim { top(it.path, root) == "Download" && days(it) >= 60 }.map { i -> Pick(i, if (important(i.name)) "Might matter · ${old(i)}" else old(i)) }
        out[Cat.DOWNLOADS] = groups("Downloads" to down.filter { !important(it.item.name) }, "Look before you remove these" to down.filter { important(it.item.name) })
        out[Cat.VIDEOS] = groups("Videos" to claim { it.video && it.size >= 50 * Judge.MB }.map { Pick(it, (if (it.length > 0) length(it.length) + " · " else "") + old(it)) })
        out[Cat.BIG] = groups("Files" to claim { it.size >= 100 * Judge.MB && !whatsapp(it) }.map { Pick(it, "In ${it.folder} · ${old(it)}") })
        return out
    }

    /** Photos that look alike or didn't come out, leaving out any [taken] by the sorting above. */
    fun photos(prints: List<Print>, taken: Set<String>, now: Long): Map<Cat, List<Group>> {
        val left = prints.filter { it.item.path !in taken }
        val alike = Looks.group(left).map { g ->
            val best = Looks.best(g)
            Group(Judge.date(best.item.taken, now), "${g.size} alike", listOf(Pick(best.item, "Best", best = true)) + (g - best).map { Pick(it.item, if (it.item.fav) "Favourite" else "") }, keepOne = true)
        }.sortedByDescending { g -> g.extras.sumOf { it.item.size } }
        val used = alike.flatMap { g -> g.picks.map { it.item.path } }.toSet()
        val poor = left.filter { it.item.path !in used && !it.item.fav }
        val dark = poor.filter { it.black }
        return mapOf(Cat.ALIKE to alike, Cat.BLURRY to groups(
            "Nearly black" to dark.map { Pick(it.item, "") }, "Blurry" to poor.filter { !it.black && it.blurry }.sortedBy { it.sharp }.map { Pick(it.item, "") }))
    }

    private fun groups(vararg g: Pair<String, List<Pick>>) = g.filter { it.second.isNotEmpty() }.map { (t, p) -> Group(t, null, p) }

    private fun byAge(p: List<Pick>, now: Long) = p.sortedBy { it.item.taken }.groupBy { val d = (now - it.item.taken) / DAY; if (d >= 365) "Over a year old" else if (d >= 180) "6 to 12 months old" else "1 to 6 months old" }.map { (t, l) -> Group(t, null, l) }

    fun length(ms: Long): String { val s = ms / 1000; return if (s >= 3600) "%d:%02d:%02d".format(s / 3600, s / 60 % 60, s % 60) else "%d:%02d".format(s / 60, s % 60) }

    /** What's worth ticking in [cat] without looking at each: what's spare, finished with or very old, and never anything that might matter. */
    fun recommended(cat: Cat, groups: List<Group>): Set<String> = groups.flatMap { g -> g.extras }.filter { p ->
        !p.item.fav && when (cat) {
            Cat.COPIES, Cat.APKS -> p.sure
            Cat.ALIKE, Cat.LEFTOVERS, Cat.SHOTS -> true
            Cat.DOWNLOADS -> !important(p.item.name)
            Cat.BLURRY, Cat.VIDEOS, Cat.WHATSAPP, Cat.BIG -> false
        }
    }.map { it.item.path }.toSet()

    /**
     * [ticked] after tapping [path]. In a group where one has to stay, ticking the last one left swaps: the one to
     * keep, or else the first, is unticked instead.
     */
    fun tap(g: Group, ticked: Set<String>, path: String): Set<String> {
        if (path in ticked) return ticked - path
        if (allowed(g, ticked, path)) return ticked + path
        val stay = (g.picks.firstOrNull { it.best && it.item.path != path } ?: g.picks.firstOrNull { it.item.path != path }) ?: return ticked
        return ticked + path - stay.item.path
    }

    /** What to tick: never all of a [Group.keepOne] group. */
    fun allowed(g: Group, ticked: Set<String>, tapped: String): Boolean = !g.keepOne || tapped in ticked || g.picks.count { it.item.path !in ticked } > 1

    /** Everything under [root], and its empty folders (the topmost ones, not the phone's own). Leaves out hidden folders and apps' private ones. */
    fun walk(root: File, skip: Set<String>, found: (Int) -> Unit = {}): Triple<List<Item>, List<Item>, Set<String>> {
        val files = ArrayList<Item>(); val empty = ArrayList<Item>(); val folders = HashSet<String>()
        /** True if there's nothing in it at all, however deep. */
        fun go(dir: File, depth: Int): Boolean {
            val all = dir.listFiles() ?: return false
            var bare = true
            val hollow = ArrayList<Item>()
            for (f in all) {
                val rel = f.path.removePrefix(root.path + "/")
                if (f.isDirectory) {
                    if (f.name.startsWith(".") || rel in skip || depth > 24) { bare = false; continue }
                    folders += f.path
                    if (go(f, depth + 1)) hollow += Item(f.path, 0, f.lastModified(), dir = true) else bare = false
                } else {
                    bare = false
                    if (!f.name.startsWith(".")) { files += Item(f.path, f.length(), f.lastModified()); if (files.size % 500 == 0) found(files.size) }
                }
            }
            // Only the outermost empty one is worth saying; the main folders stay, and so does anything of an app's.
            if (!bare || depth <= 1) empty += hollow.filter { it.path.removePrefix(root.path + "/").let { r -> '/' in r && !r.startsWith("Android/") } }
            return bare
        }
        go(root, 0)
        return Triple(files, empty, folders)
    }
}
