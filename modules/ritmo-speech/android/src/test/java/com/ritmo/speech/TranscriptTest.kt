package com.ritmo.speech

import org.junit.Assert.assertEquals
import org.junit.Test

class TranscriptTest {
  @Test fun partialCommitAndFinishDoNotDuplicateWords() {
    val transcript = Transcript()
    assertEquals("Купить мало", transcript.accept("""[{"type":"partial","open":[{"text":"Купить"}],"tail":[{"text":"мало"}]}]"""))
    assertEquals("Купить молоко.", transcript.accept("""[{"type":"partial","open":[{"text":"Купить"},{"text":"молоко."}],"tail":[]}]"""))
    assertEquals("Купить молоко. И хлеб", transcript.accept("""[{"type":"commit","words":[{"text":"Купить"},{"text":"молоко."}]},{"type":"partial","open":[{"text":"И"}],"tail":[{"text":"хлеб"}]}]"""))
    assertEquals("Купить молоко. И хлеб.", transcript.accept("""[{"type":"commit","words":[{"text":"И"},{"text":"хлеб."}]},{"type":"partial","open":[],"tail":[]}]"""))
  }
}
