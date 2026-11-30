/*
 * MyLifeOS — M.Y.O.S. Caller ID screening service.
 * Copyright (c) 2026 Don Babu. DO NOT remove this notice.
 *
 * Android CallScreeningService may only silence or block calls using rules
 * the user explicitly configured on this device. It cannot display a caller
 * name, cannot access any third-party identity database, and never blocks a
 * number from a single community report.
 */
package com.mylifeos.caller

import android.app.role.RoleManager
import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService
import androidx.annotation.RequiresApi

@RequiresApi(Build.VERSION_CODES.Q)
class CallerScreeningService : CallScreeningService() {

    override fun onScreenCall(callDetails: Call.Details) {
        val prefs = applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val response = CallResponse.Builder()
        val number = callDetails.handle?.schemeSpecificPart?.takeIf { it.isNotBlank() }

        if (prefs.getBoolean(KEY_ENABLED, false) && number != null) {
            val blocked = prefs.getStringSet(KEY_BLOCKED, emptySet()).orEmpty()
            val silenced = prefs.getStringSet(KEY_SILENCED, emptySet()).orEmpty()

            when {
                blocked.contains(number) -> {
                    response.setDisallowCall(true)
                    response.setRejectCall(true)
                }
                silenced.contains(number) -> response.setSilenceCall(true)
            }
        }

        respondToCall(callDetails, response.build())
    }

    companion object {
        const val PREFS = "myos_caller_screening"
        const val KEY_ENABLED = "enabled"
        const val KEY_BLOCKED = "blocked"
        const val KEY_SILENCED = "silenced"
        const val SCREENING_ROLE = RoleManager.ROLE_CALL_SCREENING

        fun prefs(context: Context): SharedPreferences =
            context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    }
}
