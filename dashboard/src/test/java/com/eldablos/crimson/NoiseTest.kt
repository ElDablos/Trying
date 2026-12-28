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

    private fun status(vararg p: Int) = Noise.battery(0x61, p.map { it.toByte() }.toByteArray())

    @Test fun batteries() {
        assertEquals(Noise.Battery(82, 79, null), status(9, 0, 82, 79, 1, 1, 0x11, 101, 0, 0))
        // One in the ear, the other in the case: just the one, and the case. Or the other not there at all.
        assertEquals(Noise.Battery(82, null, 60), status(9, 0, 82, 100, 1, 1, 0x13, 60)); assertEquals(Noise.Battery(null, 79, null), status(9, 0, 0, 79, 0, 0, 0x01, 0))
        // Case open with both in it.
        assertEquals(Noise.Battery(100, 98, 60), status(9, 0, 100, 98, 1, 1, 0x33, 60))
        assertEquals(Noise.Battery(82, 79, 60), Noise.battery(0x60, byteArrayOf(0, 82, 79, 1, 1, 0x11, 60)))
        assertEquals(null, Noise.battery(0x77, ByteArray(20))); assertEquals(null, status(9, 0, 82))
    }

    @Test fun readsTheStream() {
        val a = Noise.message(Noise.Mode.ANC, "Galaxy Buds3"); val b = Noise.message(Noise.Mode.OFF, "Galaxy Buds3")
        // Rubbish first, a whole message, and half of the next, which is left for later.
        val (got, used) = Noise.messages(byteArrayOf(1, 2) + a + b.copyOf(5))
        assertEquals("120:01", got.joinToString { "${it.first}:${hex(it.second)}" }); assertEquals(2 + a.size, used)
        assertEquals(2, Noise.messages(a + b).first.size); assertEquals(0, Noise.messages(ByteArray(0)).second)
    }

    @Test fun goesRound() {
        val all = Noise.modes("Galaxy Buds4 Pro")
        assertEquals("ANC AMBIENT OFF ANC", generateSequence(Noise.next(null, all)) { Noise.next(it, all) }.take(4).joinToString(" "))
        assertEquals("ANC OFF ANC", generateSequence(Noise.next(Noise.Mode.AMBIENT, Noise.modes("Galaxy Buds Live"))) { Noise.next(it, Noise.modes("Galaxy Buds Live")) }.take(3).joinToString(" "))
    }
}
