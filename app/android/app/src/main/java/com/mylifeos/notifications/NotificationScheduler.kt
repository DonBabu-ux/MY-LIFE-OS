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

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.mylifeos.MainActivity
import org.json.JSONObject
import java.util.Calendar

object NotificationScheduler {
    const val ACTION_SNOOZE = "com.mylifeos.SNOOZE"
    const val ACTION_DISMISS = "com.mylifeos.DISMISS"
    const val ACTION_OPEN = "com.mylifeos.OPEN"

    private fun openAppIntent(context: Context): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            action = ACTION_OPEN
        }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getActivity(context, 900001, intent, flags)
    }

    private fun actionIntent(context: Context, action: String, id: Int): PendingIntent {
        val intent = Intent(context, NotificationPublisherReceiver::class.java).apply {
            this.action = action
            putExtra("notification_id", id)
        }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getBroadcast(context, id + action.hashCode(), intent, flags)
    }

    fun schedule(context: Context, schedule: JSONObject): Boolean {
        NotificationChannels.createAll(context)

        val id = schedule.optInt("id")
        val fireAt = schedule.optLong("fireAt")
        val intent = Intent(context, NotificationPublisherReceiver::class.java).apply {
            putExtra("notification_id", id)
        }
        val pending = PendingIntent.getBroadcast(
            context,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val alarm = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        var exact = true
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarm.canScheduleExactAlarms()) {
                alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fireAt, pending)
                exact = false
            } else {
                alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fireAt, pending)
            }
        } catch (_: SecurityException) {
            alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fireAt, pending)
            exact = false
        }

        NotificationStore.save(context, schedule)
        return exact
    }

    fun cancel(context: Context, id: Int) {
        val intent = Intent(context, NotificationPublisherReceiver::class.java)
        val pending = PendingIntent.getBroadcast(
            context,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pending)
        NotificationStore.remove(context, id)
        NotificationManagerCompat.from(context).cancel(id)
    }

    fun cancelAll(context: Context) {
        NotificationStore.all(context).forEach { cancel(context, it.optInt("id")) }
    }

    fun show(context: Context, schedule: JSONObject) {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return

        val id = schedule.optInt("id")
        val channel = schedule.optString("channelId", NotificationChannels.TASKS)
        val builder = NotificationCompat.Builder(context, channel)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(schedule.optString("title", "MyLifeOS reminder"))
            .setContentText(schedule.optString("body", ""))
            .setStyle(
                NotificationCompat.BigTextStyle()
                    .bigText(schedule.optString("body", ""))
            )
            .setAutoCancel(true)
            .setContentIntent(openAppIntent(context))
            .addAction(
                android.R.drawable.ic_menu_edit,
                "Snooze",
                actionIntent(context, ACTION_SNOOZE, id),
            )
            .addAction(
                android.R.drawable.ic_menu_edit,
                "Open",
                actionIntent(context, ACTION_OPEN, id),
            )

        try {
            NotificationManagerCompat.from(context).notify(id, builder.build())
        } catch (_: SecurityException) {
            // POST_NOTIFICATIONS was denied or revoked.
        }
    }

    fun nextFireAt(schedule: JSONObject, fromMillis: Long): Long? {
        val rule = schedule.optString("repeatRule", "") ?: return null
        if (rule.isEmpty()) return null

        val calendar = Calendar.getInstance().apply { timeInMillis = fromMillis }
        when {
            rule == "daily" -> calendar.add(Calendar.DAY_OF_YEAR, 1)
            rule == "weekly" -> calendar.add(Calendar.WEEK_OF_YEAR, 1)
            rule == "monthly" -> calendar.add(Calendar.MONTH, 1)
            rule == "yearly" -> calendar.add(Calendar.YEAR, 1)
            rule.startsWith("every:") -> {
                val minutes = rule.removePrefix("every:").toLongOrNull() ?: return null
                calendar.timeInMillis += minutes * 60_000L
            }
            else -> return null
        }
        return calendar.timeInMillis
    }
}
