package com.browshelf.app.blocking

import java.util.TimeZone
import java.util.UUID

internal enum class BlockSource { BUNDLED, EASYLIST, EASYPRIVACY, CUSTOM }
internal data class Bucket(val day: Long, val game: String, val source: BlockSource)
internal data class Batch(val id: String, val rows: Map<Bucket, Long>)

// The lock covers only local counters and map swaps. No bridge or I/O under lock.
internal class BlockCounters(private val day: () -> Long = {
    val now = System.currentTimeMillis()
    (now + TimeZone.getDefault().getOffset(now)) / 86400000L
}) {
    private var pending = mutableMapOf<Bucket, Long>()
    private var inFlight: Batch? = null
    private var epoch: String? = null
    private val sessions = mutableMapOf<String, Long>()

    @Synchronized fun attach(id: String) {
        if (id.isNotEmpty()) sessions.putIfAbsent(id, 0L)
    }

    @Synchronized fun record(session: String, game: String, source: BlockSource) {
        val key = Bucket(day(), game, source)
        pending[key] = (pending[key] ?: 0) + 1
        // An in-flight request cannot resurrect a closed player's session.
        sessions[session]?.let { sessions[session] = it + 1 }
    }

    @Synchronized fun session(id: String) = sessions[id] ?: 0L

    @Synchronized fun finish(id: String) { sessions.remove(id) }

    // Reset generation is durable in SQLite. A JS reload between commit and
    // acknowledgement retries the same batch or discards a pre-reset generation.
    @Synchronized fun take(generation: String): Batch? {
        if (epoch != null && epoch != generation) {
            pending.clear()
            sessions.keys.forEach { sessions[it] = 0L }
            inFlight = null
        }
        epoch = generation
        inFlight?.let { return it }
        if (pending.isEmpty()) return null
        val batch = Batch(UUID.randomUUID().toString(), pending)
        pending = mutableMapOf()
        inFlight = batch
        return batch
    }

    @Synchronized fun acknowledge(id: String) {
        if (id == inFlight?.id) inFlight = null
    }
}

internal val counters = BlockCounters()
