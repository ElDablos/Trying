package com.eldablos.crimsonclean

/** What a photo looks like, boiled down. [sharp]: how crisp its crispest part is, or -1 if there's nothing in it to go by. */
class Print(val item: Item, val hash: Long, val sharp: Float, val mean: Int, val spread: Int, val r: Int, val g: Int, val b: Int) {
    val black get() = mean < 14 && spread < 12
    val blurry get() = sharp in 0f..Looks.BLUR
}

/** Compares photos by their looks. Pure: works on pixels, small ones. */
object Looks {
    /** Below this, nothing in the photo is crisp (measured: sharp photos score .039 and up, dim ones .013 and up, blurred ones .010 and down). Set low on purpose: better to miss a blurry photo than to call a good one blurry. */
    const val BLUR = .008f
    /** The long side photos are shrunk to first. */
    const val SIDE = 256

    fun print(item: Item, px: IntArray, w: Int, h: Int): Print {
        val grey = IntArray(w * h)
        var r = 0L; var g = 0L; var b = 0L; var sum = 0L; var sq = 0L
        for (i in grey.indices) {
            val c = px[i]; val cr = c shr 16 and 255; val cg = c shr 8 and 255; val cb = c and 255
            val y = (cr * 299 + cg * 587 + cb * 114) / 1000
            grey[i] = y; r += cr; g += cg; b += cb; sum += y; sq += y * y
        }
        val n = grey.size.toLong().coerceAtLeast(1)
        val mean = (sum / n).toInt()
        return Print(item, hash(grey, w, h), sharp(grey, w, h), mean, Math.sqrt((sq.toDouble() / n - (sum.toDouble() / n).let { it * it }).coerceAtLeast(0.0)).toInt(), (r / n).toInt(), (g / n).toInt(), (b / n).toInt())
    }

    /** 64 yes/no answers to "is it brighter to the right?", over a 9x8 version of the photo. */
    fun hash(grey: IntArray, w: Int, h: Int): Long {
        val cell = Array(8) { y -> IntArray(9) { x ->
            val x0 = x * w / 9; val x1 = maxOf(x0 + 1, (x + 1) * w / 9); val y0 = y * h / 8; val y1 = maxOf(y0 + 1, (y + 1) * h / 8)
            var s = 0L; for (yy in y0 until y1) for (xx in x0 until x1) s += grey[yy * w + xx]
            (s * 16 / ((x1 - x0) * (y1 - y0))).toInt()
        } }
        var out = 0L
        for (y in 0 until 8) for (x in 0 until 8) out = out shl 1 or (if (cell[y][x + 1] > cell[y][x]) 1L else 0L)
        return out
    }

    /** Fine detail against overall contrast, in the crispest sixteenth of the photo. Flat parts (sky, wall) say nothing, so they're skipped. */
    fun sharp(grey: IntArray, w: Int, h: Int): Float {
        var best = -1f
        val tw = w / 4; val th = h / 4
        if (tw < 8 || th < 8) return best
        for (ty in 0 until 4) for (tx in 0 until 4) {
            var n = 0; var s = 0.0; var s2 = 0.0; var l = 0.0; var l2 = 0.0
            for (y in maxOf(1, ty * th) until minOf(h - 1, (ty + 1) * th)) for (x in maxOf(1, tx * tw) until minOf(w - 1, (tx + 1) * tw)) {
                val i = y * w + x; val c = grey[i]
                val lap = (4 * c - grey[i - 1] - grey[i + 1] - grey[i - w] - grey[i + w]).toDouble()
                n++; s += c; s2 += c * c; l += lap; l2 += lap * lap
            }
            if (n == 0) continue
            val variance = s2 / n - (s / n) * (s / n)
            if (variance < 80) continue
            best = maxOf(best, ((l2 / n - (l / n) * (l / n)) / (variance * 20)).toFloat())
        }
        return best
    }

    fun alike(a: Print, b: Print): Boolean = java.lang.Long.bitCount(a.hash xor b.hash) <= 9 &&
        maxOf(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b)) <= 20 && (a.item.w > a.item.h) == (b.item.w > b.item.h)

    /** Photos within two minutes of each other that look the same. Each must match the group's first too, so a slow pan doesn't end up as one group. */
    fun group(all: List<Print>): List<List<Print>> {
        val done = HashSet<Print>()
        val out = ArrayList<List<Print>>()
        for (same in all.filter { !it.item.video && it.hash != 0L && !it.black }.groupBy { it.item.path.substringBeforeLast('/') }.values) {
            val line = same.sortedBy { it.item.taken }
            for (i in line.indices) {
                if (line[i] in done) continue
                val g = arrayListOf(line[i])
                var j = i + 1
                while (j < line.size && line[j].item.taken - g.last().item.taken <= 120_000) { if (line[j] !in done && alike(line[i], line[j])) g += line[j]; j++ }
                if (g.size > 1) { out += g; done += g }
            }
        }
        return out
    }

    /** A favourite, else the crispest; the biggest breaks a near tie. */
    fun best(g: List<Print>): Print { val top = g.maxOf { it.sharp }; return g.sortedWith(compareBy({ !it.item.fav }, { it.sharp < top * .92f }, { -it.item.w.toLong() * it.item.h }, { -it.sharp }, { it.item.taken })).first() }
}
