/*
 * MyLifeOS — permission-gated Android usage statistics bridge.
 * Copyright (c) 2026 Don Babu. DO NOT remove this notice.
 *
 * Usage access is a special Android permission. The user must grant it in
 * system settings. This module never reads usage data without that grant and
 * never sends package names or durations off the device.
 */
package com.mylifeos.usage

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.os.Process
import android.provider.Settings
import android.app.usage.UsageStatsManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableArray

class UsageStatsModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

    override fun getName(): String = "UsageStatsModule"

    @ReactMethod
    fun hasPermission(promise: Promise) {
        try {
            val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
            val mode = appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName,
            )
            promise.resolve(mode == AppOpsManager.MODE_ALLOWED)
        } catch (error: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun openUsageAccessSettings(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun getUsageForDate(startMs: Double, endMs: Double, promise: Promise) {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = appOps.checkOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS,
            Process.myUid(),
            context.packageName,
        )
        if (mode != AppOpsManager.MODE_ALLOWED) {
            promise.reject("PERMISSION_DENIED", "Usage access permission has not been granted.")
            return
        }

        try {
            val manager = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
            val stats = manager.queryUsageStats(
                UsageStatsManager.INTERVAL_DAILY,
                startMs.toLong(),
                endMs.toLong(),
            )
            val totals = LinkedHashMap<String, Long>()
            val launches = LinkedHashMap<String, Int>()
            for (stat in stats) {
                val packageName = stat.packageName ?: continue
                if (packageName == context.packageName) continue
                val duration = stat.totalTimeInForeground
                if (duration <= 0L) continue
                totals[packageName] = (totals[packageName] ?: 0L) + duration
                launches[packageName] = (launches[packageName] ?: 0) + 1
            }

            val result: WritableArray = Arguments.createArray()
            for ((packageName, duration) in totals) {
                val item = Arguments.createMap()
                item.putString("packageName", packageName)
                item.putDouble("durationMs", duration.toDouble())
                item.putDouble("launches", (launches[packageName] ?: 0).toDouble())
                result.pushMap(item)
            }
            promise.resolve(result)
        } catch (error: Exception) {
            promise.reject("USAGE_STATS_ERROR", error.message ?: "Usage statistics could not be read.")
        }
    }
}
