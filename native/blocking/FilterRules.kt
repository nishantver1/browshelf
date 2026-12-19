package com.browshelf.app.blocking

import java.net.URI

internal enum class Source(val title: String, val bit: Int) {
    ADS("EasyList", 1), PRIVACY("EasyPrivacy", 2);

    val url get() = "https://easylist.to/easylist/${title.lowercase()}.txt"
}

internal data class Counts(val supported: Int, val skipped: Int, val invalid: Int)

private val label = Regex("[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?")
private fun validDomain(host: String): Boolean =
    host.length in 3..253 && '.' in host && host.substringAfterLast('.').any { it in 'a'..'z' } &&
        host.split('.').all { label.matches(it) }

private fun String.within(domain: String) = this == domain || endsWith(".$domain")

// A single wildcard between two literals. Both halves are bounded at compile time.
private data class Rule(val exception: Boolean, val site: String?, val start: String, val tail: String?) {
    fun matches(path: String, document: String, referrer: String?): Boolean {
        if (site != null) {
            if (!document.within(site)) return false
            if (!exception && referrer != document) return false
        }
        return path.startsWith(start) && (tail == null || path.indexOf(tail, start.length) >= 0)
    }
}

private val marker = Regex("[.#][a-zA-Z][a-zA-Z0-9_-]{1,62}")
private val adName = Regex("(^|[-_])(advertisement|adverts?|ads?|adslot|adbanner|adsbygoogle)([-_0-9]|$)", RegexOption.IGNORE_CASE)
private val pathSyntax = Regex("/[a-zA-Z0-9._%?=&+*/~-]{1,127}")

internal enum class Verdict { NONE, BLOCK, ALLOW }

internal class FilterRules private constructor() {
    // Most feed entries need no path, option or Rule allocation.
    private val denyHosts = HashSet<String>()
    private val allowHosts = HashSet<String>()
    private val network = HashMap<String, MutableList<Rule>>()
    private val styles = HashMap<String, MutableSet<String>>()
    private val exclusions = HashMap<String, MutableSet<String>>()
    private var complexRules = 0
    private var cosmeticRules = 0
    private var supported = 0
    private var skipped = 0
    private var invalid = 0
    val counts get() = Counts(supported, skipped, invalid)

    fun verdict(host: String, uri: URI, document: String, referer: String?): Verdict {
        var path: String? = null
        var referrer: String? = null
        var result = Verdict.NONE
        var suffix = host
        var remaining = 128
        var wildcards = 8
        while ('.' in suffix) {
            if (suffix in allowHosts) return Verdict.ALLOW
            if (suffix in denyHosts) result = Verdict.BLOCK
            network[suffix]?.forEach {
                if (--remaining < 0 || (it.tail != null && --wildcards < 0)) return Verdict.ALLOW
                // Domain-only hits and misses need neither the path nor a second URI.
                if (path == null) path = if (uri.port != -1) "" else
                    (uri.rawPath.orEmpty() + (uri.rawQuery?.let { "?$it" } ?: "")).lowercase()
                if (it.site != null && referrer == null && referer != null) {
                    referrer = hostOf(URI(referer)) ?: ""
                }
                if (it.matches(requireNotNull(path), document, referrer)) {
                    if (it.exception) return Verdict.ALLOW
                    result = Verdict.BLOCK
                }
            }
            suffix = suffix.substringAfter('.')
        }
        return result
    }

    fun collect(host: String, include: MutableSet<String>, exclude: MutableSet<String>) {
        var suffix = host
        while (true) {
            styles[suffix]?.let(include::addAll)
            exclusions[suffix]?.let(exclude::addAll)
            if (suffix.isEmpty()) return
            suffix = suffix.substringAfter('.', "")
        }
    }

    private fun cosmetic(line: String, delimiter: String) {
        val domain = line.substringBefore(delimiter).lowercase()
        val selector = line.substringAfter(delimiter)
        if (selector.isEmpty()) { invalid++; return }
        if ((domain.isNotEmpty() && !validDomain(domain)) || !marker.matches(selector) ||
            !adName.containsMatchIn(selector.drop(1))) {
            skipped++
            return
        }
        require(++cosmeticRules <= 12000)
        val index = if (delimiter == "##") styles else exclusions
        index.getOrPut(domain) { linkedSetOf() }.add(selector)
        supported++
    }

    private fun parseLine(line: String) {
        if (line.length > 512) { skipped++; return }
        if ("#@#" in line) return cosmetic(line, "#@#")
        if ("##" in line) return cosmetic(line, "##")
        val exception = line.startsWith("@@")
        val raw = line.removePrefix("@@")
        if (!raw.startsWith("||") || '#' in raw) { skipped++; return }
        val pattern = raw.substringBefore('$')
        val options = raw.substringAfter('$', "")
        val site = options.removePrefix("domain=").lowercase()
        if ('$' in raw && (!options.startsWith("domain=") || !validDomain(site))) {
            skipped++; return
        }
        val body = pattern.drop(2)
        val domainOnly = body.endsWith('^') && '/' !in body
        if (!domainOnly && '/' !in body) { skipped++; return }
        val host = (if (domainOnly) body.dropLast(1) else body.substringBefore('/')).lowercase()
        if (host.any { it in "*^|:" }) { skipped++; return }
        if (!validDomain(host)) { invalid++; return }
        val path = if (domainOnly) "" else body.substring(host.length).lowercase()
        if (!domainOnly && (!pathSyntax.matches(path) || path.count { it == '*' } > 1 ||
            path.startsWith("/*") || path.endsWith('*'))) {
            skipped++; return
        }
        if (domainOnly && site.isEmpty()) {
            (if (exception) allowHosts else denyHosts).add(host)
            supported++
            return
        }
        require(++complexRules <= 40000)
        val bucket = network.getOrPut(host) { ArrayList(1) }
        val rule = Rule(exception, site.ifEmpty { null }, path.substringBefore('*'),
            if ('*' in path) path.substringAfter('*') else null)
        // Bound duplicate detection even for a malicious single-host list.
        if (bucket.size >= 128 || rule !in bucket) bucket.add(rule)
        supported++
    }

    companion object {
        fun compile(text: String, source: Source): FilterRules {
            val rules = FilterRules()
            var title = false
            var depth = 0
            require('\u0000' !in text && '\uFFFD' !in text)
            text.lineSequence().forEachIndexed { index, raw ->
                require(index < 150_000 && raw.length <= 65536)
                val line = raw.trim()
                when {
                    index == 0 -> require(line == "[Adblock Plus 2.0]" || line == "[Adblock Plus 1.1]")
                    index < 10 && line == "! Title: ${source.title}" -> title = true
                    line.startsWith("!#if") -> depth++
                    line.startsWith("!#endif") -> require(--depth >= 0)
                    line.isEmpty() || line.startsWith('!') -> Unit
                    depth > 0 || line.any { it.code !in 33..126 } -> rules.skipped++
                    else -> rules.parseLine(line)
                }
            }
            require(title && depth == 0)
            return rules
        }
    }
}

internal class FilterSnapshot(private val lists: Map<Source, FilterRules> = emptyMap()) {
    fun source(mask: Int, uri: URI, host: String, document: String, referer: String?,
               bundled: Boolean): BlockSource? {
        var match = if (bundled) BlockSource.BUNDLED else null
        // Stable tie-break independent of subscription download order. Even a
        // later list must be checked for an exception before recording a hit.
        if (mask and 1 != 0) {
            when (lists[Source.ADS]?.verdict(host, uri, document, referer)) {
                Verdict.ALLOW -> return null
                Verdict.BLOCK -> if (match == null) match = BlockSource.EASYLIST
                else -> Unit
            }
        }
        if (mask and 2 != 0) {
            when (lists[Source.PRIVACY]?.verdict(host, uri, document, referer)) {
                Verdict.ALLOW -> return null
                Verdict.BLOCK -> if (match == null) match = BlockSource.EASYPRIVACY
                else -> Unit
            }
        }
        return match
    }

    fun selectors(mask: Int, document: String): List<String> {
        val include = linkedSetOf<String>()
        val exclude = mutableSetOf<String>()
        for ((source, rules) in lists) {
            if (mask and source.bit != 0) rules.collect(document, include, exclude)
        }
        return include.filterNot { it in exclude }.take(256)
    }
}

internal object ActiveFilters {
    @Volatile var snapshot = FilterSnapshot()
}
