package com.mylifeos.ota

import android.content.Intent
import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URL

class OtaModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    companion object {
        const val NAME = "OtaModule"
        const val RUNTIME_VERSION = "android-native-4"

        private const val RELEASE_BASE_URL =
            "https://github.com/DonBabu-ux/MY-LIFE-OS/releases/download/v0.1.0-release/"
        private const val MANIFEST_URL = RELEASE_BASE_URL + "ota-manifest.json"
        private const val MAX_MANIFEST_BYTES = 64 * 1024
        private const val MAX_BUNDLE_BYTES = 64L * 1024 * 1024
        private const val BUFFER_SIZE = 16 * 1024
        private val SHA256_REGEX = Regex("^[0-9a-f]{64}$")
        private val BUNDLE_NAME_REGEX = Regex("^[A-Za-z0-9._-]{1,128}$")
    }

    private val appContext get() = reactApplicationContext.applicationContext

    override fun getName(): String = NAME

    @ReactMethod
    fun getState(promise: Promise) {
        promise.resolve(makeState())
    }

    @ReactMethod
    fun checkForUpdate(promise: Promise) {
        runAsync(promise) {
            val manifest = fetchManifest()
            val applied = validMetadata(OtaPaths.APPLIED_KEY, OtaPaths.appliedBundle(appContext))
            val staged = validMetadata(OtaPaths.STAGED_KEY, OtaPaths.stagedBundle(appContext))
            val kind = when {
                matches(applied, manifest) -> "no_update"
                matches(staged, manifest) -> "already_staged"
                else -> "update_available"
            }
            makeState(kind, manifest)
        }
    }

    @ReactMethod
    fun downloadUpdate(promise: Promise) {
        runAsync(promise) {
            val manifest = fetchManifest()
            val applied = validMetadata(OtaPaths.APPLIED_KEY, OtaPaths.appliedBundle(appContext))
            val staged = validMetadata(OtaPaths.STAGED_KEY, OtaPaths.stagedBundle(appContext))

            when {
                matches(applied, manifest) -> makeState("no_update", manifest)
                matches(staged, manifest) -> makeState("already_staged", manifest)
                else -> {
                    val pending = OtaPaths.pendingBundle(appContext)
                    try {
                        downloadBundle(manifest, pending)
                    } catch (error: Exception) {
                        pending.delete()
                        throw error
                    }

                    val metadata = OtaMetadata(manifest.version, manifest.sha256, manifest.size)
                    if (!OtaStorage.isValid(pending, metadata)) {
                        pending.delete()
                        throw SecurityException("OTA bundle failed integrity verification")
                    }

                    val stagedFile = OtaPaths.stagedBundle(appContext)
                    stagedFile.parentFile?.mkdirs()
                    if (stagedFile.exists() && !stagedFile.delete()) {
                        pending.delete()
                        throw IOException("Could not replace the staged OTA bundle")
                    }
                    if (!pending.renameTo(stagedFile)) {
                        pending.delete()
                        throw IOException("Could not stage the OTA bundle")
                    }
                    OtaStorage.write(appContext, OtaPaths.STAGED_KEY, metadata)
                    makeState("staged", manifest)
                }
            }
        }
    }

    @ReactMethod
    fun applyUpdate(promise: Promise) {
        runAsync(promise) {
            val stagedFile = OtaPaths.stagedBundle(appContext)
            val appliedFile = OtaPaths.appliedBundle(appContext)
            val stagedMetadata = validMetadata(OtaPaths.STAGED_KEY, stagedFile)
                ?: throw IllegalStateException("No verified OTA bundle is staged")
            val previousMetadata = validMetadata(OtaPaths.APPLIED_KEY, appliedFile)
            val backupFile = File(appliedFile.parentFile, "index.android.bundle.backup")
            backupFile.delete()

            var swapped = false
            try {
                appliedFile.parentFile?.mkdirs()
                if (appliedFile.exists() && !appliedFile.renameTo(backupFile)) {
                    throw IOException("Could not back up the installed JS bundle")
                }
                if (!stagedFile.renameTo(appliedFile)) {
                    throw IOException("Could not activate the staged JS bundle")
                }
                swapped = true
                OtaStorage.write(
                appContext,
                OtaPaths.APPLIED_KEY,
                OtaMetadata(stagedMetadata.version, stagedMetadata.sha256, stagedMetadata.size),
            )
                OtaStorage.clear(appContext, OtaPaths.STAGED_KEY)
                backupFile.delete()
                Arguments.createMap().apply {
                    putString("kind", "applied")
                    putString("version", stagedMetadata.version)
                }
            } catch (error: Exception) {
                if (swapped) {
                    appliedFile.renameTo(stagedFile)
                    if (backupFile.exists()) backupFile.renameTo(appliedFile)
                    if (previousMetadata != null) {
                        OtaStorage.write(appContext, OtaPaths.APPLIED_KEY, previousMetadata)
                    } else {
                        OtaStorage.clear(appContext, OtaPaths.APPLIED_KEY)
                    }
                    OtaStorage.write(appContext, OtaPaths.STAGED_KEY, stagedMetadata)
                }
                throw error
            }
        }
    }

    @ReactMethod
    fun discardStagedUpdate(promise: Promise) {
        runAsync(promise) {
            OtaStorage.clear(appContext, OtaPaths.STAGED_KEY)
            OtaPaths.stagedBundle(appContext).delete()
            makeState("discarded")
        }
    }

    @ReactMethod
    fun restart() {
        reactApplicationContext.runOnUiQueueThread {
            val launchIntent = appContext.packageManager.getLaunchIntentForPackage(appContext.packageName)
                ?: return@runOnUiQueueThread
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            appContext.startActivity(launchIntent)
            Handler(Looper.getMainLooper()).postDelayed({
                android.os.Process.killProcess(android.os.Process.myPid())
            }, 200)
        }
    }

    private fun runAsync(promise: Promise, block: () -> WritableMap) {
        Thread {
            try {
                resolveOnUi(promise, block())
            } catch (error: Exception) {
                rejectOnUi(promise, error)
            }
        }.start()
    }

    private fun fetchManifest(): OtaManifest {
        val connection = openConnection("$MANIFEST_URL?ts=${System.currentTimeMillis()}")
        try {
            connection.requestMethod = "GET"
            connection.connectTimeout = 10_000
            connection.readTimeout = 20_000
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("Cache-Control", "no-cache")
            val code = connection.responseCode
            if (code !in 200..299) throw IOException("OTA manifest request failed (HTTP $code)")
            val bytes = connection.inputStream.use { it.readBytes() }
            if (bytes.isEmpty() || bytes.size > MAX_MANIFEST_BYTES) {
                throw IOException("OTA manifest has an invalid size")
            }
            return parseManifest(String(bytes, Charsets.UTF_8))
        } finally {
            connection.disconnect()
        }
    }

    private fun downloadBundle(manifest: OtaManifest, destination: File) {
        val connection = openConnection(manifest.assetUrl)
        destination.parentFile?.mkdirs()
        var written = 0L
        try {
            connection.requestMethod = "GET"
            connection.connectTimeout = 10_000
            connection.readTimeout = 30_000
            connection.setRequestProperty("Accept", "application/octet-stream")
            connection.setRequestProperty("Cache-Control", "no-cache")
            val code = connection.responseCode
            if (code !in 200..299) throw IOException("OTA bundle request failed (HTTP $code)")

            FileOutputStream(destination, false).use { output ->
                connection.inputStream.use { input ->
                    val buffer = ByteArray(BUFFER_SIZE)
                    while (true) {
                        val read = input.read(buffer)
                        if (read <= 0) break
                        written += read
                        if (written > manifest.size) throw IOException("OTA bundle is larger than declared")
                        output.write(buffer, 0, read)
                    }
                    output.flush()
                }
            }
            if (written != manifest.size) throw IOException("OTA bundle is smaller than declared")
        } finally {
            connection.disconnect()
        }
    }

    private fun openConnection(urlString: String): HttpURLConnection {
        val url = URL(urlString)
        require(url.protocol.equals("https", ignoreCase = true)) { "OTA URLs must use HTTPS" }
        return url.openConnection() as HttpURLConnection
    }

    private fun parseManifest(raw: String): OtaManifest {
        val json = org.json.JSONObject(raw)
        if (json.optInt("schemaVersion", -1) != 1) {
            throw IllegalArgumentException("Unsupported OTA manifest schema")
        }
        if (json.optString("runtimeVersion") != RUNTIME_VERSION) {
            throw IllegalArgumentException("OTA bundle is not compatible with this native build")
        }

        val version = json.optString("version").trim()
        val sha256 = json.optString("sha256").trim().lowercase()
        val size = json.optLong("size", -1)
        val bundleName = json.optString("bundleName").trim()

        if (version.isEmpty() || version.length > 128) {
            throw IllegalArgumentException("OTA manifest has an invalid version")
        }
        if (!SHA256_REGEX.matches(sha256)) {
            throw IllegalArgumentException("OTA manifest has an invalid checksum")
        }
        if (size <= 0 || size > MAX_BUNDLE_BYTES) {
            throw IllegalArgumentException("OTA manifest has an invalid bundle size")
        }
        if (!BUNDLE_NAME_REGEX.matches(bundleName) || bundleName.contains("..")) {
            throw IllegalArgumentException("OTA manifest has an invalid bundle name")
        }

        return OtaManifest(version, sha256, size, bundleName)
    }

    private data class OtaManifest(
        val version: String,
        val sha256: String,
        val size: Long,
        val bundleName: String,
    ) {
        val assetUrl: String get() = RELEASE_BASE_URL + bundleName + "?v=" + version
    }

    private fun validMetadata(key: String, file: File): OtaMetadata? {
        val metadata = OtaStorage.read(appContext, key) ?: return null
        if (!OtaStorage.isValid(file, metadata)) {
            OtaStorage.clear(appContext, key)
            file.delete()
            return null
        }
        return metadata
    }

    private fun matches(metadata: OtaMetadata?, manifest: OtaManifest): Boolean =
        metadata?.version == manifest.version && metadata.sha256 == manifest.sha256

    private fun makeState(kind: String = "state", manifest: OtaManifest? = null): WritableMap {
        val applied = validMetadata(OtaPaths.APPLIED_KEY, OtaPaths.appliedBundle(appContext))
        val staged = validMetadata(OtaPaths.STAGED_KEY, OtaPaths.stagedBundle(appContext))
        return Arguments.createMap().apply {
            putString("kind", kind)
            putBoolean("available", true)
            putString("runtimeVersion", RUNTIME_VERSION)
            putString("appliedVersion", applied?.version)
            putString("stagedVersion", staged?.version)
            putString("updateVersion", manifest?.version)
            putInt("updateSize", manifest?.size?.toInt() ?: 0)
        }
    }

    private fun resolveOnUi(promise: Promise, value: WritableMap) {
        reactApplicationContext.runOnUiQueueThread { promise.resolve(value) }
    }

    private fun rejectOnUi(promise: Promise, error: Exception) {
        val code = when (error) {
            is SecurityException -> "OTA_SECURITY"
            is IllegalStateException -> "OTA_STATE"
            is SocketTimeoutException -> "OTA_TIMEOUT"
            is IOException -> "OTA_NETWORK"
            else -> "OTA_FAILED"
        }
        reactApplicationContext.runOnUiQueueThread {
            promise.reject(code, error.message ?: "OTA operation failed", error)
        }
    }
}
