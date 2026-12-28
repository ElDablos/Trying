package com.eldablos.crimson

import java.text.Normalizer

/** Finds games by what's been typed so far. Pure, so it can be tested. */
object ArcadeSearch {
    /** A game that matches; [mark] is the part of its name to pick out, if it's there as typed. */
    class Found(val game: Arcade.Game, val mark: IntRange?)

    /**
     * The games matching [query], best first; [order] is the games with the most played first, which settles
     * ties. The start of any word counts ("kart"), then initials ("cr" for Clash Royale), then letters inside
     * the name; only when nothing matches that way are small typos forgiven.
     */
    fun find(query: String, order: List<Arcade.Game>): List<Found> {
        val words = words(query)
        if (words.isEmpty()) return emptyList()
        val joined = words.joinToString("")
        val exact = order.mapNotNull { g ->
            val name = words(g.label)
            val rank = when {
                words.all { w -> name.any { it.startsWith(w) } } -> 0
                joined.length >= 2 && name.joinToString("") { it.take(1) }.startsWith(joined) -> 1
                joined.length >= 3 && joined in name.joinToString("") -> 2
                else -> return@mapNotNull null
            }
            rank to Found(g, mark(g.label, query.trim(), words, inside = rank == 2))
        }
        if (exact.isNotEmpty()) return exact.sortedBy { it.first }.map { it.second }
        return order.mapNotNull { g ->
            val name = words(g.label)
            // Word by word, or run together ("clashroyle").
            val byWord = words.map { w -> name.minOfOrNull { slip(w, it) } ?: 9 }
            val ok = words.indices.all { byWord[it] <= allowed(words[it]) }
            val whole = slip(joined, name.joinToString(""))
            val slips = if (ok) minOf(byWord.sum(), whole) else whole
            if (ok || whole <= allowed(joined)) slips to Found(g, null) else null
        }.sortedBy { it.first }.map { it.second }
    }

    /** "Pokémon: Alto's GO!" → pokemon, altos, go. */
    fun words(text: String): List<String> =
        Normalizer.normalize(text, Normalizer.Form.NFD).replace(Regex("\\p{Mn}+|['’]"), "").lowercase()
            .split(Regex("[^\\p{L}\\p{N}]+")).filter { it.isNotEmpty() }

    private fun allowed(word: String) = when { word.length < 4 -> 0; word.length < 7 -> 1; else -> 2 }

    /** How many slips (a letter wrong, missing, extra, or two swapped) turn [typed] into the start of [word]. */
    private fun slip(typed: String, word: String): Int {
        val d = Array(typed.length + 1) { IntArray(word.length + 1) }
        for (i in 0..typed.length) d[i][0] = i
        for (j in 0..word.length) d[0][j] = j
        for (i in 1..typed.length) for (j in 1..word.length) {
            val same = if (typed[i - 1] == word[j - 1]) 0 else 1
            d[i][j] = minOf(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + same)
            if (i > 1 && j > 1 && typed[i - 1] == word[j - 2] && typed[i - 2] == word[j - 1]) d[i][j] = minOf(d[i][j], d[i - 2][j - 2] + 1)
        }
        // Still typing, so the rest of the word doesn't count against it.
        return d[typed.length].min()
    }

    private fun mark(label: String, query: String, words: List<String>, inside: Boolean): IntRange? {
        for (part in listOf(query) + words) {
            var at = label.indexOf(part, ignoreCase = true)
            while (at >= 0) {
                if (inside || at == 0 || !label[at - 1].isLetterOrDigit()) return at until at + part.length
                at = label.indexOf(part, at + 1, ignoreCase = true)
            }
        }
        return null
    }
}
