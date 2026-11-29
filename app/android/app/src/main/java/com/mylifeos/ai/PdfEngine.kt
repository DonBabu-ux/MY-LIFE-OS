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
import com.tom_roush.pdfbox.pdmodel.PDPageContentStream
import com.tom_roush.pdfbox.pdmodel.font.PDType1Font
import com.tom_roush.pdfbox.pdmodel.graphics.state.RenderingMode
import com.tom_roush.pdfbox.text.PDFTextStripper
import java.io.File

data class PdfBlock(val text: String, val heading: Boolean, val pageBreak: Boolean)

data class PdfStamp(
  val page: Int,
  val x: Float,
  val y: Float,
  val width: Float,
  val height: Float,
  val text: String,
  val fontSize: Float = 10f,
)

/** Standard PDF fonts cannot encode every script; unencodable glyphs become '?'. */
private fun pdfAscii(value: String): String =
  value.replace(Regex("[^\\x20-\\x7E]"), "?").replace('\t', ' ').trim()

private fun wrapAscii(value: String, width: Int = 92): List<String> {
  val safe = pdfAscii(value)
  if (safe.isEmpty()) return emptyList()
  val lines = mutableListOf<String>()
  for (paragraph in safe.split('\n')) {
    if (paragraph.isEmpty()) continue
    var line = ""
    for (word in paragraph.split(Regex("\\s+"))) {
      val candidate = if (line.isEmpty()) word else "$line $word"
      if (candidate.length > width && line.isNotEmpty()) {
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

  /** Extracts each page independently so citations can point to a real page. */
  fun extractText(path: String): List<String> {
    val document = PDDocument.load(File(path))
    try {
      val stripper = PDFTextStripper()
      val pages = mutableListOf<String>()
      for (number in 1..document.numberOfPages) {
        stripper.startPage = number
        stripper.endPage = number
        val text = stripper.getText(document).trim()
        pages.add(text)
      }
      return pages
    } finally {
      document.close()
    }
  }

  /**
   * Overlays text annotations, form-field values and visual signatures. This
   * creates visible ink only; it never claims cryptographic verification.
   */
  fun stamp(path: String, output: File, stamps: List<PdfStamp>): String {
    val document = PDDocument.load(File(path))
    try {
      val byPage = stamps.groupBy { it.page }
      byPage.forEach { (number, pageStamps) ->
        if (number !in 1..document.numberOfPages) return@forEach
        val page = document.getPage(number - 1)
        val stream = PDPageContentStream(
          document,
          page,
          PDPageContentStream.AppendMode.APPEND,
          true,
          true,
        )
        pageStamps.forEach { stamp ->
          val safe = stamp.text.replace(Regex("[^\\x20-\\x7E]"), "?")
          if (safe.isBlank()) return@forEach
          val size = if (stamp.fontSize > 0f) stamp.fontSize else 10f
          val pdfY = page.mediaBox.height - stamp.y - stamp.height
          stream.setFont(PDType1Font.HELVETICA, size)
          stream.setNonStrokingColor(0f, 0f, 0f)
          stream.beginText()
          stream.newLineAtOffset(stamp.x, pdfY)
          stream.showText(safe)
          stream.endText()
        }
        stream.close()
      }
      document.save(output)
      return output.absolutePath
    } finally {
      document.close()
    }
  }

  fun pageCount(path: String): Int {
    val document = PDDocument.load(File(path))
    try {
      return document.numberOfPages
    } finally {
      document.close()
    }
  }

  /** Reorders pages using caller-provided 1-based positions. */
  fun reorder(path: String, output: File, order: List<Int>): String {
    val document = PDDocument.load(File(path))
    try {
      val pages = (0 until document.numberOfPages).map { document.getPage(it) }
      val normalized = order.filter { it in 1..pages.size }.map { it - 1 }
      val result = linkedSetOf<Int>()
      normalized.forEach { result.add(it) }
      for (index in pages.indices) result.add(index)

      pages.forEach { document.removePage(it) }
      result.forEach { document.addPage(pages[it]) }
      document.save(output)
      return output.absolutePath
    } finally {
      document.close()
    }
  }

  fun deletePages(path: String, output: File, pagesToDelete: List<Int>): String {
    val document = PDDocument.load(File(path))
    try {
      val targets = pagesToDelete.filter { it in 1..document.numberOfPages }.map { it - 1 }.toSet()
      if (targets.size >= document.numberOfPages) {
        throw IllegalArgumentException("A PDF must keep at least one page")
      }
      targets.sortedDescending().forEach { document.removePage(it) }
      document.save(output)
      return output.absolutePath
    } finally {
      document.close()
    }
  }

  fun rotatePages(path: String, output: File, pagesToRotate: List<Int>, degrees: Int): String {
    val document = PDDocument.load(File(path))
    try {
      val targets = pagesToRotate.filter { it in 1..document.numberOfPages }.map { it - 1 }
      val delta = ((degrees % 360) + 360) % 360
      targets.forEach { index ->
        val page = document.getPage(index)
        page.rotation = (page.rotation + delta) % 360
      }
      document.save(output)
      return output.absolutePath
    } finally {
      document.close()
    }
  }

  /**
   * Adds an invisible text layer using text supplied by OCR. Pages that already
   * contain extractable text are left unchanged to avoid duplicate search hits.
   * The standard PDF font is ASCII/WinAnsi only, so other scripts are degraded.
   */
  fun makeSearchable(path: String, output: File, ocrPages: List<String>): Int {
    val document = PDDocument.load(File(path))
    try {
      val stripper = PDFTextStripper()
      var added = 0
      for (number in 1..document.numberOfPages) {
        stripper.startPage = number
        stripper.endPage = number
        val existing = stripper.getText(document).trim()
        val supplied = ocrPages.getOrNull(number - 1).orEmpty()
        if (existing.isNotEmpty() || supplied.isBlank()) continue

        val lines = wrapAscii(supplied)
        if (lines.isEmpty()) continue
        val page = document.getPage(number - 1)
        val stream = PDPageContentStream(
          document,
          page,
          PDPageContentStream.AppendMode.APPEND,
          true,
          true,
        )
        stream.setRenderingMode(RenderingMode.NEITHER)
        stream.setFont(PDType1Font.HELVETICA, 8f)
        stream.setNonStrokingColor(0f, 0f, 0f)
        stream.beginText()
        stream.newLineAtOffset(40f, page.mediaBox.height - 48f)
        lines.forEachIndexed { index, line ->
          if (index > 0) stream.newLineAtOffset(0f, -10f)
          stream.showText(line)
        }
        stream.endText()
        stream.close()
        added += 1
      }
      document.save(output)
      return added
    } finally {
      document.close()
    }
  }
}
