package com.browshelf.app.blocking

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.annotations.ReactModule
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

// Dedicated client: no WebView cookies, referrers, redirects or user-supplied URLs.
private val client by lazy {
    OkHttpClient.Builder()
        .followRedirects(false)
        .followSslRedirects(false)
        .callTimeout(35, TimeUnit.SECONDS)
        .build()
}

private fun download(source: Source, validators: Validators): Download? {
    val request = Request.Builder().url(source.url)
    if (validators.etag.isNotEmpty()) request.header("If-None-Match", validators.etag)
    if (validators.modified.isNotEmpty()) request.header("If-Modified-Since", validators.modified)
    client.newCall(request.build()).execute().use { response ->
        if (response.code == 304) return null
        require(response.code == 200)
        val body = requireNotNull(response.body)
        require(body.contentType()?.let { it.type == "text" && it.subtype == "plain" } == true)
        val bytes = boundedRead(body.byteStream(), body.contentLength())
        fun header(key: String) = response.header(key)?.takeIf { it.length <= 512 }.orEmpty()
        return Download(bytes, Validators(header("ETag"), header("Last-Modified")))
    }
}

@ReactModule(name = FilterModule.NAME)
internal class FilterModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    companion object {
        const val NAME = "BrowShelfFilters"
        private val worker = Executors.newSingleThreadExecutor()
        private var store: FilterStore? = null
    }

    override fun getName() = NAME

    @ReactMethod
    fun counterBatch(epoch: String, promise: Promise) {
        val batch = counters.take(epoch)
        if (batch == null) {
            promise.resolve(null)
            return
        }
        val rows = Arguments.createArray()
        for ((bucket, count) in batch.rows) {
            rows.pushMap(Arguments.createMap().apply {
                putDouble("day", bucket.day.toDouble())
                putString("game", bucket.game)
                putString("source", bucket.source.name)
                putDouble("count", count.toDouble())
            })
        }
        promise.resolve(Arguments.createMap().apply {
            putString("id", batch.id)
            putArray("rows", rows)
        })
    }

    @ReactMethod
    fun acknowledgeBatch(id: String, promise: Promise) {
        counters.acknowledge(id)
        promise.resolve(null)
    }

    @ReactMethod
    fun sessionCount(id: String, promise: Promise) {
        promise.resolve(counters.session(id).toDouble())
    }

    @ReactMethod
    fun finishSession(id: String) = counters.finish(id)

    @ReactMethod
    fun sync(mask: Double, online: Boolean, force: Boolean, promise: Promise) {
        worker.execute {
            try {
                val cache = store ?: FilterStore(reactApplicationContext.noBackupFilesDir, ::download)
                    .also { store = it }
                val result = Arguments.createMap()
                cache.sync(mask.toInt(), online, force, System.currentTimeMillis()).forEach { (source, status) ->
                    result.putMap(source.title, Arguments.createMap().apply {
                        putDouble("updated", status.updated.toDouble())
                        putBoolean("failed", status.failed)
                        putInt("supported", status.counts.supported)
                        putInt("skipped", status.counts.skipped)
                        putInt("invalid", status.counts.invalid)
                    })
                }
                promise.resolve(result)
            } catch (_: Exception) {
                promise.reject("FILTER_CACHE", "Filter storage unavailable")
            }
        }
    }

    @ReactMethod
    fun selectors(mask: Double, host: String, promise: Promise) {
        val values = Arguments.createArray()
        if (host.length in 1..254) {
            ActiveFilters.snapshot.selectors(mask.toInt(), host.lowercase().removeSuffix("."))
                .forEach(values::pushString)
        }
        promise.resolve(values)
    }
}
