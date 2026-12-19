package com.browshelf.app.licenses

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.annotations.ReactModule
import java.io.IOException

@ReactModule(name = LicenseModule.NAME)
class LicenseModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    companion object { const val NAME = "BrowShelfLicenses" }
    override fun getName() = NAME

    @ReactMethod
    fun read(promise: Promise) {
        try {
            val text = reactApplicationContext.assets.open("third-party-licenses.txt")
                .bufferedReader(Charsets.UTF_8).use { it.readText() }
            promise.resolve(text)
        } catch (error: IOException) {
            promise.reject("E_LICENSES", "Bundled license file unavailable", error)
        }
    }
}
