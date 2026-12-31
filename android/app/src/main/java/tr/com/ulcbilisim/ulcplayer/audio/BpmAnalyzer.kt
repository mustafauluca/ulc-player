package tr.com.ulcbilisim.ulcplayer.audio

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.sqrt

data class TrackAudioAnalysis(
    val bpm: Int?,
    val introSilenceMs: Long,
    val outroSilenceMs: Long,
    val fadeOutStartMs: Long?
)

object BpmAnalyzer {
    fun estimateFromMonoPcm(
        samples: FloatArray,
        sampleRate: Int,
        durationMs: Long
    ): TrackAudioAnalysis {
        if (samples.isEmpty() || sampleRate <= 0) {
            return TrackAudioAnalysis(null, 0L, 0L, null)
        }

        val frameSize = max(256, sampleRate / 50)
        val frameCount = samples.size / frameSize
        if (frameCount < 16) {
            return TrackAudioAnalysis(null, 0L, 0L, null)
        }

        val energy = FloatArray(frameCount)
        var peakEnergy = 0f
        for (i in 0 until frameCount) {
            var sum = 0f
            val offset = i * frameSize
            for (j in 0 until frameSize) {
                val s = samples[offset + j]
                sum += s * s
            }
            val rms = sqrt(sum / frameSize)
            energy[i] = rms
            if (rms > peakEnergy) peakEnergy = rms
        }

        if (peakEnergy < 1e-4f) {
            return TrackAudioAnalysis(null, durationMs, 0L, null)
        }

        val silenceThreshold = peakEnergy * 0.06f
        val firstAudible = energy.indexOfFirst { it > silenceThreshold }.coerceAtLeast(0)
        val lastAudible = energy.indexOfLast { it > silenceThreshold }.coerceAtLeast(firstAudible)
        val msPerFrame = (frameSize * 1000.0) / sampleRate
        val introSilenceMs = (firstAudible * msPerFrame).toLong()
        val outroSilenceMs = ((frameCount - 1 - lastAudible) * msPerFrame).toLong()

        val fadeLookback = (15000.0 / msPerFrame).toInt().coerceAtMost(lastAudible)
        var fadeOutStartMs: Long? = null
        val fadeThreshold = peakEnergy * 0.45f
        for (i in lastAudible downTo (lastAudible - fadeLookback).coerceAtLeast(firstAudible)) {
            if (energy[i] >= fadeThreshold) {
                val candidate = (i * msPerFrame).toLong()
                if (durationMs - candidate in 2000L..18000L) {
                    fadeOutStartMs = candidate
                }
                break
            }
        }

        val onset = FloatArray(frameCount)
        for (i in 1 until frameCount) {
            onset[i] = max(0f, energy[i] - energy[i - 1])
        }

        val fps = sampleRate.toDouble() / frameSize
        val minLag = ((fps * 60.0) / 180.0).toInt().coerceAtLeast(2)
        val maxLag = ((fps * 60.0) / 70.0).toInt().coerceAtMost(frameCount / 2)

        var bestLag = -1
        var bestScore = -1.0
        for (lag in minLag..maxLag) {
            var corr = 0.0
            for (i in lag until frameCount) {
                corr += onset[i] * onset[i - lag]
            }
            if (corr > bestScore) {
                bestScore = corr
                bestLag = lag
            }
        }

        val bpm = if (bestLag > 0 && bestScore > 0.0) {
            normalizeBpm((fps * 60.0) / bestLag)
        } else {
            null
        }

        return TrackAudioAnalysis(
            bpm = bpm,
            introSilenceMs = introSilenceMs,
            outroSilenceMs = outroSilenceMs,
            fadeOutStartMs = fadeOutStartMs
        )
    }

    internal fun normalizeBpm(raw: Double): Int {
        var b = raw
        while (b < 75.0) b *= 2.0
        while (b > 175.0) b /= 2.0
        return abs(b).toInt().coerceIn(70, 180)
    }
}
