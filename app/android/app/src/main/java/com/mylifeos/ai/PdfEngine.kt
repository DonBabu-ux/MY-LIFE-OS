/*
 * MyLifeOS — Native PDF engine. Ordinary PDF rendering never uses an AI model.
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 */
package com.mylifeos.ai

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import com.tom_roush.pdfbox.pdmodel.PDDocument
import java.io.File

data class PdfBlock(val text: String, val heading: Boolean, val pageBreak: Boolean)

object PdfEngine {
  data class Result(val path: String, val pageCount: Int, val sizeBytes: Long)

  private const val PAGE_WIDTH = 595
  private const val PAGE_HEIGHT = 842
  private const val MARGIN = 56

  private fun wrap(text: String, paint: Paint, canvas: Canvas, maxWidth: Float): List<String> {
    if (text.isEmpty()) return listOf("")
    val lines = mutableListOf<String>()
    for (paragraph in text.split('\n')) {
      if (paragraph.isEmpty()) {
        lines.add("")
        continue
      }
      var line = ""
      for (word in paragraph.split(Regex("\\s+"))) {
        val candidate = if (line.isEmpty()) word else "$line $word"
        if (paint.measureText(candidate) > maxWidth && line.isNotEmpty()) {
          lines.add(line)
          line = word
        } else {
          line = candidate
        }
      }
      if (line.isNotEmpty()) lines.add(line)
    }
    return lines
  }

  fun generate(
      title: String,
      blocks: List<PdfBlock>,
      template: String,
      header: String?,
      footer: String?,
      watermark: String?,
      output: File,
  ): Result {
    val document = PdfDocument()
    val body = Paint().apply {
      color = Color.rgb(28, 28, 30)
      textSize = 11f
      isAntiAlias = true
    }
    val heading = Paint().apply {
      color = Color.rgb(17, 17, 19)
      textSize = 17f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      isAntiAlias = true
    }
    val muted = Paint().apply {
      color = Color.rgb(120, 120, 126)
      textSize = 9f
      isAntiAlias = true
    }
    val mark = Paint().apply {
      color = Color.rgb(225, 225, 230)
      textSize = 58f
      isAntiAlias = true
    }

    fun drawChrome(target: Canvas, number: Int) {
      if (!header.isNullOrEmpty()) {
        target.drawText(header, MARGIN.toFloat(), (MARGIN - 22).toFloat(), muted)
      }
      if (!footer.isNullOrEmpty()) {
        target.drawText(footer, MARGIN.toFloat(), (PAGE_HEIGHT - MARGIN + 12).toFloat(), muted)
      }
      target.drawText("$number", (PAGE_WIDTH - MARGIN - 10).toFloat(), (PAGE_HEIGHT - MARGIN + 12).toFloat(), muted)
      if (!watermark.isNullOrEmpty() && template.equals("watermarked", ignoreCase = true)) {
        target.drawText(watermark, MARGIN.toFloat(), PAGE_HEIGHT / 2f, mark)
      }
    }

    var pageNumber = 1
    var page = document.startPage(PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, pageNumber).create())
    var canvas: Canvas = page.canvas
    var y = MARGIN + 12f
    drawChrome(canvas, pageNumber)

    fun newPage() {
      document.finishPage(page)
      pageNumber += 1
      page = document.startPage(PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, pageNumber).create())
      canvas = page.canvas
      y = MARGIN + 12f
      drawChrome(canvas, pageNumber)
    }

    if (template.equals("cover", ignoreCase = true)) {
      val cover = Paint().apply {
        color = Color.rgb(17, 17, 19)
        textSize = 24f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      }
      canvas.drawText(title, MARGIN.toFloat(), PAGE_HEIGHT / 2f, cover)
      newPage()
    }

    for (block in blocks) {
      if (block.pageBreak) newPage()
      val paint = if (block.heading) heading else body
      val lines = wrap(block.text, paint, canvas, (PAGE_WIDTH - MARGIN * 2).toFloat())
      for (line in lines) {
        if (y > PAGE_HEIGHT - MARGIN - 20) newPage()
        canvas.drawText(line, MARGIN.toFloat(), y, paint)
        y += if (block.heading) 24f else 15f
      }
      y += 6f
    }

    java.io.FileOutputStream(output).use { stream -> document.writeTo(stream) }
    document.close()
    return Result(output.absolutePath, pageNumber, output.length())
  }

  fun merge(paths: List<String>, output: File): String {
    var primary: PDDocument? = null
    try {
      for (path in paths) {
        val source = PDDocument.load(File(path))
        if (primary == null) {
          primary = source
        } else {
          // Import copies page resources into the target document; adding the
          // source page directly leaves dangling resource references after close.
          for (page in source.pages) primary.addPage(primary.importPage(page))
          source.close()
        }
      }
      val document = requireNotNull(primary) { "No PDF files to merge" }
      document.save(output)
      return output.absolutePath
    } finally {
      primary?.close()
    }
  }

  fun split(path: String, ranges: List<Pair<Int, Int>>, outputDir: File): List<String> {
    val outputs = mutableListOf<String>()
    val source = PDDocument.load(File(path))
    try {
      ranges.forEachIndexed { index, range ->
        val target = PDDocument()
        for (number in range.first..range.second) {
          if (number in 1..source.numberOfPages) target.addPage(source.getPage(number - 1))
        }
        val file = File(outputDir, "split-$index.pdf")
        target.save(file)
        target.close()
        outputs.add(file.absolutePath)
      }
    } finally {
      source.close()
    }
    return outputs
  }

  fun compress(path: String, output: File): String {
    val document = PDDocument.load(File(path))
    try {
      // Re-saving strips incremental-update history and unused objects, which is
      // a real, conservative size reduction without re-encoding page content.
      document.documentInformation.title = null
      document.documentInformation.author = null
      document.documentInformation.subject = null
      document.documentInformation.keywords = null
      document.save(output)
      return output.absolutePath
    } finally {
      document.close()
    }
  }
}
