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
import java.io.File
import java.io.FileInputStream
import java.security.MessageDigest
import org.json.JSONObject

object OtaPaths {
    const val APPLIED_KEY = "applied_metadata"
    const val STAGED_KEY = "staged_metadata"

    fun root(context: Context): File = File(context.filesDir, "ota")

    fun appliedBundle(context: Context): File = File(root(context), "applied/index.android.bundle")

    fun stagedBundle(context: Context): File = File(root(context), "staged/index.android.bundle")

    fun pendingBundle(context: Context): File = File(root(context), "pending/index.android.bundle.part")
}

data class OtaMetadata(
    val version: String,
    val sha256: String,
    val size: Long,
) {
    fun toJson(): String {
        return JSONObject()
            .put("version", version)
            .put("sha256", sha256)
            .put("size", size)
            .toString()
    }
}

object OtaStorage {
    private const val PREFS_NAME = "mylifeos_ota"
    private const val BUFFER_SIZE = 16 * 1024

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun read(context: Context, key: String): OtaMetadata? {
        return try {
            val raw = prefs(context).getString(key, null) ?: return null
            val json = JSONObject(raw)
            val version = json.optString("version")
            val sha256 = json.optString("sha256").lowercase()
            val size = json.optLong("size", -1)
            if (version.isBlank() || version.length > 128 || sha256.length != 64 || size <= 0) {
                null
            } else {
                OtaMetadata(version, sha256, size)
            }
        } catch (_: Exception) {
            null
        }
    }

    fun write(context: Context, key: String, metadata: OtaMetadata) {
        val written = prefs(context).edit().putString(key, metadata.toJson()).commit()
        if (!written) throw IllegalStateException("Could not persist OTA metadata")
    }

    fun clear(context: Context, key: String) {
        prefs(context).edit().remove(key).commit()
    }

    fun sha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(BUFFER_SIZE)
        FileInputStream(file).use { input ->
            while (true) {
                val read = input.read(buffer)
                if (read <= 0) break
                digest.update(buffer, 0, read)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it.toInt() and 0xff) }
    }

    fun isValid(file: File, metadata: OtaMetadata): Boolean =
        file.exists() && file.isFile && file.length() == metadata.size && sha256(file) == metadata.sha256
}
