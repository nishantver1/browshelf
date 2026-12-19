package com.browshelf.app.catalogs

import com.facebook.react.bridge.*
import com.facebook.react.module.annotations.ReactModule
import okhttp3.*
import java.io.IOException
import java.net.Proxy
import java.net.UnknownHostException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

@ReactModule(name = CatalogModule.NAME)
class CatalogModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    companion object {
        const val NAME = "BrowShelfCatalog"
        private const val LIMIT = 524288L
    }
    override fun getName() = NAME
    private val calls = ConcurrentHashMap<String, Call>()
    private val client by lazy {
        OkHttpClient.Builder()
            .proxy(Proxy.NO_PROXY)
            .followRedirects(false).followSslRedirects(false)
            .retryOnConnectionFailure(false)
            .callTimeout(15, TimeUnit.SECONDS)
            .dns(object : Dns {
                override fun lookup(hostname: String): List<java.net.InetAddress> {
                    val addresses = Dns.SYSTEM.lookup(hostname)
                    if (!addresses.all(::publicAddress)) throw UnknownHostException("Restricted address")
                    return addresses
                }
            }).build()
    }

    @ReactMethod
    fun cancel(id: String) { calls.remove(id)?.cancel() }

    @ReactMethod
    fun download(id: String, url: String, etag: String?, modified: String?, promise: Promise) {
        try {
            val request = Request.Builder().url(url).header("Accept", "application/json").apply {
                etag?.let { header("If-None-Match", it) }
                modified?.let { header("If-Modified-Since", it) }
            }.build()
            require(request.isHttps && request.url.username.isEmpty() && request.url.password.isEmpty())
            val call = client.newCall(request)
            calls[id] = call
            call.enqueue(object : okhttp3.Callback {
                override fun onFailure(call: Call, e: IOException) {
                    calls.remove(id)
                    promise.reject("NETWORK", "Catalog connection failed or was blocked.")
                }
                override fun onResponse(call: Call, response: Response) {
                    try {
                        response.use {
                            val result = Arguments.createMap()
                            result.putInt("status", it.code)
                            result.putString("etag", it.header("ETag"))
                            result.putString("modified", it.header("Last-Modified"))
                            if (it.code == 200) {
                                val body = checkNotNull(it.body)
                                if (body.contentLength() > LIMIT || body.source().request(LIMIT + 1)) {
                                    promise.reject("SIZE", "Catalog exceeds 512 KiB.")
                                    return
                                }
                                result.putString("body", body.bytes().decodeToString(throwOnInvalidSequence = true))
                            }
                            promise.resolve(result)
                        }
                    } catch (_: Exception) {
                        promise.reject("BODY", "Incomplete or invalid UTF-8 catalog.")
                    } finally {
                        calls.remove(id)
                    }
                }
            })
        } catch (_: Exception) {
            calls.remove(id)
            promise.reject("REQUEST", "Invalid catalog request.")
        }
    }

    override fun invalidate() {
        calls.values.forEach { it.cancel() }
        calls.clear()
        super.invalidate()
    }
}
