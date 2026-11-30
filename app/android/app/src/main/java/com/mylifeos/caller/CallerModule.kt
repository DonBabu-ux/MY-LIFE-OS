/*
 * MyLifeOS — M.Y.O.S. Caller ID local call-log bridge.
 * Copyright (c) 2026 Don Babu. DO NOT remove this notice.
 *
 * This module only reads call history and device contact display names after
 * the user grants Android permissions. It does not upload numbers, does not
 * identify unknown callers, and does not claim any third-party identity data.
 */
package com.mylifeos.caller

import android.Manifest
import android.app.role.RoleManager
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.database.Cursor
import android.net.Uri
import android.provider.CallLog
import android.provider.ContactsContract
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReadableArray
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

class CallerModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "CallerModule"

    private fun granted(permission: String): Boolean =
        reactContext.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED

    @ReactMethod
    fun hasCallLogPermission(promise: Promise) {
        promise.resolve(granted(Manifest.permission.READ_CALL_LOG))
    }

    @ReactMethod
    fun hasContactsPermission(promise: Promise) {
        promise.resolve(granted(Manifest.permission.READ_CONTACTS))
    }

    @ReactMethod
    fun getRecentCalls(limit: Double, promise: Promise) {
        if (!granted(Manifest.permission.READ_CALL_LOG)) {
            promise.reject("PERMISSION_DENIED", "Call log permission has not been granted.")
            return
        }

        val result: WritableArray = Arguments.createArray()
        val projection = arrayOf(
            CallLog.Calls._ID,
            CallLog.Calls.NUMBER,
            CallLog.Calls.DATE,
            CallLog.Calls.DURATION,
            CallLog.Calls.TYPE,
            CallLog.Calls.CACHED_NAME,
        )
        val safeLimit = limit.toInt().coerceIn(1, 200)
        val sort = "${CallLog.Calls.DATE} DESC LIMIT $safeLimit"

        var cursor: Cursor? = null
        try {
            cursor = reactContext.contentResolver.query(
                CallLog.Calls.CONTENT_URI,
                projection,
                null,
                null,
                sort,
            )
            while (cursor != null && cursor.moveToNext()) {
                val number = cursor.getString(cursor.getColumnIndex(CallLog.Calls.NUMBER)) ?: continue
                val item: WritableMap = Arguments.createMap()
                item.putString("id", cursor.getString(cursor.getColumnIndex(CallLog.Calls._ID)) ?: number)
                item.putString("number", number)
                item.putDouble("timestamp", cursor.getLong(cursor.getColumnIndex(CallLog.Calls.DATE)).toDouble())
                item.putDouble("durationSeconds", cursor.getLong(cursor.getColumnIndex(CallLog.Calls.DURATION)).toDouble())
                item.putString(
                    "direction",
                    when (cursor.getInt(cursor.getColumnIndex(CallLog.Calls.TYPE))) {
                        CallLog.Calls.INCOMING_TYPE -> "incoming"
                        CallLog.Calls.OUTGOING_TYPE -> "outgoing"
                        CallLog.Calls.MISSED_TYPE -> "missed"
                        else -> "unknown"
                    },
                )
                val name = cursor.getString(cursor.getColumnIndex(CallLog.Calls.CACHED_NAME))
                if (!name.isNullOrBlank()) item.putString("contactName", name)
                result.pushMap(item)
            }
            promise.resolve(result)
        } catch (error: Exception) {
            promise.reject("CALL_LOG_ERROR", error.message ?: "Call log could not be read.")
        } finally {
            cursor?.close()
        }
    }

    @ReactMethod
    fun lookupContact(number: String, promise: Promise) {
        if (!granted(Manifest.permission.READ_CONTACTS)) {
            promise.resolve(null)
            return
        }

        val uri = Uri.withAppendedPath(
            ContactsContract.PhoneLookup.CONTENT_FILTER_URI,
            Uri.encode(number),
        )
        val projection = arrayOf(
            ContactsContract.PhoneLookup._ID,
            ContactsContract.PhoneLookup.DISPLAY_NAME,
        )

        var cursor: Cursor? = null
        try {
            cursor = reactContext.contentResolver.query(uri, projection, null, null, null)
            if (cursor != null && cursor.moveToFirst()) {
                val map: WritableMap = Arguments.createMap()
                map.putString("id", cursor.getString(cursor.getColumnIndex(ContactsContract.PhoneLookup._ID)) ?: "")
                map.putString("name", cursor.getString(cursor.getColumnIndex(ContactsContract.PhoneLookup.DISPLAY_NAME)) ?: "")
                promise.resolve(map)
            } else {
                promise.resolve(null)
            }
        } catch (error: Exception) {
            promise.resolve(null)
        } finally {
            cursor?.close()
        }
    }

    @ReactMethod
    fun isScreeningRoleHeld(promise: Promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            promise.resolve(false)
            return
        }
        val roleManager = reactContext.getSystemService(RoleManager::class.java)
        promise.resolve(roleManager?.isRoleHeld(CallerScreeningService.SCREENING_ROLE) == true)
    }

    @ReactMethod
    fun openScreeningRoleSettings(promise: Promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            promise.resolve(false)
            return
        }
        val roleManager = reactContext.getSystemService(RoleManager::class.java)
        if (roleManager == null || !roleManager.isRoleAvailable(CallerScreeningService.SCREENING_ROLE)) {
            promise.resolve(false)
            return
        }
        val intent = roleManager.createRequestRoleIntent(CallerScreeningService.SCREENING_ROLE)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        reactContext.startActivity(intent)
        promise.resolve(true)
    }

    @ReactMethod
    fun setScreeningRules(
        enabled: Boolean,
        blocked: ReadableArray,
        silenced: ReadableArray,
        promise: Promise,
    ) {
        val toStringSet = { array: ReadableArray ->
            (0 until array.size()).mapNotNull { index -> array.getString(index) }.toSet()
        }
        CallerScreeningService.prefs(reactContext).edit()
            .putBoolean(CallerScreeningService.KEY_ENABLED, enabled)
            .putStringSet(CallerScreeningService.KEY_BLOCKED, toStringSet(blocked))
            .putStringSet(CallerScreeningService.KEY_SILENCED, toStringSet(silenced))
            .apply()
        promise.resolve(true)
    }

    @ReactMethod
    fun formatTimestamp(timestamp: Double, promise: Promise) {
        val formatter = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.getDefault())
        formatter.timeZone = TimeZone.getDefault()
        promise.resolve(formatter.format(java.util.Date(timestamp.toLong())))
    }

    companion object {
        const val NAME = "CallerModule"
    }
}
