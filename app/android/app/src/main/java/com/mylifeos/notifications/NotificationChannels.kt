package com.mylifeos.notifications

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build

object NotificationChannels {
    const val TASKS = "task_reminders"
    const val CALENDAR = "calendar_reminders"
    const val FINANCE = "finance_reminders"
    const val SHOPPING = "shopping_reminders"
    const val DAILY = "daily_summaries"
    const val HABITS = "personal_habits"
    const val IMPORTANT = "important_alerts"

    private data class ChannelDef(val id: String, val name: String, val description: String)

    private val definitions = listOf(
        ChannelDef(TASKS, "Task reminders", "Local task and to-do reminders"),
        ChannelDef(CALENDAR, "Calendar reminders", "Local calendar and event reminders"),
        ChannelDef(FINANCE, "Financial reminders", "Local money and subscription reminders"),
        ChannelDef(SHOPPING, "Shopping reminders", "Local shopping list reminders"),
        ChannelDef(DAILY, "Daily summaries", "Local daily briefing and review"),
        ChannelDef(HABITS, "Personal habits", "Local habit and focus reminders"),
        ChannelDef(IMPORTANT, "Important alerts", "Local high-priority alerts")
    )

    fun createAll(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        definitions.forEach { def ->
            val existing = manager.getNotificationChannel(def.id)
            if (existing == null) {
                val channel = NotificationChannel(def.id, def.name, NotificationManager.IMPORTANCE_DEFAULT)
                channel.description = def.description
                channel.enableVibration(true)
                manager.createNotificationChannel(channel)
            }
        }
    }
}
