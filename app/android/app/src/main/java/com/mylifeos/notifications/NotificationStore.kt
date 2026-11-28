/*
 * MyLifeOS
 * Original Author: Don Babu
 * Original Repository:
 * https://github.com/DonBabu-ux/MY-LIFE-OS
 *
 * Copyright (c) 2026 Don Babu.
 *
 * This file is part of MyLifeOS. MyLifeOS is a personal operating system
 * for managing personal life data including finances, receipts, notes,
 * diary, tasks, shopping, activity, contacts and personal analytics.
 *
 * DO NOT remove or modify this copyright notice.
 */

package com.mylifeos.notifications

import android.content.Context
import org.json.JSONObject

object NotificationStore {
    private const val PREFERENCES = "mylifeos_notifications"
    private const val KEY = "schedules"

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

    fun all(context: Context): MutableList<JSONObject> {
        val raw = prefs(context).getString(KEY, null) ?: return mutableListOf()
        return try {
            val root = JSONObject(raw)
            val result = mutableListOf<JSONObject>()
            val keys = root.keys()
            while (keys.hasNext()) {
                result.add(root.getJSONObject(keys.next()))
            }
            result
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    fun save(context: Context, schedule: JSONObject) {
        val root = JSONObject()
        all(context).forEach { root.put(it.optString("id"), it) }
        root.put(schedule.optString("id"), schedule)
        prefs(context).edit().putString(KEY, root.toString()).apply()
    }

    fun remove(context: Context, id: Int) {
        val root = JSONObject()
        all(context).forEach { root.put(it.optString("id"), it) }
        root.remove(id.toString())
        prefs(context).edit().putString(KEY, root.toString()).apply()
    }

    fun get(context: Context, id: Int): JSONObject? =
        all(context).firstOrNull { it.optInt("id") == id }
}
