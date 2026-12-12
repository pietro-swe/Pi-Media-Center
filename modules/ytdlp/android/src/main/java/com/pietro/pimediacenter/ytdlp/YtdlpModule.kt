package com.pietro.pimediacenter.ytdlp

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Environment
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLException
import com.yausername.youtubedl_android.YoutubeDLRequest
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

private const val PROGRESS_EVENT = "onProgress"
private const val GALLERY_FOLDER = "Pi Media Center"

// Best video + best audio (merged by ffmpeg), falling back to the best single file (e.g. X/Twitter).
private const val FORMAT = "bv*+ba/b"

// Highest resolution up to 1080p ("res" is the smaller dimension, so vertical 1080x1920 counts as 1080p),
// then highest fps up to 60, then prefer H.264 + AAC so the merged MP4 plays everywhere without re-encoding.
private const val FORMAT_SORT = "res:1080,fps:60,vcodec:h264,acodec:m4a"

class YtdlpModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }

  override fun definition() = ModuleDefinition {
    Name("Ytdlp")

    Events(PROGRESS_EVENT)

    AsyncFunction("init") Coroutine { ->
      withContext(Dispatchers.IO) {
        try {
          YoutubeDL.getInstance().init(context)
          FFmpeg.getInstance().init(context)
        } catch (e: YoutubeDLException) {
          throw CodedException("INIT_FAILED", e.message ?: "Failed to initialize yt-dlp", e)
        }
      }
    }

    AsyncFunction("update") Coroutine { ->
      withContext(Dispatchers.IO) {
        try {
          val status = YoutubeDL.getInstance().updateYoutubeDL(context)
          mapOf(
            "status" to (status?.name ?: "UNKNOWN"),
            "version" to YoutubeDL.getInstance().versionName(context)
          )
        } catch (e: YoutubeDLException) {
          throw CodedException("UPDATE_FAILED", e.message ?: "Failed to update yt-dlp", e)
        }
      }
    }

    Function("version") {
      YoutubeDL.getInstance().versionName(context)
    }

    AsyncFunction("download") Coroutine { url: String, id: String ->
      withContext(Dispatchers.IO) { download(url, id) }
    }

    Function("cancel") { id: String ->
      YoutubeDL.getInstance().destroyProcessById(id)
    }

    Function("open") { uri: String, mimeType: String ->
      val intent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(Uri.parse(uri), mimeType)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
    }
  }

  private fun download(url: String, id: String): Map<String, Any> {
    // One temp dir per download, so the finished file is easy to find and clean up.
    val workDir = File(context.cacheDir, "downloads/$id").apply {
      deleteRecursively()
      mkdirs()
    }

    try {
      val request = YoutubeDLRequest(url).apply {
        addOption("-f", FORMAT)
        addOption("-S", FORMAT_SORT)
        addOption("--merge-output-format", "mp4")
        addOption("-o", "${workDir.absolutePath}/%(title).150B [%(id)s].%(ext)s")
        addOption("--no-playlist")
        addOption("--no-mtime")
        addOption("--newline")
      }

      try {
        YoutubeDL.getInstance().execute(request, id) { percent, etaSeconds, line ->
          sendEvent(
            PROGRESS_EVENT,
            mapOf(
              "id" to id,
              "percent" to percent.toDouble(),
              "etaSeconds" to etaSeconds.toDouble(),
              "phase" to phaseOf(line),
              "line" to line
            )
          )
        }
      } catch (e: YoutubeDL.CanceledException) {
        throw CodedException("CANCELED", "Download canceled", e)
      } catch (e: YoutubeDLException) {
        throw CodedException("DOWNLOAD_FAILED", summarizeError(e.message), e)
      }

      val file = workDir.listFiles()
        ?.filter { it.isFile && !it.name.endsWith(".part") && !it.name.endsWith(".ytdl") }
        ?.maxByOrNull { it.length() }
        ?: throw CodedException("NO_OUTPUT", "yt-dlp finished but produced no file", null)

      sendEvent(
        PROGRESS_EVENT,
        mapOf("id" to id, "percent" to 100.0, "etaSeconds" to 0.0, "phase" to "saving", "line" to "")
      )

      val mimeType = mimeTypeOf(file)
      val uri = saveToGallery(file, mimeType)

      return mapOf(
        "uri" to uri.toString(),
        "title" to titleOf(file),
        "filename" to file.name,
        "mimeType" to mimeType,
        "sizeBytes" to file.length().toDouble()
      )
    } finally {
      workDir.deleteRecursively()
    }
  }

  /** Copies the file into Movies/Pi Media Center via MediaStore (no storage permission needed on API 29+). */
  private fun saveToGallery(file: File, mimeType: String): Uri {
    val resolver = context.contentResolver
    val collection = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    val values = ContentValues().apply {
      put(MediaStore.Video.Media.DISPLAY_NAME, file.name)
      put(MediaStore.Video.Media.MIME_TYPE, mimeType)
      put(MediaStore.Video.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MOVIES}/$GALLERY_FOLDER")
      put(MediaStore.Video.Media.IS_PENDING, 1)
    }

    val uri = resolver.insert(collection, values)
      ?: throw CodedException("SAVE_FAILED", "Could not create the gallery entry", null)

    try {
      resolver.openOutputStream(uri)?.use { output ->
        file.inputStream().use { input -> input.copyTo(output) }
      } ?: throw CodedException("SAVE_FAILED", "Could not open the gallery entry for writing", null)

      values.clear()
      values.put(MediaStore.Video.Media.IS_PENDING, 0)
      resolver.update(uri, values, null, null)
      return uri
    } catch (e: Exception) {
      resolver.delete(uri, null, null)
      throw if (e is CodedException) e else CodedException("SAVE_FAILED", e.message ?: "Failed to save video", e)
    }
  }

  private fun phaseOf(line: String): String = when {
    line.startsWith("[Merger]") -> "merging"
    line.startsWith("[download]") -> "downloading"
    else -> "preparing"
  }

  private fun mimeTypeOf(file: File): String =
    MimeTypeMap.getSingleton().getMimeTypeFromExtension(file.extension.lowercase()) ?: "video/mp4"

  /** "Some title [dQw4w9WgXcQ].mp4" -> "Some title" */
  private fun titleOf(file: File): String =
    file.nameWithoutExtension.replace(Regex("""\s*\[[^\]]+]$"""), "").ifBlank { file.nameWithoutExtension }

  /** yt-dlp failures carry the whole stderr; keep only the last ERROR line. */
  private fun summarizeError(message: String?): String {
    if (message.isNullOrBlank()) return "yt-dlp failed"
    return message.lines().lastOrNull { it.startsWith("ERROR:") }?.removePrefix("ERROR:")?.trim()
      ?: message.lines().last { it.isNotBlank() }.trim()
  }
}
