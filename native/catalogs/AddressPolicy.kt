package com.browshelf.app.catalogs

import java.net.InetAddress

// Check the actual addresses supplied to OkHttp, without a second resolution.
internal fun publicAddress(address: InetAddress): Boolean {
    val bytes = address.address.map { it.toInt() and 255 }
    val (a, b, c) = bytes
    if (bytes.size == 16) {
        // Global unicast only. Exclude transition, special and documentation ranges.
        return a in 0x20..0x3f && !(a == 0x20 && (b == 2 ||
            (b == 1 && (c < 2 || (c == 13 && bytes[3] == 184))))) &&
            !(a == 0x3f && b == 0xff && c < 16)
    }
    return when (a) {
        0, 10, 127 -> false
        100 -> b !in 64..127
        169 -> b != 254
        172 -> b !in 16..31
        192 -> b != 0 && b != 168 && !(b == 88 && c == 99)
        198 -> b !in 18..19 && !(b == 51 && c == 100)
        203 -> b != 0 || c != 113
        else -> a < 224
    }
}
