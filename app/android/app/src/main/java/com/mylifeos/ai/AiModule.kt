/*
 * MyLifeOS — Centralized native AI module.
 * All heavy inference runs off the JS thread and off React components.
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */
package com.mylifeos.ai

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.MediaPlayer
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.BatteryManager
import android.os.PowerManager
import android.os.StatFs
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Content
import com.google.ai.edge.litertlm.Conversation
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.Message
import com.google.ai.edge.litertlm.MessageCallback
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import dev.ffmpegkit.whisper.Whisper
import dev.ffmpegkit.whisper.WhisperConfig
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicReference

class AiModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  companion object {
    private const val REQUEST_SCAN = 9021
    var instance: AiModule? = null
      private set
  }

  private val executor = Executors.newFixedThreadPool(2)
  private val scope = CoroutineScope(Dispatchers.Default)
  private var engine: Engine? = null
  private val conversations = mutableMapOf<String, Conversation>()
  private val latches = mutableMapOf<String, CountDownLatch>()
  private val asrJobs = mutableMapOf<String, Job>()
  private val cancelledJobs = ConcurrentHashMap.newKeySet<String>()
  private var pendingScan: Promise? = null
  private var pendingStop: Promise? = null
  private var player: MediaPlayer? = null
  private var receiverRegistered = false

  private val receiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      when (intent.action) {
        RecordingService.ACTION_LEVEL -> emit(
          "AiRecordingLevel",
          mapOf(
            "recordingId" to (intent.getStringExtra("recordingId") ?: ""),
            "amplitude" to intent.getIntExtra("amplitude", 0),
          ),
        )
        RecordingService.ACTION_STOPPED -> {
          val result = Arguments.createMap().apply {
            putString("recordingId", intent.getStringExtra("recordingId") ?: "")
            putString("path", intent.getStringExtra("path") ?: "")
            putDouble("durationMs", (intent.getLongExtra("durationMs", 0L)).toDouble())
            putDouble("sizeBytes", (intent.getLongExtra("sizeBytes", 0L)).toDouble())
            putString("status", intent.getStringExtra("status") ?: "stopped")
          }
          pendingStop?.resolve(result)
          pendingStop = null
          emit("AiRecordingStopped", mapOf("recordingId" to intent.getStringExtra("recordingId")))
        }
        "com.mylifeos.ai.recording.PLAYBACK_FINISHED" ->
          emit("AiPlaybackFinished", emptyMap<String, Any>())
      }
    }
  }

  init {
    instance = this
    val filter = IntentFilter().apply {
      addAction(RecordingService.ACTION_LEVEL)
      addAction(RecordingService.ACTION_STOPPED)
      addAction("com.mylifeos.ai.recording.PLAYBACK_FINISHED")
    }
    reactContext.registerReceiver(receiver, filter)
    receiverRegistered = true
  }

  override fun getName(): String = "AiModule"

  override fun onCatalystInstanceDestroy() {
    if (receiverRegistered) {
      try { reactContext.unregisterReceiver(receiver) } catch (_: Exception) { }
      receiverRegistered = false
    }
    try { engine?.close() } catch (_: Exception) { }
    engine = null
    stopPlayer()
    executor.shutdownNow()
    super.onCatalystInstanceDestroy()
  }

  private fun emit(name: String, values: Map<String, Any?>) {
    val map = Arguments.createMap()
    values.forEach { (key, value) ->
      when (value) {
        null -> map.putNull(key)
        is String -> map.putString(key, value)
        is Int -> map.putInt(key, value)
        is Double -> map.putDouble(key, value)
        is Long -> map.putDouble(key, value.toDouble())
        is Boolean -> map.putBoolean(key, value)
        else -> map.putString(key, value.toString())
      }
    }
    reactContext.emitDeviceEvent(name, map)
  }

  private fun hasClass(name: String): Boolean = try {
    Class.forName(name)
    true
  } catch (_: Throwable) {
    false
  }

  private fun capability(available: Boolean, reason: String, version: String? = null): WritableMap =
      Arguments.createMap().apply {
        putBoolean("available", available)
        if (!available) putString("reason", reason)
        version?.let { putString("runtimeVersion", it) }
      }

  private fun WritableMap.putNullableDouble(key: String, value: Double?) {
    if (value == null) putNull(key) else putDouble(key, value)
  }

  private fun WritableMap.putNullableBoolean(key: String, value: Boolean?) {
    if (value == null) putNull(key) else putBoolean(key, value)
  }

  @ReactMethod
  fun getCapabilities(promise: Promise) {
    val result = Arguments.createMap().apply {
      putMap(
        "llm",
        capability(
          hasClass("com.google.ai.edge.litertlm.Engine"),
          "LiteRT-LM runtime is not present in this build",
          "litertlm-android:0.19.1",
        ),
      )
      putMap(
        "asr",
        capability(
          hasClass("dev.ffmpegkit.whisper.Whisper"),
          "whisper.cpp AAR is not present in this build",
          "whisper-android:1.0.0",
        ),
      )
      putMap(
        "recorder",
        capability(
          hasClass("com.mylifeos.ai.RecordingService"),
          "Native foreground recording service is not available",
          "android-foreground-recorder",
        ),
      )
      putMap("liveAsr", capability(false, "sherpa-onnx has not been benchmarked against Whisper yet"))
      putMap(
        "ocr",
        capability(hasClass("com.google.mlkit.vision.text.TextRecognition"), "ML Kit OCR is unavailable"),
      )
      putMap(
        "scanner",
        capability(
          hasClass("com.google.mlkit.vision.documentscanner.GmsDocumentScanning"),
          "ML Kit scanner is unavailable",
        ),
      )
      putMap("pdf", capability(hasClass("android.graphics.pdf.PdfDocument"), "PDF engine is unavailable"))
      putMap("cloud", capability(false, "No cloud provider is authorized in this build"))
    }
    promise.resolve(result)
  }

  @ReactMethod
  fun getStorageInfo(promise: Promise) {
    val stat = StatFs(reactContext.filesDir.path)
    val available = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.JELLY_BEAN_MR2) stat.availableBytes else stat.availableBlocks.toLong() * stat.blockSize.toLong()
    val total = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.JELLY_BEAN_MR2) stat.totalBytes else stat.blockCount.toLong() * stat.blockSize.toLong()
    promise.resolve(Arguments.createMap().apply {
      putDouble("availableBytes", available.toDouble())
      putDouble("totalBytes", total.toDouble())
    })
  }

  /** Lightweight device state used by JS to defer expensive on-device work. */
  @ReactMethod
  fun getDeviceStatus(promise: Promise) {
    try {
      val stat = StatFs(reactContext.filesDir.path)
      val available = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.JELLY_BEAN_MR2)
        stat.availableBytes else stat.availableBlocks.toLong() * stat.blockSize.toLong()
      val total = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.JELLY_BEAN_MR2)
        stat.totalBytes else stat.blockCount.toLong() * stat.blockSize.toLong()

      val powerManager = reactContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
      val batteryIntent = reactContext.registerReceiver(
        null,
        IntentFilter(Intent.ACTION_BATTERY_CHANGED),
      )
      val level = batteryIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)?.takeIf { it >= 0 }
      val scale = batteryIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100)?.takeIf { it > 0 }
      val batteryLevel = if (level != null && scale != null) (level * 100) / scale else null
      val plugged = batteryIntent?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0
      val thermalStatus = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q)
        powerManager?.currentThermalStatus?.toDouble() else null

      promise.resolve(Arguments.createMap().apply {
        putDouble("availableBytes", available.toDouble())
        putDouble("totalBytes", total.toDouble())
        putNullableDouble("batteryLevel", batteryLevel?.toDouble())
        putNullableBoolean("isCharging", if (batteryIntent == null) null else plugged != 0)
        putNullableBoolean("lowPowerMode", powerManager?.isPowerSaveMode)
        putNullableDouble("thermalStatus", thermalStatus)
      })
    } catch (error: Exception) {
      promise.reject("DEVICE_STATUS_FAILED", error.message)
    }
  }

  private fun downloadPreferences() =
    reactContext.getSharedPreferences("myoffice_downloads", Context.MODE_PRIVATE)

  private fun mobileDownloadsAllowed(): Boolean =
    downloadPreferences().getBoolean("allow_mobile_downloads", false)

  private fun onUnmeteredNetwork(): Boolean {
    val manager = reactContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
    val network = manager.activeNetwork ?: return false
    val capabilities = manager.getNetworkCapabilities(network) ?: return false
    return capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
      capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
  }

  @ReactMethod
  fun setAllowMobileDownloads(allowed: Boolean, promise: Promise) {
    downloadPreferences().edit().putBoolean("allow_mobile_downloads", allowed).apply()
    promise.resolve(allowed)
  }

  @ReactMethod
  fun getAllowMobileDownloads(promise: Promise) {
    promise.resolve(mobileDownloadsAllowed())
  }

  @ReactMethod
  fun downloadModel(
      jobId: String,
      modelId: String,
      sourceUrl: String,
      targetPath: String,
      expectedSha256: String,
      expectedSize: Double,
      promise: Promise,
  ) {
    executor.execute {
      try {
        if (cancelledJobs.contains(jobId)) throw InterruptedException("Download cancelled")
        if (!mobileDownloadsAllowed() && !onUnmeteredNetwork()) {
          throw IllegalStateException("Model downloads use Wi-Fi by default. Enable mobile data in Model Manager to override.")
        }
        val destination = File(targetPath)
        destination.parentFile?.mkdirs()
        val partial = File("$targetPath.part")
        var start = if (partial.exists()) partial.length() else 0L
        val url = URL(sourceUrl)
        if (url.protocol != "https") throw IllegalArgumentException("Only HTTPS model sources are allowed")
        val connection = url.openConnection() as HttpURLConnection
        connection.connectTimeout = 20_000
        connection.readTimeout = 60_000
        connection.instanceFollowRedirects = true
        if (start > 0) connection.setRequestProperty("Range", "bytes=$start-")
        connection.connect()
        val code = connection.responseCode
        if (code !in 200..299) throw IllegalStateException("Download failed with HTTP $code")
        // A server is allowed to ignore Range. Restart rather than append a
        // full body to a partial file, which would produce a corrupt model.
        if (code == 200 && start > 0) {
          partial.writeBytes(ByteArray(0))
          start = 0
        }
        val contentLength = connection.contentLength.toLong()
        val total = if (code == 206 && contentLength > 0) start + contentLength else contentLength
        var copied = start
        connection.inputStream.use { input ->
          FileOutputStream(partial, true).use { output ->
            val buffer = ByteArray(64 * 1024)
            var read: Int
            while (input.read(buffer).also { read = it } != -1) {
              if (cancelledJobs.contains(jobId)) throw InterruptedException("Download cancelled")
              output.write(buffer, 0, read)
              copied += read
              val progress = if (total > 0) ((copied * 100) / total).toInt().coerceIn(0, 99) else 0
              emit("AiProgress", mapOf("jobId" to jobId, "progress" to progress))
            }
          }
        }
        connection.disconnect()
        if (expectedSize > 0 && partial.length() != expectedSize.toLong()) {
          partial.delete()
          throw IllegalStateException("Downloaded size does not match the published model size")
        }
        val digest = MessageDigest.getInstance("SHA-256")
        FileInputStreamCompat.update(digest, partial)
        val checksum = digest.digest().joinToString("") { "%02x".format(it) }
        if (expectedSha256.isNotBlank() && !checksum.equals(expectedSha256, ignoreCase = true)) {
          partial.delete()
          throw IllegalStateException("Model checksum mismatch")
        }
        if (!partial.renameTo(destination)) {
          partial.copyTo(destination, overwrite = true)
          partial.delete()
        }
        emit("AiProgress", mapOf("jobId" to jobId, "progress" to 100))
        cancelledJobs.remove(jobId)
        promise.resolve(Arguments.createMap().apply {
          putString("path", destination.absolutePath)
          putDouble("size", destination.length().toDouble())
          putString("checksum", checksum)
        })
      } catch (error: Exception) {
        cancelledJobs.remove(jobId)
        promise.reject("MODEL_DOWNLOAD_FAILED", error.message)
      }
    }
  }

  private object FileInputStreamCompat {
    fun update(digest: MessageDigest, file: File) {
      java.io.FileInputStream(file).use { stream ->
        val buffer = ByteArray(64 * 1024)
        var read: Int
        while (stream.read(buffer).also { read = it } != -1) digest.update(buffer, 0, read)
      }
    }
  }

  @ReactMethod
  fun deleteModel(path: String, promise: Promise) {
    executor.execute {
      try {
        val file = File(path)
        val parent = file.parentFile
        val deleted = if (file.exists()) file.delete() else true
        parent?.listFiles()?.forEach { it.delete() }
        parent?.delete()
        promise.resolve(deleted)
      } catch (error: Exception) {
        promise.reject("MODEL_DELETE_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun loadModel(modelId: String, path: String, backend: String, promise: Promise) {
    executor.execute {
      try {
        if (!File(path).exists()) throw IllegalArgumentException("Model file does not exist")
        try { engine?.close() } catch (_: Exception) { }
        engine = null
        fun cpuConfig() = EngineConfig(
          path, Backend.CPU(), Backend.CPU(), Backend.CPU(), null, null, reactContext.cacheDir.path
        )

        val preferGpu = backend.equals("GPU", ignoreCase = true)
        var next: Engine? = null
        try {
          val config = if (preferGpu) {
            try {
              EngineConfig(path, Backend.GPU(), Backend.GPU(), Backend.GPU(), null, null, reactContext.cacheDir.path)
            } catch (_: Exception) {
              cpuConfig()
            }
          } else {
            cpuConfig()
          }
          next = Engine(config)
          next.initialize()
        } catch (error: Exception) {
          if (!preferGpu) throw error
          try { next?.close() } catch (_: Exception) { }
          next = Engine(cpuConfig())
          next.initialize()
        }
        engine = next
        promise.resolve(true)
      } catch (error: Exception) {
        promise.reject("LLM_LOAD_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun unloadModel(promise: Promise) {
    executor.execute {
      try {
        conversations.values.forEach { try { it.close() } catch (_: Exception) { } }
        conversations.clear()
        engine?.close()
        engine = null
        promise.resolve(true)
      } catch (error: Exception) {
        promise.reject("LLM_UNLOAD_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun generateText(jobId: String, prompt: String, options: ReadableMap, promise: Promise) {
    executor.execute {
      val current = engine
      if (current == null) {
        promise.reject("LLM_NOT_LOADED", "Load a model before generating text")
        return@execute
      }
      val output = StringBuilder()
      val failure = AtomicReference<Throwable?>(null)
      val latch = CountDownLatch(1)
      var conversation: Conversation? = null
      try {
        conversation = current.createConversation()
        conversations[jobId] = conversation
        latches[jobId] = latch
        conversation.sendMessageAsync(prompt, object : MessageCallback {
          override fun onMessage(message: Message) {
            val token = message.contents.contents
              .filterIsInstance<Content.Text>()
              .joinToString("") { it.text }
            if (token.isNotEmpty()) {
              output.append(token)
              emit("AiTextToken", mapOf("jobId" to jobId, "token" to token))
            }
          }

          override fun onDone() {
            latch.countDown()
          }

          override fun onError(throwable: Throwable) {
            failure.set(throwable)
            latch.countDown()
          }
        })
        latch.await()
        val wasCancelled = cancelledJobs.remove(jobId)
        conversations.remove(jobId)
        latches.remove(jobId)
        try { conversation.close() } catch (_: Exception) { }
        when {
          wasCancelled -> promise.reject("LLM_CANCELLED", "Text generation was cancelled")
          failure.get() != null -> promise.reject("LLM_GENERATION_FAILED", failure.get()?.message)
          else -> promise.resolve(output.toString())
        }
      } catch (error: Exception) {
        conversations.remove(jobId)
        latches.remove(jobId)
        try { conversation?.close() } catch (_: Exception) { }
        promise.reject("LLM_GENERATION_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun transcribe(jobId: String, path: String, options: ReadableMap, promise: Promise) {
    val modelPath = options.getString("modelPath") ?: ""
    if (modelPath.isBlank()) {
      promise.reject("ASR_MODEL_MISSING", "Install a Whisper model before transcribing")
      return
    }
    val language = options.getString("language")?.takeIf { it.isNotBlank() }
    val job = scope.launch {
      var model: dev.ffmpegkit.whisper.WhisperModel? = null
      try {
        emit("AiProgress", mapOf("jobId" to jobId, "progress" to 0))
        model = Whisper.loadModel(reactContext, modelPath)
        val result = Whisper.transcribe(model, path, WhisperConfig(language = language ?: "auto"))
        val segments = Arguments.createArray()
        result.segments.forEach { segment ->
          segments.pushMap(Arguments.createMap().apply {
            putDouble("startMs", segment.startMs.toDouble())
            putDouble("endMs", segment.endMs.toDouble())
            putString("text", segment.text)
          })
        }
        val output = Arguments.createMap().apply {
          putString("text", result.text)
          putArray("segments", segments)
          putString("language", language ?: "auto")
          putString("engine", "whisper.cpp")
        }
        emit("AiProgress", mapOf("jobId" to jobId, "progress" to 100))
        promise.resolve(output)
      } catch (error: Exception) {
        promise.reject("ASR_FAILED", error.message)
      } finally {
        model?.let { try { Whisper.releaseModel(it) } catch (_: Exception) { } }
        asrJobs.remove(jobId)
      }
    }
    asrJobs[jobId] = job
  }

  @ReactMethod
  fun cancel(jobId: String, promise: Promise) {
    try {
      cancelledJobs.add(jobId)
      conversations.remove(jobId)?.let { conversation ->
        try { conversation.cancelProcess() } catch (_: Exception) { }
        try { conversation.close() } catch (_: Exception) { }
      }
      latches.remove(jobId)?.countDown()
      asrJobs.remove(jobId)?.cancel()
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("CANCEL_FAILED", error.message)
    }
  }

  @ReactMethod
  fun scanDocument(options: ReadableMap, promise: Promise) {
    val activity = currentActivity
    if (activity == null || !hasClass("com.google.mlkit.vision.documentscanner.GmsDocumentScanning")) {
      promise.reject("SCANNER_UNAVAILABLE", "ML Kit document scanner is not available")
      return
    }
    pendingScan = promise
    try {
      val config = GmsDocumentScannerOptions.Builder()
        .setGalleryImportAllowed(!options.hasKey("galleryImport") || options.getBoolean("galleryImport"))
        .setPageLimit(if (options.hasKey("pageLimit")) options.getInt("pageLimit") else 10)
        .setResultFormats(
          GmsDocumentScannerOptions.RESULT_FORMAT_JPEG,
          GmsDocumentScannerOptions.RESULT_FORMAT_PDF,
        )
        .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
        .build()
      GmsDocumentScanning.getClient(config).getStartScanIntent(activity)
        .addOnSuccessListener { sender ->
          try {
            @Suppress("DEPRECATION")
            activity.startIntentSenderForResult(sender, REQUEST_SCAN, null, 0, 0, 0)
          } catch (error: Exception) {
            pendingScan = null
            promise.reject("SCANNER_FAILED", error.message)
          }
        }
        .addOnFailureListener { error ->
          pendingScan = null
          promise.reject("SCANNER_FAILED", error.message)
        }
    } catch (error: Exception) {
      pendingScan = null
      promise.reject("SCANNER_FAILED", error.message)
    }
  }

  fun handleScanResult(requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode != REQUEST_SCAN) return
    val promise = pendingScan ?: return
    pendingScan = null
    if (resultCode != Activity.RESULT_OK || data == null) {
      promise.reject("SCANNER_CANCELLED", "Document scan was cancelled")
      return
    }
    try {
      val result = GmsDocumentScanningResult.fromActivityResultIntent(data)
      val pages = Arguments.createArray()
      result?.pages?.forEachIndexed { index, page ->
        pages.pushMap(Arguments.createMap().apply {
          putString("path", copyToPrivate(page.imageUri, "scan-${System.currentTimeMillis()}-$index.jpg"))
        })
      }
      val pdf = result?.pdf?.uri?.let { copyToPrivate(it, "scan-${System.currentTimeMillis()}.pdf") }
      promise.resolve(Arguments.createMap().apply {
        putArray("pages", pages)
        pdf?.let { putString("pdfPath", it) }
      })
    } catch (error: Exception) {
      promise.reject("SCANNER_RESULT_FAILED", error.message)
    }
  }

  private fun copyToPrivate(uri: Uri, name: String): String {
    val dir = File(reactContext.filesDir, "scans")
    dir.mkdirs()
    val output = File(dir, name)
    reactContext.contentResolver.openInputStream(uri)?.use { input ->
      FileOutputStream(output).use { stream -> input.copyTo(stream) }
    } ?: throw IllegalStateException("Scanned file could not be opened")
    return output.absolutePath
  }

  @ReactMethod
  fun recognizeText(path: String, promise: Promise) {
    executor.execute {
      try {
        val image = InputImage.fromFilePath(reactContext, Uri.fromFile(File(path)))
        val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        val text = Tasks.await(recognizer.process(image)).text
        recognizer.close()
        promise.resolve(text)
      } catch (error: Exception) {
        promise.reject("OCR_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun generatePdf(options: ReadableMap, promise: Promise) {
    executor.execute {
      try {
        val dir = File(reactContext.filesDir, "pdf")
        dir.mkdirs()
        val target = File(dir, "${UUID.randomUUID()}.pdf")
        val blocks = mutableListOf<PdfBlock>()
        val array: ReadableArray = options.getArray("blocks") ?: Arguments.createArray()
        for (index in 0 until array.size()) {
          val block = array.getMap(index)
          blocks.add(
            PdfBlock(
              text = block?.getString("text") ?: "",
              heading = block?.getBoolean("heading") == true,
              pageBreak = block?.getBoolean("pageBreak") == true,
            ),
          )
        }
        val result = PdfEngine.generate(
          title = options.getString("title") ?: "MyLifeOS document",
          blocks = blocks,
          template = options.getString("template") ?: "standard",
          header = options.getString("header"),
          footer = options.getString("footer"),
          watermark = options.getString("watermark"),
          output = target,
        )
        promise.resolve(Arguments.createMap().apply {
          putString("path", result.path)
          putDouble("pageCount", result.pageCount.toDouble())
          putDouble("sizeBytes", result.sizeBytes.toDouble())
        })
      } catch (error: Exception) {
        promise.reject("PDF_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun mergePdfs(paths: ReadableArray, outputPath: String, promise: Promise) {
    executor.execute {
      try {
        val list = (0 until paths.size()).map { paths.getString(it) ?: "" }.filter { it.isNotEmpty() }
        File(outputPath).parentFile?.mkdirs()
        promise.resolve(PdfEngine.merge(list, File(outputPath)))
      } catch (error: Exception) {
        promise.reject("PDF_MERGE_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun splitPdf(path: String, ranges: ReadableArray, promise: Promise) {
    executor.execute {
      try {
        val dir = File(reactContext.filesDir, "pdf")
        dir.mkdirs()
        val pairs = (0 until ranges.size()).mapNotNull { index ->
          val range = ranges.getArray(index) ?: return@mapNotNull null
          if (range.size() >= 2) Pair(range.getInt(0), range.getInt(1)) else null
        }
        val result = Arguments.createArray()
        PdfEngine.split(path, pairs, dir).forEach { result.pushString(it) }
        promise.resolve(result)
      } catch (error: Exception) {
        promise.reject("PDF_SPLIT_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun compressPdf(path: String, outputPath: String, promise: Promise) {
    executor.execute {
      try {
        File(outputPath).parentFile?.mkdirs()
        promise.resolve(PdfEngine.compress(path, File(outputPath)))
      } catch (error: Exception) {
        promise.reject("PDF_COMPRESS_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun extractPdfText(path: String, promise: Promise) {
    executor.execute {
      try {
        val result = Arguments.createArray()
        PdfEngine.extractText(path).forEach { result.pushString(it) }
        promise.resolve(result)
      } catch (error: Exception) {
        promise.reject("PDF_TEXT_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun stampPdf(path: String, outputPath: String, stamps: ReadableArray, promise: Promise) {
    executor.execute {
      try {
        File(outputPath).parentFile?.mkdirs()
        val values = (0 until stamps.size()).mapNotNull { index ->
          val item = stamps.getMap(index) ?: return@mapNotNull null
          PdfStamp(
            page = item.getInt("page"),
            x = item.getDouble("x").toFloat(),
            y = item.getDouble("y").toFloat(),
            width = item.getDouble("width").toFloat(),
            height = item.getDouble("height").toFloat(),
            text = item.getString("text") ?: "",
            fontSize = if (item.hasKey("fontSize")) item.getDouble("fontSize").toFloat() else 10f,
          )
        }
        promise.resolve(PdfEngine.stamp(path, File(outputPath), values))
      } catch (error: Exception) {
        promise.reject("PDF_STAMP_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun getPdfPageCount(path: String, promise: Promise) {
    executor.execute {
      try {
        promise.resolve(PdfEngine.pageCount(path))
      } catch (error: Exception) {
        promise.reject("PDF_PAGE_COUNT_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun reorderPdfPages(path: String, outputPath: String, order: ReadableArray, promise: Promise) {
    executor.execute {
      try {
        File(outputPath).parentFile?.mkdirs()
        val values = (0 until order.size()).map { order.getInt(it) }
        promise.resolve(PdfEngine.reorder(path, File(outputPath), values))
      } catch (error: Exception) {
        promise.reject("PDF_REORDER_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun deletePdfPages(path: String, outputPath: String, pages: ReadableArray, promise: Promise) {
    executor.execute {
      try {
        File(outputPath).parentFile?.mkdirs()
        val values = (0 until pages.size()).map { pages.getInt(it) }
        promise.resolve(PdfEngine.deletePages(path, File(outputPath), values))
      } catch (error: Exception) {
        promise.reject("PDF_DELETE_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun rotatePdfPages(path: String, outputPath: String, pages: ReadableArray, degrees: Int, promise: Promise) {
    executor.execute {
      try {
        File(outputPath).parentFile?.mkdirs()
        val values = (0 until pages.size()).map { pages.getInt(it) }
        promise.resolve(PdfEngine.rotatePages(path, File(outputPath), values, degrees))
      } catch (error: Exception) {
        promise.reject("PDF_ROTATE_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun makeSearchablePdf(path: String, outputPath: String, ocrPages: ReadableArray, promise: Promise) {
    executor.execute {
      try {
        File(outputPath).parentFile?.mkdirs()
        val values = (0 until ocrPages.size()).map { ocrPages.getString(it) ?: "" }
        promise.resolve(PdfEngine.makeSearchable(path, File(outputPath), values))
      } catch (error: Exception) {
        promise.reject("PDF_SEARCHABLE_FAILED", error.message)
      }
    }
  }

  @ReactMethod
  fun editImage(path: String, outputPath: String, options: ReadableMap, promise: Promise) {
    executor.execute {
      try {
        val values = mutableMapOf<String, Any?>()
        if (options.hasKey("rotation")) values["rotation"] = options.getDouble("rotation")
        if (options.hasKey("cropSquare")) values["cropSquare"] = options.getBoolean("cropSquare")
        if (options.hasKey("scale")) values["scale"] = options.getDouble("scale")
        if (options.hasKey("effect")) values["effect"] = options.getString("effect")
        if (options.hasKey("brightness")) values["brightness"] = options.getDouble("brightness")
        if (options.hasKey("contrast")) values["contrast"] = options.getDouble("contrast")
        if (options.hasKey("quality")) values["quality"] = options.getInt("quality")
        promise.resolve(ImageEngine.edit(path, File(outputPath), values))
      } catch (error: Exception) {
        promise.reject("IMAGE_EDIT_FAILED", error.message)
      }
    }
  }

  private fun recordingIntent(action: String) =
      Intent(reactContext, RecordingService::class.java).setAction(action)

  @ReactMethod
  fun startRecording(recordingId: String, title: String, subject: String, quality: String, promise: Promise) {
    try {
      ContextCompat.startForegroundService(
        reactContext,
        recordingIntent(RecordingService.ACTION_START)
          .putExtra("recordingId", recordingId)
          .putExtra("title", title)
          .putExtra("subject", subject)
          .putExtra("quality", quality),
      )
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("RECORDING_START_FAILED", error.message)
    }
  }

  @ReactMethod
  fun pauseRecording(promise: Promise) {
    try { reactContext.startService(recordingIntent(RecordingService.ACTION_PAUSE)); promise.resolve(true) } catch (error: Exception) { promise.reject("RECORDING_PAUSE_FAILED", error.message) }
  }

  @ReactMethod
  fun resumeRecording(promise: Promise) {
    try { reactContext.startService(recordingIntent(RecordingService.ACTION_RESUME)); promise.resolve(true) } catch (error: Exception) { promise.reject("RECORDING_RESUME_FAILED", error.message) }
  }

  @ReactMethod
  fun addRecordingMarker(label: String, promise: Promise) {
    try { reactContext.startService(recordingIntent(RecordingService.ACTION_MARKER).putExtra("label", label)); promise.resolve(true) } catch (error: Exception) { promise.reject("RECORDING_MARKER_FAILED", error.message) }
  }

  @ReactMethod
  fun stopRecording(promise: Promise) {
    try {
      pendingStop = promise
      reactContext.startService(recordingIntent(RecordingService.ACTION_STOP))
    } catch (error: Exception) {
      pendingStop = null
      promise.reject("RECORDING_STOP_FAILED", error.message)
    }
  }

  @ReactMethod
  fun playRecording(path: String, promise: Promise) {
    try {
      stopPlayer()
      player = MediaPlayer().apply {
        setDataSource(path)
        prepare()
        start()
        setOnCompletionListener { emit("AiPlaybackFinished", emptyMap<String, Any>()) }
      }
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("PLAYBACK_FAILED", error.message)
    }
  }

  @ReactMethod
  fun stopPlayback() {
    stopPlayer()
  }

  private fun stopPlayer() {
    try { player?.stop() } catch (_: Exception) { }
    try { player?.release() } catch (_: Exception) { }
    player = null
  }
}
