package com.browshelf.app.blocking

import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.InputStream
import java.security.MessageDigest

internal const val MAX_BYTES = 6 * 1024 * 1024
internal const val REFRESH_MS = 4L * 24 * 60 * 60 * 1000

internal data class Validators(val etag: String = "", val modified: String = "")
internal data class Download(val bytes: ByteArray, val validators: Validators)
internal data class Status(val updated: Long, val counts: Counts, val failed: Boolean)
private data class Entry(val rules: FilterRules, val validators: Validators, val updated: Long)

internal fun boundedRead(stream: InputStream, length: Long): ByteArray {
    require(length <= MAX_BYTES)
    if (length >= 0) {
        val bytes = ByteArray(length.toInt())
        DataInputStream(stream).readFully(bytes)
        require(stream.read() == -1)
        return bytes
    }
    val out = ByteArrayOutputStream()
    val buffer = ByteArray(16384)
    while (true) {
        val n = stream.read(buffer)
        if (n < 0) break
        require(n > 0 && n <= MAX_BYTES - out.size())
        out.write(buffer, 0, n)
    }
    return out.toByteArray()
}

// Only the module's serial worker accesses this store. Null download means HTTP 304.
internal class FilterStore(
    private val root: File,
    private val fetch: (Source, Validators) -> Download?
) {
    private val entries = mutableMapOf<Source, Entry>()
    private val retryAfter = mutableMapOf<Source, Long>()
    private val failures = mutableSetOf<Source>()

    private fun file(source: Source) = File(root, source.name + ".filters")
    private fun digest(bytes: ByteArray) = MessageDigest.getInstance("SHA-256").digest(bytes)

    private fun read(source: Source): Pair<Download, Long> =
        file(source).inputStream().use { stream ->
            val input = DataInputStream(stream)
            val time = input.readLong()
            val headers = Validators(input.readUTF(), input.readUTF())
            val hash = ByteArray(32).also { input.readFully(it) }
            val bytes = boundedRead(input, stream.channel.size() - stream.channel.position())
            require(hash.contentEquals(digest(bytes)))
            Download(bytes, headers) to time
        }

    private fun persist(source: Source, download: Download, now: Long) {
        val temp = File(root, source.name + ".part")
        val (bytes, headers) = download
        temp.outputStream().use { stream ->
            val out = DataOutputStream(stream.buffered())
            out.writeLong(now)
            out.writeUTF(headers.etag)
            out.writeUTF(headers.modified)
            out.write(digest(bytes))
            out.write(bytes)
            out.flush()
            stream.fd.sync()
        }
        // Same directory on Android's private Linux filesystem.
        check(temp.renameTo(file(source)))
    }

    private fun validate(source: Source, data: Download, now: Long): Entry {
        require(data.bytes.size <= MAX_BYTES)
        val rules = FilterRules.compile(data.bytes.toString(Charsets.UTF_8), source)
        val counts = rules.counts
        require(counts.supported >= 1000 && counts.invalid < counts.supported)
        require(counts.supported >= (entries[source]?.rules?.counts?.supported ?: 0) * 0.7)
        return Entry(rules, data.validators, now)
    }

    private fun publish(source: Source, entry: Entry) {
        val previous = entries.put(source, entry)
        if (previous?.rules === entry.rules) return
        ActiveFilters.snapshot = FilterSnapshot(entries.mapValues { it.value.rules })
    }

    fun sync(mask: Int, online: Boolean, force: Boolean, now: Long): Map<Source, Status> {
        for (source in Source.values()) {
            if (source.bit and mask == 0) continue
            if (entries[source] == null && file(source).exists()) {
                try {
                    val (data, time) = read(source)
                    publish(source, validate(source, data, time))
                } catch (_: Exception) { failures.add(source) }
            }
            val old = entries[source]
            if (!online || (!force && (now < (retryAfter[source] ?: 0L) ||
                (source !in failures && old != null && now - old.updated in 0 until REFRESH_MS)))) continue
            try {
                val changed = fetch(source, old?.validators ?: Validators())
                // A 304 is useful only while the disk copy remains readable.
                // Recover a removed or corrupt file without repeating stale validators.
                val cached = if (changed == null && old != null) {
                    try { read(source).first } catch (_: Exception) { null }
                } else null
                val data = changed ?: cached ?: requireNotNull(fetch(source, Validators()))
                val entry = if (cached != null) requireNotNull(old).copy(updated = now)
                    else validate(source, data, now)
                persist(source, data, now)
                publish(source, entry)
                retryAfter.remove(source)
                failures.remove(source)
            } catch (_: Exception) {
                retryAfter[source] = now + 3600000
                failures.add(source)
            }
        }
        return Source.values().associateWith {
            val old = entries[it]
            Status(old?.updated ?: 0, old?.rules?.counts ?: Counts(0, 0, 0), it in failures)
        }
    }
}
