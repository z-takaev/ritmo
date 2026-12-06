package com.ritmo.speech

import org.json.JSONArray

internal class Transcript {
  private val committed = StringBuilder()
  private var partial = ""

  fun accept(json: String): String {
    val events = JSONArray(json)
    for (index in 0 until events.length()) {
      val event = events.getJSONObject(index)
      when (event.getString("type")) {
        "commit" -> {
          appendWords(committed, event.getJSONArray("words"))
          partial = ""
        }
        "replace" -> {
          committed.clear()
          appendWords(committed, event.getJSONArray("words"))
          partial = ""
        }
        "partial" -> {
          val text = StringBuilder()
          appendWords(text, event.getJSONArray("open"))
          appendWords(text, event.getJSONArray("tail"))
          partial = text.toString()
        }
      }
    }
    return listOf(committed.toString(), partial).filter { it.isNotBlank() }.joinToString(" ")
  }

  private fun appendWords(text: StringBuilder, words: JSONArray) {
    for (index in 0 until words.length()) {
      val word = words.getJSONObject(index)
      if (text.isNotEmpty() && !word.optBoolean("join", false)) text.append(' ')
      text.append(word.getString("text"))
    }
  }
}
