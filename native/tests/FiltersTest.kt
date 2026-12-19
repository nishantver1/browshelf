package com.browshelf.app.blocking

import java.io.File
import java.io.IOException
import java.io.InputStream
import java.nio.file.Files
import java.util.concurrent.Executors
import java.util.concurrent.CountDownLatch
import kotlin.system.measureNanoTime

private fun synthetic(size: Int) = buildString {
    appendLine("[Adblock Plus 2.0]")
    appendLine("! Title: EasyList")
    repeat(size) { appendLine("||host$it.ads.example^") }
}

internal fun testFilters() {
    val list = FilterRules.compile(File("fixtures/easylist-sample.txt").readText(), Source.ADS)
    val privacy = FilterRules.compile(File("fixtures/easyprivacy-sample.txt").readText(), Source.PRIVACY)
    check(list.counts == Counts(7, 10, 2)) { list.counts }
    val both = FilterSnapshot(mapOf(Source.ADS to list, Source.PRIVACY to privacy))
    ActiveFilters.snapshot = both
    val policy = NetworkPolicy(false)
    val prefix = NETWORK_PREFIX
    val site = "https://game.example/play"
    policy.navigate(site)
    policy.configure(prefix + ";custom.example,*.manual.example;3")
    fun blocks(path: String, ref: String? = null) = policy.blocks("https://$path", false, ref)
    check(blocks("A.ADS.EXAMPLE/pixel") && blocks("ads.example/"))
    check(!blocks("notads.example/") && !blocks("ads.example.evil.org/"))
    check(!blocks("ads.example/assets/ui/button") && !blocks("ads.example/consent/form"))
    check(blocks("cdn.example/PROMO/123/slot.js?t=1") && !blocks("cdn.example/promo/login/slot.js"))
    check(!blocks("cdn.example/promo/123/game.js"))
    check(!blocks("cdn.example:1234/promo/123/slot.js"))
    check(!blocks("googleads.g.doubleclick.net/safe/"))
    check(!blocks("context.example/") && !blocks("context.example/", "https://other.example/"))
    check(blocks("context.example/", site))
    check(!blocks("conditional.example/") && !blocks("ignored.example/") && !blocks("other.example/"))
    check(blocks("metrics.example/") && !policy.blocks("https://metrics.example/", true))
    check(blocks("custom.example/") && !blocks("sub.custom.example/"))
    check(blocks("sub.manual.example/") && !blocks("manual.example/"))
    check(both.selectors(1, "sub.game.example") == listOf("#ad-slot"))
    check(both.selectors(1, "notgame.example") == listOf(".advertisement"))
    check(both.selectors(2, "game.example").isEmpty())
    policy.configure(prefix + "ads.example,custom.example;custom.example;3")
    check(!blocks("ads.example/") && !blocks("custom.example/"))
    policy.configure(prefix + "game.example;;3")
    check(!blocks("metrics.example/"))
    policy.configure(prefix + ";;1")
    check(!blocks("metrics.example/") && blocks("ads.example/consent/form"))
    policy.configure(null)
    check(!blocks("ads.example/"))

    // Neither published snapshot may block this cross-list exception.
    policy.configure(prefix + ";;3")
    val empty = FilterSnapshot()
    val pool = Executors.newFixedThreadPool(3)
    val barrier = CountDownLatch(3)
    try {
        val jobs = (0..2).map { i -> pool.submit {
            barrier.countDown()
            barrier.await()
            repeat(15000) {
                if (i == 0) ActiveFilters.snapshot = if (it % 2 == 0) both else empty
                else check(!blocks("ads.example/consent/form"))
            }
        } }
        jobs.forEach { it.get() }
    } finally { pool.shutdownNow() }

    // Candidate limits must fail open even when an earlier rule blocked.
    for (pattern in listOf("/asset", "/a*b")) {
        val limit = if ('*' in pattern) 8 else 128
        val rules = FilterRules.compile(buildString {
            append(synthetic(1))
            appendLine("||limits.example^")
            repeat(limit + 1) { appendLine("||limits.example$pattern$it") }
        }, Source.ADS)
        ActiveFilters.snapshot = FilterSnapshot(mapOf(Source.ADS to rules))
        check(!blocks("limits.example/asset"))
    }
    testCache()
    val text = synthetic(80000)
    lateinit var large: FilterRules
    val parse = measureNanoTime { large = FilterRules.compile(text, Source.ADS) }
    check(large.counts.supported == 80000)
    ActiveFilters.snapshot = FilterSnapshot(mapOf(Source.ADS to large))
    val urls = List(1000) { if (it % 2 == 0) "host$it.ads.example/path" else "host$it.game.example/path" }
    repeat(5000) { blocks(urls[it % 1000]) }
    var hits = 0
    val lookup = measureNanoTime { repeat(100000) { if (blocks(urls[it % 1000])) hits++ } }
    check(hits == 50000)
    println("80,000 rules: ${parse / 1000000} ms compile, 100,000 mixed policy calls: ${lookup / 1000000} ms ($hits hits)")
}

private fun testCache() {
    val dir = Files.createTempDirectory("browshelf-test").toFile()
    try {
        val data = Download(synthetic(2000).toByteArray(), Validators("tag", "date"))
        var calls = 0
        var response: () -> Download? = { data }
        val store = FilterStore(dir) { source, headers ->
            check(source == Source.ADS)
            if (calls++ > 0) check(headers == data.validators)
            response()
        }
        fun run(now: Long, force: Boolean = true) = store.sync(1, true, force, now).getValue(Source.ADS)
        check(run(1).updated == 1L)
        check(run(10, false).updated == 1L && calls == 1)
        response = { null }
        check(run(REFRESH_MS + 1, false).updated == REFRESH_MS + 1 && calls == 2)
        response = { throw IOException("offline") }
        check(run(REFRESH_MS + 2).failed)
        response = { data.copy(bytes = synthetic(1001).toByteArray()) }
        check(run(REFRESH_MS + 3).failed)
        response = { data.copy(bytes = "<html>error</html>".toByteArray()) }
        check(run(REFRESH_MS + 4).failed)
        response = {
            val interrupted = object : InputStream() {
                var count = 0
                override fun read(): Int = if (count++ < 200) 65 else throw IOException("interrupted")
            }
            data.copy(bytes = boundedRead(interrupted, -1))
        }
        check(run(REFRESH_MS + 5).updated == REFRESH_MS + 1)
        check(runCatching { boundedRead(data.bytes.inputStream(), MAX_BYTES + 1L) }.isFailure)
        check(runCatching { boundedRead(ByteArray(MAX_BYTES + 1).inputStream(), -1) }.isFailure)
        check(runCatching { boundedRead(data.bytes.inputStream(), data.bytes.size + 1L) }.isFailure)
        check(runCatching { FilterRules.compile(synthetic(150001), Source.ADS) }.isFailure)
        check(runCatching { FilterRules.compile(synthetic(10), Source.PRIVACY) }.isFailure)
        File(dir, "ADS.part").writeText("interrupted write")
        ActiveFilters.snapshot = FilterSnapshot()
        val offline = FilterStore(dir) { _, _ -> error("Unexpected download") }
        val cached = offline.sync(1, false, false, REFRESH_MS * 2).getValue(Source.ADS)
        check(cached.updated == REFRESH_MS + 1 && cached.counts.supported == 2000)
        val p = NetworkPolicy(false)
        p.navigate("https://game.example/")
        p.configure(NETWORK_PREFIX + ";;1")
        check(p.blocks("https://host123.ads.example/", false))
        response = { data }
        check(run(REFRESH_MS + 6, false).failed)
        check(!run(REFRESH_MS + 3600006, false).failed)
        val repair = FilterStore(dir) { _, headers -> if (headers == Validators()) data else null }
        repair.sync(1, false, false, REFRESH_MS * 2)
        File(dir, "ADS.filters").writeText("broken")
        check(!repair.sync(1, true, true, REFRESH_MS * 2).getValue(Source.ADS).failed)
        check(File(dir, "ADS.filters").length() > data.bytes.size)
    } finally { dir.deleteRecursively() }
}
