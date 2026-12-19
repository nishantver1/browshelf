package com.browshelf.app.blocking

import java.net.URI
import java.util.Locale

private class Domains(entries: Collection<String>) {
    private val exact = entries.filterNot { it.startsWith("*.") }.toSet()
    private val suffix = entries.filter { it.startsWith("*.") }.map { it.drop(2) }.toSet()

    operator fun contains(host: String): Boolean {
        if (host in exact) return true
        if (suffix.isEmpty()) return false
        var dot = host.indexOf('.')
        while (dot >= 0) {
            if (host.substring(dot + 1) in suffix) return true
            dot = host.indexOf('.', dot + 1)
        }
        return false
    }
}

private val blocked = Domains(listOf(
    "pagead2.googlesyndication.com",
    "googleads.g.doubleclick.net",
    "*.googleads.g.doubleclick.net"
))

internal fun hostOf(uri: URI): String? {
    if (!uri.scheme.equals("https", true) && !uri.scheme.equals("http", true)) return null
    if (uri.rawUserInfo != null || uri.port > 65535 || uri.rawAuthority?.endsWith(':') == true) return null
    return uri.host?.removeSuffix(".")?.takeIf { it.length <= 253 }?.lowercase(Locale.ROOT)
}

internal const val NETWORK_PREFIX = "browshelf-network-v1:"

internal class NetworkPolicy(private val debug: Boolean, private val book: BlockCounters? = null) {
    private data class Snapshot(val allowed: Domains? = null, val document: String? = null,
        val custom: Domains = Domains(emptyList()), val mask: Int = 0,
        val session: String = "", val game: String = "")

    // Only UI callbacks write. WebView workers read one complete snapshot.
    @Volatile private var current = Snapshot()

    fun configure(identifier: String?) {
        val fields = identifier?.takeIf { it.startsWith(NETWORK_PREFIX) }
            ?.drop(NETWORK_PREFIX.length)?.split(';')
        val session = fields?.getOrNull(3).orEmpty()
        book?.attach(session)
        current = current.copy(
            allowed = fields?.let { Domains(it.first().split(',')) },
            custom = Domains(fields?.getOrNull(1).orEmpty().split(',')),
            mask = fields?.getOrNull(2)?.toIntOrNull() ?: 0,
            session = session,
            game = fields?.getOrNull(4).orEmpty()
        )
    }

    fun navigate(url: String?) {
        val host = try {
            url?.let { hostOf(URI(it)) }
        } catch (_: Exception) { null }
        current = current.copy(document = host)
    }

    fun blocks(url: String, mainFrame: Boolean, referer: String? = null): Boolean {
        if (mainFrame || url.length > 8192) return false
        val snapshot = current
        val allowed = snapshot.allowed ?: return false
        val document = snapshot.document ?: return false
        val source = try {
            val uri = URI(url)
            val host = hostOf(uri) ?: return false
            if (host in allowed || document in allowed) return false
            val fixture = debug && document == "127.0.0.1" && host == "localhost" &&
                uri.scheme == "http" && uri.port == 8099 && uri.path == "/mock-ad.svg"
            when {
                fixture -> BlockSource.BUNDLED
                host in snapshot.custom -> BlockSource.CUSTOM
                else -> ActiveFilters.snapshot.source(snapshot.mask, uri, host, document,
                    referer?.takeIf { it.length <= 8192 }, host in blocked)
            }
        } catch (_: Exception) { null } ?: return false
        // A navigation, policy change or view disposal overtook this callback.
        if (snapshot !== current) return false
        book?.record(snapshot.session, snapshot.game, source)
        return true
    }
}

// The upstream client may allow a navigation when JS misses its deadline.
// Gate schemes and authority before asking JS for the normal policy decision.
internal fun allowedNavigation(url: String): Boolean {
    if (url.any { it <= ' ' || it == '\\' || it == '\u007f' }) return false
    val scheme = url.substringBefore("://", "").lowercase(Locale.ROOT)
    if (scheme != "https" && scheme != "http") return false
    val authority = url.substringAfter("://").takeWhile { it != '/' && it != '?' && it != '#' }
    return authority.isNotEmpty() && !authority.startsWith(':') &&
        '@' !in authority && '%' !in authority
}
