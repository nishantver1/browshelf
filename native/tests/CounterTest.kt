package com.browshelf.app.blocking

import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors

internal fun testCounters() {
    var today = 500L
    val book = BlockCounters { today }
    check(book.take("0") == null)
    fun player(session: String, game: String): NetworkPolicy {
        val policy = NetworkPolicy(true, book)
        policy.configure(NETWORK_PREFIX + "allowed.example;custom.example;3;$session;$game")
        policy.navigate("https://game.example/")
        return policy
    }
    val ads = FilterRules.compile("""
        [Adblock Plus 2.0]
        ! Title: EasyList
        ||ads.example^
        ||ads.example^
        ||ads.example/banner
        ||custom.example^
        ||allowed.example^
        ||googleads.g.doubleclick.net^
    """.trimIndent(), Source.ADS)
    val privacy = FilterRules.compile("""
        [Adblock Plus 1.1]
        ! Title: EasyPrivacy
        ||ads.example^
        ||metrics.example^
        @@||ads.example/exception
    """.trimIndent(), Source.PRIVACY)
    ActiveFilters.snapshot = FilterSnapshot(mapOf(Source.PRIVACY to privacy, Source.ADS to ads))
    val a = player("first", "wordle")
    val b = player("second", "krillion")
    val url = "https://ads.example/banner"
    check(!a.blocks(url, true) && !a.blocks("https://ads.example/exception", false))
    check(!a.blocks("https://allowed.example/", false))
    a.navigate("https://allowed.example/")
    check(!a.blocks(url, false))
    a.navigate("https://game.example/")
    check(a.blocks(url, false))
    check(a.blocks("https://googleads.g.doubleclick.net/", false))
    check(b.blocks("https://custom.example/", false))
    check(b.blocks("https://metrics.example/", false))
    check(book.session("first") == 2L && book.session("second") == 2L)
    val first = requireNotNull(book.take("0"))
    check(first.rows.size == 4 && first.rows.values.sum() == 4L)
    check(first.rows[Bucket(today, "wordle", BlockSource.EASYLIST)] == 1L)
    check(first.rows[Bucket(today, "wordle", BlockSource.BUNDLED)] == 1L)
    check(first.rows[Bucket(today, "krillion", BlockSource.EASYPRIVACY)] == 1L)
    check(first.rows[Bucket(today, "krillion", BlockSource.CUSTOM)] == 1L)
    today++
    val recreated = player("first", "wordle")
    recreated.navigate("http://127.0.0.1:8099/network.html")
    check(recreated.blocks("http://localhost:8099/mock-ad.svg", false))
    check(!recreated.blocks("http://localhost:8099/game.svg", false))
    check(book.session("first") == 3L)
    book.acknowledge("wrong")
    check(book.take("0") === first)
    book.acknowledge(first.id)
    val next = requireNotNull(book.take("0"))
    check(next.rows[Bucket(today, "wordle", BlockSource.BUNDLED)] == 1L)
    check(book.take("1") == null && book.session("first") == 0L)
    check(b.blocks("https://metrics.example/", false))
    check(book.session("second") == 1L)
    book.finish("second")
    check(b.blocks("https://metrics.example/", false))
    check(book.session("second") == 0L)
    check(book.take("2") == null)
    a.configure(null)
    check(!a.blocks(url, false) && book.take("2") == null)

    val pool = Executors.newFixedThreadPool(5)
    val start = CountDownLatch(5)
    try {
        val jobs = (0..3).map { i ->
            val policy = player("parallel$i", if (i % 2 == 0) "wordle" else "krillion")
            pool.submit {
                start.countDown()
                start.await()
                repeat(10000) { check(policy.blocks(url, false)) }
            }
        }
        val drain = pool.submit<Long> {
            start.countDown()
            start.await()
            var total = 0L
            repeat(2000) {
                book.take("2")?.let {
                    total += it.rows.values.sum()
                    book.acknowledge(it.id)
                }
            }
            total
        }
        jobs.forEach { it.get() }
        val flushed = drain.get()
        check(flushed + (book.take("2")?.rows?.values?.sum() ?: 0L) == 40000L)
        for (i in 0..3) {
            check(book.session("parallel$i") == 10000L)
            book.finish("parallel$i")
            check(book.session("parallel$i") == 0L)
        }
    } finally { pool.shutdownNow() }
    ActiveFilters.snapshot = FilterSnapshot()
    println("Counters passed: 40,000 concurrent hits across 4 players with overlapping drains")
}
