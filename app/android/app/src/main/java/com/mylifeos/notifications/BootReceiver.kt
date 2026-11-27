package com.mylifeos.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONObject

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED &&
            intent.action != Intent.ACTION_MY_PACKAGE_REPLACED &&
            intent.action != "android.intent.action.TIME_SET" &&
            intent.action != "android.intent.action.TIMEZONE_CHANGED"
        ) return

        NotificationChannels.createAll(context)
        val now = System.currentTimeMillis()
        NotificationStore.all(context).forEach { stored ->
            val schedule = JSONObject(stored.toString())
            var fireAt = schedule.optLong("fireAt")
            if (fireAt <= now) {
                val next = NotificationScheduler.nextFireAt(schedule, now)
                if (next != null) {
                    fireAt = next
                    schedule.put("fireAt", fireAt)
                } else {
                    fireAt = now + 60_000L
                    schedule.put("fireAt", fireAt)
                }
            }
            NotificationScheduler.schedule(context, schedule)
        }
    }
}
