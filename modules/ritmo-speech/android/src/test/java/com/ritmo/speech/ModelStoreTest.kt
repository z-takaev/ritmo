package com.ritmo.speech

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.ServerSocket
import java.net.InetAddress
import java.nio.file.Files
import java.security.MessageDigest
import java.util.concurrent.CancellationException
import java.util.concurrent.atomic.AtomicBoolean
import java.util.zip.GZIPOutputStream

class ModelStoreTest {
  private fun hash(bytes: ByteArray) = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

  private fun fixture(run: (ModelStore, AtomicBoolean, File, (Boolean) -> Unit) -> Unit) {
    val root = Files.createTempDirectory("speech-model-test").toFile()
    val audioModel = "тестовая модель".toByteArray()
    val archive = ByteArrayOutputStream().also { out -> GZIPOutputStream(out).use { it.write(audioModel) } }.toByteArray()
    val manifest = JSONObject().put("commit", "pinned").put("models", JSONArray().put(
      JSONObject().put("name", "model.bin").put("compressedBytes", archive.size).put("bytes", audioModel.size)
        .put("sha256", hash(archive)).put("unpackedSha256", hash(audioModel))
    ))
    val corrupt = AtomicBoolean(false)
    val server = ServerSocket(0, 10, InetAddress.getByName("127.0.0.1"))
    val worker = Thread {
      try {
        while (!server.isClosed) server.accept().use { socket ->
          val reader = socket.getInputStream().bufferedReader()
          var line = reader.readLine()
          while (line != null && line.isNotEmpty()) line = reader.readLine()
          val response = archive.clone()
          if (corrupt.get()) response[response.size - 1] = (response.last().toInt() xor 1).toByte()
          socket.getOutputStream().use { output ->
            output.write("HTTP/1.1 200 OK\r\nContent-Length: ${response.size}\r\nConnection: close\r\n\r\n".toByteArray())
            output.write(response)
          }
        }
      } catch (_: java.io.IOException) { }
    }.also { it.start() }
    try { run(ModelStore(File(root, "speech"), manifest, "http://127.0.0.1:${server.localPort}"), AtomicBoolean(false), root) { corrupt.set(it) } }
    finally { server.close(); worker.join(); root.deleteRecursively() }
  }

  @Test fun downloadIsReusableAndDoesNotTouchUserData() = fixture { store, cancelled, root, _ ->
    val database = File(root, "user.sqlite").apply { writeText("existing data") }
    assertFalse(store.ready())
    var downloaded = 0L
    store.download(cancelled) { bytes, total -> downloaded = bytes; assertTrue(bytes <= total) }
    assertEquals(store.downloadBytes, downloaded)
    assertTrue(store.ready())
    store.verify()
    assertEquals("existing data", database.readText())
    assertFalse(File(store.directory.parentFile, "pinned.partial").exists())
  }

  @Test fun corruptDownloadNeverReplacesAnInstalledModelAndCanBeRetried() = fixture { store, cancelled, _, corrupt ->
    store.download(cancelled) { _, _ -> }
    corrupt(true)
    assertThrows(IllegalStateException::class.java) { store.download(cancelled) { _, _ -> } }
    store.verify()
    corrupt(false)
    store.download(cancelled) { _, _ -> }
    store.verify()
    File(store.directory, "model.bin").writeText("повреждение")
    assertThrows(IllegalStateException::class.java) { store.verify() }
  }

  @Test fun cancellationDiscardsPartialFilesAndAllowsRetry() = fixture { store, cancelled, _, _ ->
    assertThrows(CancellationException::class.java) {
      store.download(cancelled) { _, _ -> cancelled.set(true) }
    }
    assertFalse(store.ready())
    assertFalse(File(store.directory.parentFile, "pinned.partial").exists())
    cancelled.set(false)
    store.download(cancelled) { _, _ -> }
    store.verify()
  }
}
