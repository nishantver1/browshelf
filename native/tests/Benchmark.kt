package com.browshelf.app.blocking

import kotlin.system.measureNanoTime

// Synthetic data sized to the user-reported supported counts. No live downloads.
object Benchmark {
    private fun used(): Long {
        System.gc()
        Thread.sleep(100)
        return Runtime.getRuntime().run { totalMemory() - freeMemory() }
    }

    private fun build(source: Source, count: Int): FilterRules {
        val text = buildString {
            appendLine("[Adblock Plus 2.0]")
            appendLine("! Title: ${source.title}")
            repeat(count) {
                val prefix = if (source == Source.ADS) "ads" else "metrics"
                appendLine("||$prefix$it.test.example^")
            }
        }
        return FilterRules.compile(text, source)
    }

    @JvmStatic fun main(args: Array<String>) {
        val base = used()
        val compile = measureNanoTime {
            ActiveFilters.snapshot = FilterSnapshot(mapOf(
                Source.ADS to build(Source.ADS, 57797),
                Source.PRIVACY to build(Source.PRIVACY, 48098)
            ))
        }
        val heap = used() - base
        val policy = NetworkPolicy(false)
        policy.configure(NETWORK_PREFIX + ";;3")
        policy.navigate("https://game.example/")
        val urls = List(1000) {
            val host = when (it % 4) { 0 -> "ads"; 1 -> "metrics"; else -> "game" }
            "https://$host$it.test.example/Images/Player.png?Round=$it"
        }
        fun run(policy: NetworkPolicy): Long {
            var hits = 0
            val elapsed = measureNanoTime {
                repeat(100000) {
                    if (policy.blocks(urls[it % urls.size], false, "https://game.example/")) hits++
                }
            }
            check(hits == 50000)
            return elapsed / 1000000
        }
        run(policy)
        println("Build ${compile / 1000000} ms, approximate retained heap ${heap / 1024} KiB, 100k lookups (ms) ${List(5) { run(policy) }}")
        val book = BlockCounters()
        val tracked = NetworkPolicy(false, book)
        tracked.configure(NETWORK_PREFIX + ";;3;bench;saved")
        tracked.navigate("https://game.example/")
        run(tracked)
        println("100k lookups with counters (ms) ${List(5) { run(tracked) }}")
        check(book.session("bench") == 300000L)
    }
}
