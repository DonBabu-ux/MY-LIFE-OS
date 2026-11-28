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

package com.mylifeos.ota

import android.content.Context

object OtaBundleLoader {
    /**
     * Returns a verified downloaded JS bundle for release builds, or null so React Native
     * falls back to the bundle embedded in the APK. Invalid downloads are discarded and
     * never executed.
     */
    fun resolve(context: Context): String? {
        val metadata = OtaStorage.read(context, OtaPaths.APPLIED_KEY) ?: return null
        val bundle = OtaPaths.appliedBundle(context)
        if (!OtaStorage.isValid(bundle, metadata)) {
            OtaStorage.clear(context, OtaPaths.APPLIED_KEY)
            bundle.delete()
            return null
        }
        return bundle.absolutePath
    }
}
