package com.browshelf.app.reminders

import android.text.format.DateFormat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.annotations.ReactModule

@ReactModule(name = ClockModule.NAME)
class ClockModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    companion object { const val NAME = "BrowShelfClock" }
    override fun getName() = NAME

    @ReactMethod
    fun is24Hour(promise: Promise) {
        promise.resolve(DateFormat.is24HourFormat(reactApplicationContext))
    }
}
