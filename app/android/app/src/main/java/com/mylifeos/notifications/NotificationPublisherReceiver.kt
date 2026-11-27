package com.mylifeos.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONObject

class NotificationPublisherReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        NotificationChannels.createAll(context)
        val id = intent.getIntExtra("notification_id", -1)
        if (id < 0) return

        when (intent.action) {
            NotificationScheduler.ACTION_DISMISS -> {
                NotificationScheduler.cancel(context, id)
                return
            }
            NotificationScheduler.ACTION_SNOOZE -> {
                val schedule = NotificationStore.get(context, id) ?: return
                val snoozed = JSONObject(schedule.toString()).apply {
                    put("fireAt", System.currentTimeMillis() + 10 * 60_000L)
                    put("title", "Snoozed: ${schedule.optString("title", "")}")
                }
                NotificationScheduler.schedule(context, snoozed)
                return
            }
            NotificationScheduler.ACTION_OPEN -> {
                val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
                launch?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                if (launch != null) context.startActivity(launch)
                return
            }
        }

        val schedule = NotificationStore.get(context, id) ?: JSONObject().apply {
            put("id", id)
            put("title", "MyLifeOS reminder")
            put("body", "")
            put("channelId", NotificationChannels.TASKS)
        }

        NotificationScheduler.show(context, schedule)

        val next = NotificationScheduler.nextFireAt(schedule, System.currentTimeMillis())
        if (next != null) {
            val recurring = JSONObject(schedule.toString()).apply { put("fireAt", next) }
            NotificationScheduler.schedule(context, recurring)
        } else {
            NotificationStore.remove(context, id)
        }
    }
}
