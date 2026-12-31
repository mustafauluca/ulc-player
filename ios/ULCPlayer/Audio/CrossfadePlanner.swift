import Foundation

struct CrossfadeDecision: Equatable {
    let shouldCrossfade: Bool
    let effectiveDurationSec: Double
    let triggerRemainingSec: Double
}

enum CrossfadePlanner {
    static func plan(
        mode: TransitionMode,
        requestedSec: Int,
        trackDurationSec: Double,
        queueCount: Int
    ) -> CrossfadeDecision {
        guard queueCount > 1, trackDurationSec > 3.0 else {
            return CrossfadeDecision(shouldCrossfade: false, effectiveDurationSec: 0, triggerRemainingSec: 0.35)
        }
        if mode == .off {
            return CrossfadeDecision(shouldCrossfade: false, effectiveDurationSec: 0, triggerRemainingSec: 0.35)
        }
        let clampedRequested = Double(min(max(requestedSec, 1), 12))
        let maxAllowed = max(1.0, trackDurationSec * 0.45)
        let effective = min(clampedRequested, maxAllowed)
        return CrossfadeDecision(
            shouldCrossfade: true,
            effectiveDurationSec: effective,
            triggerRemainingSec: effective
        )
    }

    /// Equal-power crossfade gains returning (outgoingGain, incomingGain).
    static func gains(progress: Double, mode: TransitionMode) -> (Float, Float) {
        let t = min(max(progress, 0.0), 1.0)
        let smooth = (mode == .smart) ? (t * t * (3.0 - 2.0 * t)) : t
        let outGain = Float(cos(smooth * .pi * 0.5))
        let inGain = Float(sin(smooth * .pi * 0.5))
        return (min(max(outGain, 0), 1), min(max(inGain, 0), 1))
    }
}
