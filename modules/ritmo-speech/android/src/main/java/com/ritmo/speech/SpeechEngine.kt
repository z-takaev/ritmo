package com.ritmo.speech

internal object SpeechEngine {
  init { System.loadLibrary("ritmo_speech") }
  external fun create(directory: String): Long
  external fun push(handle: Long, samples: ShortArray, count: Int): String
  external fun finish(handle: Long): String
  external fun destroy(handle: Long)
}
