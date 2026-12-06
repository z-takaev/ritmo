package com.ritmo.speech

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.CancellationException
import java.util.concurrent.atomic.AtomicBoolean
import java.util.zip.GZIPInputStream

internal class ModelStore(
  private val root: File,
  private val manifest: JSONObject,
  private val source: String = "https://raw.githubusercontent.com/dkaraush/tinyasr"
) {
  constructor(context: Context) : this(
    File(context.noBackupFilesDir, "speech"),
    JSONObject(context.assets.open("ritmo-speech-models.json").bufferedReader().use { it.readText() })
  )
  private val commit = manifest.getString("commit")
  private val models = manifest.getJSONArray("models").let { array ->
    (0 until array.length()).map { array.getJSONObject(it) }
  }
  val directory = File(root, commit)
  val downloadBytes: Long = models.sumOf { it.getLong("compressedBytes") }

  fun ready(): Boolean = models.all {
    File(directory, it.getString("name")).let { file -> file.isFile && file.length() == it.getLong("bytes") }
  }

  fun verify() {
    check(ready() && models.all {
      sha256(File(directory, it.getString("name"))) == it.getString("unpackedSha256")
    }) { "Модель повреждена. Повторите загрузку." }
  }

  fun download(cancelled: AtomicBoolean, progress: (Long, Long) -> Unit) {
    root.mkdirs()
    val staging = File(root, "$commit.partial")
    staging.deleteRecursively()
    check(staging.mkdirs()) { "Не удалось подготовить место для модели." }
    var downloaded = 0L
    try {
      for (model in models) {
        ensureActive(cancelled)
        val name = model.getString("name")
        val archive = File(staging, "$name.gz")
        val connection = URL("$source/$commit/models/$name.gz")
          .openConnection() as HttpURLConnection
        connection.connectTimeout = 15_000
        connection.readTimeout = 15_000
        try {
          check(connection.responseCode == 200) { "Не удалось скачать модель. Проверьте интернет и повторите." }
          connection.inputStream.use { input ->
            archive.outputStream().use { output ->
              val buffer = ByteArray(64 * 1024)
              var fileBytes = 0L
              while (true) {
                ensureActive(cancelled)
                val count = input.read(buffer)
                if (count < 0) break
                fileBytes += count
                check(fileBytes <= model.getLong("compressedBytes")) { "Некорректный размер загрузки." }
                output.write(buffer, 0, count)
                downloaded += count
                progress(downloaded, downloadBytes)
              }
              check(fileBytes == model.getLong("compressedBytes")) { "Загрузка прервалась. Повторите попытку." }
            }
          }
        } finally {
          connection.disconnect()
        }
        check(sha256(archive) == model.getString("sha256")) { "Проверка загрузки не пройдена. Повторите попытку." }
        val destination = File(staging, name)
        GZIPInputStream(archive.inputStream()).use { input ->
          destination.outputStream().use { output ->
            val buffer = ByteArray(64 * 1024)
            var size = 0L
            while (true) {
              ensureActive(cancelled)
              val count = input.read(buffer)
              if (count < 0) break
              size += count
              check(size <= model.getLong("bytes")) { "Некорректный размер модели." }
              output.write(buffer, 0, count)
            }
          }
        }
        check(destination.length() == model.getLong("bytes") &&
          sha256(destination) == model.getString("unpackedSha256")) { "Модель повреждена. Повторите загрузку." }
        archive.delete()
      }
      ensureActive(cancelled)
      // Only this module's replaceable model cache is touched; never the app database.
      directory.deleteRecursively()
      check(staging.renameTo(directory)) { "Не удалось сохранить модель." }
    } finally {
      staging.deleteRecursively()
    }
  }

  private fun ensureActive(cancelled: AtomicBoolean) {
    if (cancelled.get()) throw CancellationException()
  }

  private fun sha256(file: File): String {
    val digest = MessageDigest.getInstance("SHA-256")
    file.inputStream().use { input ->
      val buffer = ByteArray(64 * 1024)
      while (true) {
        val count = input.read(buffer)
        if (count < 0) break
        digest.update(buffer, 0, count)
      }
    }
    return digest.digest().joinToString("") { "%02x".format(it) }
  }
}
