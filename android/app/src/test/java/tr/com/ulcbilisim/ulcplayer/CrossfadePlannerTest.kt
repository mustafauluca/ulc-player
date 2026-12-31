package tr.com.ulcbilisim.ulcplayer

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import tr.com.ulcbilisim.ulcplayer.audio.CrossfadePlanner
import tr.com.ulcbilisim.ulcplayer.audio.SmartTransitionOptions
import tr.com.ulcbilisim.ulcplayer.audio.TrackAudioAnalysis
import tr.com.ulcbilisim.ulcplayer.audio.TransitionMode

class CrossfadePlannerTest {
    @Test
    fun smartFallsBackToNormalWhenAnalysisMissing() {
        val plan = CrossfadePlanner.buildPlan(
            mode = TransitionMode.SMART,
            requestedDurationSec = 6,
            outgoingDurationMs = 180_000L,
            outgoing = null,
            incoming = null,
            smartOptions = SmartTransitionOptions()
        )
        assertEquals(TransitionMode.NORMAL, plan.appliedMode)
        assertNotNull(plan.usedFallbackReason)
        assertEquals(174_000L, plan.startTriggerMs)
    }

    @Test
    fun smartMatchesBpmAndSkipsSilence() {
        val outgoing = TrackAudioAnalysis(bpm = 120, introSilenceMs = 0, outroSilenceMs = 2000, fadeOutStartMs = 170_000)
        val incoming = TrackAudioAnalysis(bpm = 124, introSilenceMs = 1500, outroSilenceMs = 0, fadeOutStartMs = null)
        val plan = CrossfadePlanner.buildPlan(
            mode = TransitionMode.SMART,
            requestedDurationSec = 8,
            outgoingDurationMs = 180_000L,
            outgoing = outgoing,
            incoming = incoming,
            smartOptions = SmartTransitionOptions(true, true, true)
        )
        assertEquals(TransitionMode.SMART, plan.appliedMode)
        assertEquals(1500L, plan.incomingStartMs)
        assertEquals(162_000L, plan.startTriggerMs)
        assertTrue(plan.playbackSpeedRatio > 1.0f)
    }

    @Test
    fun offModeReturnsZeroCrossfade() {
        val plan = CrossfadePlanner.buildPlan(
            mode = TransitionMode.OFF,
            requestedDurationSec = 5,
            outgoingDurationMs = 200_000L,
            outgoing = null,
            incoming = null,
            smartOptions = SmartTransitionOptions()
        )
        assertEquals(0L, plan.crossfadeDurationMs)
        assertEquals(200_000L, plan.startTriggerMs)
    }
}
