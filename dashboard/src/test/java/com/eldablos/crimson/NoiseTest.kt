package com.eldablos.crimson

import org.junit.Assert.assertEquals
import org.junit.Test

class NoiseTest {
    private fun hex(b: ByteArray) = b.joinToString(" ") { "%02x".format(it) }

    /** CRC16 XModem worked out separately, a table-free division over the two bytes. */
    private fun crc(vararg bytes: Int): Int { var r = bytes.fold(0L) { a, b -> (a shl 8) or b.toLong() } shl 16; for (i in bytes.size * 8 + 15 downTo 16) if (r shr i and 1L == 1L) r = r xor (0x11021L shl (i - 16)); return r.toInt() }

    @Test fun messages() {
        for ((mode, wire) in listOf(Noise.Mode.OFF to 0, Noise.Mode.ANC to 1, Noise.Mode.AMBIENT to 2)) {
            val c = crc(0x78, wire)
            assertEquals("fd 04 00 78 %02x %02x %02x dd".format(wire, c and 0xFF, c shr 8), hex(Noise.message(mode, "Galaxy Buds3 Pro (A1B2)")))
        }
        assertEquals("fd 04 00 98 01", hex(Noise.message(Noise.Mode.ANC, "Galaxy Buds Live")).take(14)); assertEquals("fd 04 00 80 01", hex(Noise.message(Noise.Mode.AMBIENT, "Galaxy Buds+")).take(14))
    }

    @Test fun goesRound() {
        val all = Noise.modes("Galaxy Buds4 Pro")
        assertEquals("ANC AMBIENT OFF ANC", generateSequence(Noise.next(null, all)) { Noise.next(it, all) }.take(4).joinToString(" "))
        assertEquals("ANC OFF ANC", generateSequence(Noise.next(Noise.Mode.AMBIENT, Noise.modes("Galaxy Buds Live"))) { Noise.next(it, Noise.modes("Galaxy Buds Live")) }.take(3).joinToString(" "))
    }
}
