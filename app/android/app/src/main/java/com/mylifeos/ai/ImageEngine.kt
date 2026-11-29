/*
 * MyLifeOS — Local image editing. No model is loaded or downloaded here.
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */
package com.mylifeos.ai

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import java.io.File
import java.io.FileOutputStream
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

object ImageEngine {
  private data class Options(
    val rotation: Int,
    val cropSquare: Boolean,
    val scale: Float,
    val effect: String,
    val brightness: Float,
    val contrast: Float,
    val quality: Int,
  )

  private fun decode(path: String): Bitmap {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, bounds)
    val longest = max(bounds.outWidth, bounds.outHeight)
    val sample = if (longest > 2048) ceil(longest / 2048f).toInt() else 1
    val decoded = BitmapFactory.decodeFile(
      path,
      BitmapFactory.Options().apply { inSampleSize = max(1, sample) },
    ) ?: throw IllegalArgumentException("The image could not be decoded")
    return decoded
  }

  private fun applyEffect(source: Bitmap, options: Options): Bitmap {
    if (options.effect == "none" && options.brightness == 0f && options.contrast == 1f) return source
    val matrix = ColorMatrix()
    when (options.effect.lowercase()) {
      "grayscale" -> matrix.setSaturation(0f)
      "sepia" -> matrix.set(floatArrayOf(
        0.393f, 0.769f, 0.189f, 0f, 0f,
        0.349f, 0.686f, 0.168f, 0f, 0f,
        0.272f, 0.534f, 0.131f, 0f, 0f,
        0f, 0f, 0f, 1f, 0f,
      ))
    }
    val contrast = max(0.1f, options.contrast)
    val brightness = options.brightness.coerceIn(-255f, 255f)
    val contrastMatrix = ColorMatrix(floatArrayOf(
      contrast, 0f, 0f, 0f, brightness,
      0f, contrast, 0f, 0f, brightness,
      0f, 0f, contrast, 0f, brightness,
      0f, 0f, 0f, 1f, 0f,
    ))
    matrix.postConcat(contrastMatrix)
    val output = Bitmap.createBitmap(source.width, source.height, source.config ?: Bitmap.Config.ARGB_8888)
    val canvas = Canvas(output)
    val paint = Paint().apply { colorFilter = ColorMatrixColorFilter(matrix) }
    canvas.drawBitmap(source, 0f, 0f, paint)
    return output
  }

  /** Applies deterministic, on-device edits and writes a real image file. */
  fun edit(path: String, output: File, values: Map<String, Any?>): String {
    val options = Options(
      rotation = ((values["rotation"] as? Number)?.toInt() ?: 0) % 360,
      cropSquare = values["cropSquare"] == true,
      scale = (values["scale"] as? Number)?.toFloat() ?: 1f,
      effect = (values["effect"] as? String) ?: "none",
      brightness = (values["brightness"] as? Number)?.toFloat() ?: 0f,
      contrast = (values["contrast"] as? Number)?.toFloat() ?: 1f,
      quality = ((values["quality"] as? Number)?.toInt() ?: 88).coerceIn(10, 100),
    )

    var bitmap = decode(path)
    if (options.rotation != 0) {
      val matrix = Matrix().apply { postRotate(options.rotation.toFloat()) }
      bitmap = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
    }
    if (options.cropSquare) {
      val size = min(bitmap.width, bitmap.height)
      bitmap = Bitmap.createBitmap(
        bitmap,
        (bitmap.width - size) / 2,
        (bitmap.height - size) / 2,
        size,
        size,
      )
    }
    val scale = options.scale.coerceIn(0.1f, 4f)
    if (scale != 1f) {
      val width = max(1, (bitmap.width * scale).toInt())
      val height = max(1, (bitmap.height * scale).toInt())
      bitmap = Bitmap.createScaledBitmap(bitmap, width, height, true)
    }
    bitmap = applyEffect(bitmap, options)

    output.parentFile?.mkdirs()
    FileOutputStream(output).use { stream ->
      val format = if (output.extension.equals("png", ignoreCase = true)) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG
      bitmap.compress(format, options.quality, stream)
      stream.flush()
    }
    if (bitmap.isRecycled.not()) {
      // Let the GC reclaim the bitmap; explicit recycle here can invalidate views
      // that still hold a reference to a decoded source image.
    }
    return output.absolutePath
  }
}
