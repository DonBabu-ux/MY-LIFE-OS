package com.mylifeos.notifications

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import org.json.JSONObject

class MyLifeNotificationsModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "MyLifeNotifications"

    @ReactMethod
    fun createChannels() {
        NotificationChannels.createAll(reactContext)
    }

    @ReactMethod
    fun schedule(notification: ReadableMap, promise: Promise) {
        try {
            @Suppress("UNCHECKED_CAST")
            val schedule = JSONObject(notification.toHashMap() as Map<Any?, Any?>)
            val exact = NotificationScheduler.schedule(reactContext, schedule)
            promise.resolve(exact)
        } catch (error: Exception) {
            promise.reject("NOTIFICATION_SCHEDULE_FAILED", error.message)
        }
    }

    @ReactMethod
    fun cancel(notificationId: Int) {
        NotificationScheduler.cancel(reactContext, notificationId)
    }

    @ReactMethod
    fun cancelAll() {
        NotificationScheduler.cancelAll(reactContext)
    }

    @ReactMethod
    fun getPending(promise: Promise) {
        val schedules = NotificationStore.all(reactContext)
        promise.resolve(schedules.toString())
    }
}
