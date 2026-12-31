package tr.com.ulcbilisim.ulcplayer.audio

import kotlin.math.abs

enum class TransitionMode { OFF, NORMAL, SMART }

data class SmartTransitionOptions(
    val matchBpmPriority: Boolean = true,
    val avoidTrackFadeOut: Boolean = true,
    val skipSilenceEdges: Boolean = true
)

data class CrossfadePlan(
    val appliedMode: TransitionMode,
    val crossfadeDurationMs: Long,
    val startTriggerMs: Long,
    val incomingStartMs: Long,
    val playbackSpeedRatio: Float,
    val usedFallbackReason: String? = null
)

object CrossfadePlanner {
    fun buildPlan(
        mode: TransitionMode,
        requestedDurationSec: Int,
        outgoingDurationMs: Long,
        outgoing: TrackAudioAnalysis?,
        incoming: TrackAudioAnalysis?,
        smartOptions: SmartTransitionOptions
    ): CrossfadePlan {
        val safeCrossfadeMs = (requestedDurationSec.coerceIn(1, 12) * 1000L)
            .coerceAtMost((outgoingDurationMs * 0.45).toLong().coerceAtLeast(500L))

        if (mode == TransitionMode.OFF) {
            return CrossfadePlan(
                appliedMode = TransitionMode.OFF,
                crossfadeDurationMs = 0L,
                startTriggerMs = outgoingDurationMs,
                incomingStartMs = 0L,
                playbackSpeedRatio = 1f
            )
        }

        val normalStart = (outgoingDurationMs - safeCrossfadeMs).coerceAtLeast(0L)
        if (mode == TransitionMode.NORMAL) {
            return CrossfadePlan(
                appliedMode = TransitionMode.NORMAL,
                crossfadeDurationMs = safeCrossfadeMs,
                startTriggerMs = normalStart,
                incomingStartMs = 0L,
                playbackSpeedRatio = 1f
            )
        }

        if (outgoing == null && incoming == null) {
            return CrossfadePlan(
                appliedMode = TransitionMode.NORMAL,
                crossfadeDurationMs = safeCrossfadeMs,
                startTriggerMs = normalStart,
                incomingStartMs = 0L,
                playbackSpeedRatio = 1f,
                usedFallbackReason = "Ses analizi henüz tamamlanmadı; normal geçiş kullanıldı."
            )
        }

        var speedRatio = 1f
        var smartApplied = false

        if (smartOptions.matchBpmPriority && outgoing?.bpm != null && incoming?.bpm != null) {
            val diff = abs(outgoing.bpm - incoming.bpm)
            if (diff <= 14) {
                speedRatio = (incoming.bpm.toFloat() / outgoing.bpm.toFloat()).coerceIn(0.92f, 1.08f)
                smartApplied = true
            }
        }

        val incomingStartMs = if (smartOptions.skipSilenceEdges) {
            incoming?.introSilenceMs?.coerceIn(0L, 12000L) ?: 0L
        } else {
            0L
        }

        val effectiveEndMs = if (smartOptions.skipSilenceEdges && outgoing != null) {
            (outgoingDurationMs - outgoing.outroSilenceMs).coerceAtLeast(safeCrossfadeMs)
        } else {
            outgoingDurationMs
        }

        val fadeAnchor = if (smartOptions.avoidTrackFadeOut && outgoing?.fadeOutStartMs != null) {
            smartApplied = true
            outgoing.fadeOutStartMs.coerceAtMost(effectiveEndMs)
        } else {
            effectiveEndMs
        }

        val triggerMs = (fadeAnchor - safeCrossfadeMs).coerceAtLeast(0L)
        if (smartOptions.skipSilenceEdges && ((outgoing?.outroSilenceMs ?: 0L) > 250L || incomingStartMs > 250L)) {
            smartApplied = true
        }

        if (!smartApplied) {
            return CrossfadePlan(
                appliedMode = TransitionMode.NORMAL,
                crossfadeDurationMs = safeCrossfadeMs,
                startTriggerMs = normalStart,
                incomingStartMs = 0L,
                playbackSpeedRatio = 1f,
                usedFallbackReason = "Uygun BPM/fade-out eşleşmesi bulunamadı; normal geçişe dönüldü."
            )
        }

        return CrossfadePlan(
            appliedMode = TransitionMode.SMART,
            crossfadeDurationMs = safeCrossfadeMs,
            startTriggerMs = triggerMs,
            incomingStartMs = incomingStartMs,
            playbackSpeedRatio = speedRatio
        )
    }
}
