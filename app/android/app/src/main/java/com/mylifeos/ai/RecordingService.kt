/*
 * MyLifeOS — Native foreground lecture recorder.
 * Audio is written in durable segments so one failure cannot lose a lecture.
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */
package com.mylifeos.ai

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.StatFs
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

class RecordingService : Service() {

  companion object {
    const val ACTION_START = "com.mylifeos.ai.recording.START"
    const val ACTION_PAUSE = "com.mylifeos.ai.recording.PAUSE"
    const val ACTION_RESUME = "com.mylifeos.ai.recording.RESUME"
    const val ACTION_STOP = "com.mylifeos.ai.recording.STOP"
    const val ACTION_MARKER = "com.mylifeos.ai.recording.MARKER"
    const val ACTION_RECOVER = "com.mylifeos.ai.recording.RECOVER"
    const val ACTION_LEVEL = "com.mylifeos.ai.recording.LEVEL"
    const val ACTION_STOPPED = "com.mylifeos.ai.recording.STOPPED"
    private const val CHANNEL_ID = "ai_recording"
    private const val NOTIFICATION_ID = 4101
    private const val SEGMENT_MS = 10 * 60 * 1000L
    private const val MIN_FREE_BYTES = 150L * 1024 * 1024
  }

  private val handler = Handler(Looper.getMainLooper())
  private var recorder: MediaRecorder? = null
  private var player: MediaPlayer? = null
  private var directory: File? = null
  private var metadata: JSONObject? = null
  private var recordingId: String = ""
  private var segmentStart: Long = 0L
  private var segmentIndex = 0
  private var active = false
  private var paused = false
  private var focusPendingResume = false
  private var audioManager: AudioManager? = null
  private var focusRequest: AudioFocusRequest? = null

  private val focusListener = AudioManager.OnAudioFocusChangeListener { change ->
    when (change) {
      AudioManager.AUDIOFOCUS_LOSS, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
        if (active && !paused) {
          paused = true
          pauseRecorder()
        }
        focusPendingResume = change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT
      }
      AudioManager.AUDIOFOCUS_GAIN -> {
        if (active && paused && focusPendingResume) {
          resumeRecorder()
        }
      }
    }
  }

  private val ticker = object : Runnable {
    override fun run() {
      if (!active) return
      val recorded = metadata?.optLong("durationMs", 0L) ?: 0L
      val amplitude = try { recorder?.maxAmplitude ?: 0 } catch (_: Exception) { 0 }
      val level = Intent(ACTION_LEVEL).putExtra("recordingId", recordingId).putExtra("amplitude", amplitude)
      sendBroadcast(level)

      if (!paused && System.currentTimeMillis() - segmentStart >= SEGMENT_MS) {
        finalizeSegment()
        startSegment()
      }
      if (freeBytes() < MIN_FREE_BYTES) {
        stopRecording("storage_limited")
        return
      }
      metadata?.put("durationMs", recorded + 1000L)
      persist()
      handler.postDelayed(this, 1000L)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_START -> startRecording(intent)
      ACTION_PAUSE -> if (active && !paused) { paused = true; pauseRecorder() }
      ACTION_RESUME -> if (active && paused) resumeRecorder()
      ACTION_MARKER -> addMarker(intent.getStringExtra("label") ?: "important")
      ACTION_STOP -> stopRecording("stopped")
      ACTION_RECOVER -> recoverInterrupted()
    }
    return START_STICKY
  }

  private fun startRecording(intent: Intent) {
    if (active) return
    recordingId = intent.getStringExtra("recordingId") ?: return
    val root = File(filesDir, "recordings/$recordingId")
    root.mkdirs()
    directory = root
    val meta = JSONObject().apply {
      put("id", recordingId)
      put("title", intent.getStringExtra("title") ?: "Lecture")
      put("subject", intent.getStringExtra("subject") ?: "")
      put("quality", intent.getStringExtra("quality") ?: "medium")
      put("status", "recording")
      put("startedAt", System.currentTimeMillis())
      put("durationMs", 0L)
      put("segments", JSONArray())
      put("markers", JSONArray())
    }
    metadata = meta
    persist()
    createChannel()
    startForeground(NOTIFICATION_ID, notification("Recording in progress"))
    requestFocus()
    active = true
    paused = false
    startSegment()
    handler.post(ticker)
  }

  private fun startSegment() {
    val dir = directory ?: return
    val meta = metadata ?: return
    segmentIndex = (meta.optJSONArray("segments")?.length() ?: 0) + 1
    val file = File(dir, "segment-$segmentIndex.m4a")
    val quality = meta.optString("quality", "medium")
    val bitRate = when (quality) {
      "high" -> 192000
      "low" -> 64000
      else -> 128000
    }
    val next = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(this) else MediaRecorder()
    next.setAudioSource(MediaRecorder.AudioSource.MIC)
    next.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
    next.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
    next.setAudioEncodingBitRate(bitRate)
    next.setAudioSamplingRate(44100)
    next.setOutputFile(file.absolutePath)
    next.prepare()
    next.start()
    recorder = next
    segmentStart = System.currentTimeMillis()
  }

  private fun pauseRecorder() {
    try { recorder?.pause() } catch (_: Exception) { }
    persistStatus("paused")
  }

  private fun resumeRecorder() {
    try { recorder?.resume(); paused = false; persistStatus("recording") } catch (_: Exception) { }
  }

  private fun finalizeSegment() {
    val current = recorder ?: return
    try { current.stop() } catch (_: Exception) { }
    try { current.release() } catch (_: Exception) { }
    recorder = null
    val dir = directory ?: return
    val file = File(dir, "segment-$segmentIndex.m4a")
    val segments = metadata?.optJSONArray("segments") ?: JSONArray()
    segments.put(JSONObject().apply {
      put("sequence", segmentIndex)
      put("path", file.absolutePath)
      put("durationMs", System.currentTimeMillis() - segmentStart)
      put("sizeBytes", if (file.exists()) file.length() else 0L)
      put("status", if (file.exists()) "complete" else "failed")
    })
    metadata?.put("segments", segments)
    persist()
  }

  private fun addMarker(label: String) {
    val markers = metadata?.optJSONArray("markers") ?: JSONArray()
    markers.put(JSONObject().apply {
      put("label", label)
      put("atMs", metadata?.optLong("durationMs", 0L) ?: 0L)
    })
    metadata?.put("markers", markers)
    persist()
  }

  private fun stopRecording(status: String) {
    if (!active && metadata == null) return
    if (active) finalizeSegment()
    active = false
    paused = false
    handler.removeCallbacks(ticker)
    abandonFocus()
    metadata?.put("status", if (status == "stopped") "stopped" else "interrupted")
    metadata?.put("endedAt", System.currentTimeMillis())
    persist()
    val dir = directory
    val meta = metadata
    val total = meta?.optJSONArray("segments")?.let { segments ->
      (0 until segments.length()).sumOf { segments.getJSONObject(it).optLong("sizeBytes", 0L) }
    } ?: 0L
    val finished = Intent(ACTION_STOPPED)
      .putExtra("recordingId", recordingId)
      .putExtra("path", dir?.absolutePath ?: "")
      .putExtra("durationMs", meta?.optLong("durationMs", 0L) ?: 0L)
      .putExtra("sizeBytes", total)
      .putExtra("status", meta?.optString("status", "stopped") ?: "stopped")
    sendBroadcast(finished)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(true)
    }
    stopSelf()
  }

  private fun recoverInterrupted() {
    val root = File(filesDir, "recordings")
    if (!root.exists()) return
    root.listFiles()?.forEach { dir ->
      val file = File(dir, "metadata.json")
      if (!file.exists()) return@forEach
      try {
        val meta = JSONObject(file.readText())
        if (meta.optString("status") == "recording" || meta.optString("status") == "paused") {
          meta.put("status", "interrupted")
          file.writeText(meta.toString())
        }
      } catch (_: Exception) { }
    }
  }

  private fun persistStatus(status: String) {
    metadata?.put("status", status)
    persist()
  }

  private fun persist() {
    val dir = directory ?: return
    val meta = metadata ?: return
    File(dir, "metadata.json").writeText(meta.toString())
  }

  private fun freeBytes(): Long {
    val stat = StatFs(filesDir.path)
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR2) stat.availableBytes else stat.availableBlocks.toLong() * stat.blockSize.toLong()
  }

  private fun requestFocus() {
    audioManager = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
        .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
        .setOnAudioFocusChangeListener(focusListener)
        .build()
      focusRequest?.let { audioManager?.requestAudioFocus(it) }
    } else {
      @Suppress("DEPRECATION")
      audioManager?.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
    }
  }

  private fun abandonFocus() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focusRequest?.let { audioManager?.abandonAudioFocusRequest(it) }
    } else {
      @Suppress("DEPRECATION")
      audioManager?.abandonAudioFocus(focusListener)
    }
  }

  private fun createChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(NotificationManager::class.java)
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_ID, "Lecture recording", NotificationManager.IMPORTANCE_LOW)
    )
  }

  private fun notification(text: String): Notification {
    val intent = packageManager.getLaunchIntentForPackage(packageName)
    val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_UPDATE_CURRENT
    val pending = PendingIntent.getActivity(this, 0, intent, flags)
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL_ID) else Notification.Builder(this)
    return builder.setContentTitle("MyLifeOS").setContentText(text).setSmallIcon(android.R.drawable.ic_btn_speak_now)
      .setContentIntent(pending).setOngoing(true).build()
  }

  override fun onDestroy() {
    handler.removeCallbacks(ticker)
    if (active) stopRecording("interrupted")
    player?.release()
    player = null
    super.onDestroy()
  }

  fun play(path: String) {
    stopPlayback()
    player = MediaPlayer().apply {
      setDataSource(path)
      prepare()
      start()
      setOnCompletionListener { sendBroadcast(Intent("com.mylifeos.ai.recording.PLAYBACK_FINISHED")) }
    }
  }

  fun stopPlayback() {
    try { player?.stop() } catch (_: Exception) { }
    try { player?.release() } catch (_: Exception) { }
    player = null
  }
}

class RecordingBootReceiver : android.content.BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_MY_PACKAGE_REPLACED) {
      context.startService(Intent(context, RecordingService::class.java).setAction(RecordingService.ACTION_RECOVER))
    }
  }
}
