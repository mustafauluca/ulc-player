package tr.com.ulcbilisim.ulcplayer

import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import tr.com.ulcbilisim.ulcplayer.audio.BpmAnalyzer
import kotlin.math.abs

class BpmAnalyzerTest {
    @Test
    fun detectsApproximate120BpmPulseTrain() {
        val sampleRate = 8000
        val seconds = 12
        val samples = FloatArray(sampleRate * seconds)
        val beatInterval = sampleRate / 2

        for (i in samples.indices) {
            val posInBeat = i % beatInterval
            samples[i] = if (posInBeat < 320) {
                (1f - posInBeat / 320f) * 0.9f
            } else {
                0f
            }
        }

        val result = BpmAnalyzer.estimateFromMonoPcm(samples, sampleRate, seconds * 1000L)
        assertNotNull(result.bpm)
        assertTrue("Expected ~120 BPM, got ${result.bpm}", abs(result.bpm!! - 120) <= 4)
    }
}
