package com.browshelf.app.blocking

import com.browshelf.app.licenses.LicenseModule
import com.browshelf.app.catalogs.CatalogModule
import com.browshelf.app.reminders.ClockModule
import android.graphics.Bitmap
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import com.browshelf.app.BuildConfig
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManager
import com.reactnativecommunity.webview.RNCWebViewClient
import com.reactnativecommunity.webview.RNCWebViewManager
import com.reactnativecommunity.webview.RNCWebViewPackage
import com.reactnativecommunity.webview.RNCWebViewWrapper
import java.io.ByteArrayInputStream
import java.util.WeakHashMap

class BlockingPackage : RNCWebViewPackage() {
    override fun getModule(name: String, context: ReactApplicationContext) =
        when (name) {
            CatalogModule.NAME -> CatalogModule(context)
            LicenseModule.NAME -> LicenseModule(context)
            ClockModule.NAME -> ClockModule(context)
            FilterModule.NAME -> FilterModule(context)
            else -> super.getModule(name, context)
        }

    override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
        val upstream = super.getReactModuleInfoProvider()
        return ReactModuleInfoProvider {
            upstream.getReactModuleInfos().toMutableMap().apply {
                put(CatalogModule.NAME, ReactModuleInfo(CatalogModule.NAME, CatalogModule::class.java.name, false, false, false, false))
                put(LicenseModule.NAME, ReactModuleInfo(LicenseModule.NAME, LicenseModule::class.java.name,
                    false, false, false, false))
                put(ClockModule.NAME, ReactModuleInfo(ClockModule.NAME, ClockModule::class.java.name,
                    false, false, false, false))
                put(FilterModule.NAME, ReactModuleInfo(FilterModule.NAME, FilterModule::class.java.name,
                    false, false, false, false))
            }
        }
    }

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        listOf(BlockingManager())
}

private class BlockingManager : RNCWebViewManager() {
    // UI thread only. Values hold no reference back to their wrapper.
    private val policies = WeakHashMap<RNCWebViewWrapper, NetworkPolicy>()

    // In 14.0.1 this hook only constructs and assigns the client.
    override fun addEventEmitters(context: ThemedReactContext, view: RNCWebViewWrapper) {
        val policy = NetworkPolicy(BuildConfig.DEBUG, counters)
        policies[view] = policy
        // Games must not dispatch Android downloads outside the player.
        view.webView.setDownloadListener { _, _, _, _, _ -> }
        view.webView.webViewClient = BlockingClient(policy)
    }

    override fun onDropViewInstance(view: RNCWebViewWrapper) {
        policies.remove(view)?.configure(null)
        super.onDropViewInstance(view)
    }

    override fun setNativeId(view: RNCWebViewWrapper, id: String?) {
        policies[view]?.configure(id)
        // Reserve only this namespace. Keep the allowlist out of view lookup tags.
        super.setNativeId(view, id?.takeUnless { it.startsWith(NETWORK_PREFIX) })
    }
}

private class BlockingClient(private val policy: NetworkPolicy) : RNCWebViewClient() {
    override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean =
        !allowedNavigation(url) || super.shouldOverrideUrlLoading(view, url)

    override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
        policy.navigate(url)
        super.onPageStarted(view, url, favicon)
    }

    override fun doUpdateVisitedHistory(view: WebView, url: String?, reload: Boolean) {
        policy.navigate(url)
        super.doUpdateVisitedHistory(view, url, reload)
    }

    override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
        // Debug this public destination only. Never interpolate a URL, headers or a reason phrase.
        if (BuildConfig.DEBUG && request.url.host.equals("timeguessr.com", ignoreCase = true)) {
            android.util.Log.d("BrowShelfHTTP", "host=timeguessr.com status=${response.statusCode} main=${request.isForMainFrame}")
        }
        if (request.isForMainFrame) super.onReceivedHttpError(view, request, response)
    }

    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
        if (policy.blocks(request.url.toString(), request.isForMainFrame, request.requestHeaders?.get("Referer"))) {
            return WebResourceResponse("text/plain", "utf-8", 200, "OK",
                mapOf("Cache-Control" to "no-store"), ByteArrayInputStream(ByteArray(0)))
        }
        return super.shouldInterceptRequest(view, request)
    }
}
