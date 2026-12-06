package com.ritmo.speech

import android.Manifest
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.CancellationException
import java.util.concurrent.Executors
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

class RitmoSpeechModule : Module() {
  private val executor = Executors.newSingleThreadExecutor()
  private val operationLock = Any()
  private val busy = AtomicBoolean(false)
  private val cancelled = AtomicBoolean(false)
  private val stopping = AtomicBoolean(false)
  @Volatile private var recorder: AudioRecord? = null
  @Volatile private var foreground = true
  @Volatile private var activeOperation: String? = null
  private val store: ModelStore
    get() = ModelStore(requireNotNull(appContext.reactContext))

  override fun definition() = ModuleDefinition {
    Name("RitmoSpeech")
    Events("onSpeech", "onDownload")

    AsyncFunction("modelStatus") {
      val models = store
      mapOf("ready" to models.ready(), "downloadBytes" to models.downloadBytes)
    }

    AsyncFunction("downloadModel") { operationId: String ->
      val models = store
      beginOperation(operationId)
      executor.execute {
        try {
          var lastProgress = 0L
          models.download(cancelled) { bytes, total ->
            val now = System.nanoTime()
            if (now - lastProgress > 100_000_000L || bytes == total) {
              lastProgress = now
              sendEvent("onDownload", mapOf("operationId" to operationId, "bytes" to bytes, "total" to total, "state" to "downloading"))
            }
          }
          busy.set(false)
          sendEvent("onDownload", mapOf("operationId" to operationId, "state" to "ready"))
        } catch (_: CancellationException) {
          busy.set(false)
          sendEvent("onDownload", mapOf("operationId" to operationId, "state" to "cancelled"))
        } catch (error: Exception) {
          busy.set(false)
          val message = if (error is java.io.IOException)
            "Не удалось скачать модель. Проверьте интернет и свободное место, затем повторите."
            else error.message ?: "Не удалось скачать модель."
          sendEvent("onDownload", mapOf("operationId" to operationId, "state" to "error", "error" to message))
        }
      }
    }

    AsyncFunction("start") { sessionId: String ->
      val context = requireNotNull(appContext.reactContext)
      val models = store
      check(ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
        "Разрешите доступ к микрофону в настройках приложения."
      }
      beginOperation(sessionId)
      executor.execute { recognize(sessionId, models) }
    }

    AsyncFunction("stop") { operationId: String ->
      synchronized(operationLock) {
        if (operationId == activeOperation) stopCapture(false)
      }
    }
    AsyncFunction("cancel") { operationId: String ->
      synchronized(operationLock) {
        if (operationId == activeOperation) stopCapture(true)
      }
    }
    OnActivityEntersBackground {
      foreground = false
      stopCapture(true)
    }
    OnActivityEntersForeground { foreground = true }
    OnDestroy {
      stopCapture(true)
      executor.shutdown()
    }
  }

  private fun beginOperation(operationId: String) = synchronized(operationLock) {
    check(foreground && busy.compareAndSet(false, true)) { "Диктовка уже занята. Подождите." }
    activeOperation = operationId
    cancelled.set(false)
    stopping.set(false)
  }

  private fun stopCapture(cancel: Boolean) = synchronized(operationLock) {
    if (cancel) cancelled.set(true)
    stopping.set(true)
    try { recorder?.stop() } catch (_: IllegalStateException) { }
  }

  @Suppress("MissingPermission")
  private fun recognize(sessionId: String, models: ModelStore) {
    var engine = 0L
    var microphone: AudioRecord? = null
    var finalText = ""
    var failure: String? = null
    var captureThread: Thread? = null
    try {
      models.verify()
      if (cancelled.get() || stopping.get()) throw CancellationException()
      engine = SpeechEngine.create(models.directory.absolutePath)
      if (cancelled.get() || stopping.get()) throw CancellationException()
      val minimum = AudioRecord.getMinBufferSize(16_000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
      check(minimum > 0) { "Микрофон не поддерживает запись для диктовки." }
      microphone = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, 16_000,
        AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(minimum, 320_000))
      check(microphone.state == AudioRecord.STATE_INITIALIZED) { "Не удалось открыть микрофон." }
      recorder = microphone
      // A cancellation can race with creation of AudioRecord.
      if (cancelled.get() || stopping.get()) throw CancellationException()
      microphone.startRecording()
      check(microphone.recordingState == AudioRecord.RECORDSTATE_RECORDING) { "Микрофон недоступен. Возможно, он занят другим приложением." }
      if (cancelled.get() || stopping.get()) throw CancellationException()
      sendEvent("onSpeech", mapOf("sessionId" to sessionId, "state" to "recording"))
      val transcript = Transcript()
      // Capture independently from inference, including full-context re-decodes.
      // Drain captured audio after Stop so the last word is never dropped.
      val chunks = ArrayBlockingQueue<ShortArray>(32)
      val captureDone = AtomicBoolean(false)
      val captureError = AtomicReference<String?>(null)
      val startedAt = System.nanoTime()
      val input = microphone
      captureThread = Thread({
        try {
          while (!stopping.get() && !cancelled.get()) {
            val samples = ShortArray(5_120)
            val count = input.read(samples, 0, samples.size, AudioRecord.READ_BLOCKING)
            if (count > 0 && !cancelled.get()) {
              check(chunks.offer(samples.copyOf(count))) { "Телефон не успевает распознавать речь. Попробуйте более короткую фразу." }
            } else if (!stopping.get() && !cancelled.get()) {
              error("Запись прервалась. Попробуйте ещё раз.")
            }
            if (System.nanoTime() - startedAt >= 120_000_000_000L) break
          }
        } catch (error: Exception) {
          captureError.set(error.message ?: "Запись прервалась.")
        } finally {
          try { input.stop() } catch (_: IllegalStateException) { }
          captureDone.set(true)
        }
      }, "RitmoMicrophone").also { it.start() }
      while (!cancelled.get() && (!captureDone.get() || chunks.isNotEmpty())) {
        val samples = chunks.poll(100, TimeUnit.MILLISECONDS) ?: continue
        finalText = transcript.accept(SpeechEngine.push(engine, samples, samples.size))
        sendEvent("onSpeech", mapOf("sessionId" to sessionId,
          "state" to if (stopping.get() || captureDone.get()) "finishing" else "recording", "text" to finalText))
      }
      captureError.get()?.let { error(it) }
      if (!cancelled.get()) {
        sendEvent("onSpeech", mapOf("sessionId" to sessionId, "state" to "finishing"))
        finalText = transcript.accept(SpeechEngine.finish(engine))
      }
    } catch (_: CancellationException) {
      // Keep any text already delivered; never deliver late results to another field.
    } catch (_: LinkageError) {
      failure = "Распознавание недоступно в этой Android-сборке."
    } catch (error: Exception) {
      failure = error.message ?: "Не удалось распознать речь."
    } finally {
      stopping.set(true)
      try { microphone?.stop() } catch (_: IllegalStateException) { }
      captureThread?.join()
      recorder = null
      microphone?.release()
      if (engine != 0L) SpeechEngine.destroy(engine)
      val wasCancelled = cancelled.get()
      busy.set(false)
      sendEvent("onSpeech", mapOf("sessionId" to sessionId,
        "state" to if (wasCancelled) "cancelled" else if (failure != null) "error" else "done",
        "text" to finalText, "error" to failure))
    }
  }
}
