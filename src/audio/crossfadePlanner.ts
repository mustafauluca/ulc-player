import { CrossfadePlan, SmartOptions, TrackAnalysis, TransitionMode } from '../types/ulc';

export function buildCrossfadePlan(params: {
  mode: TransitionMode;
  requestedDurationSec: number;
  outgoingDurationMs: number;
  outgoing: TrackAnalysis | null;
  incoming: TrackAnalysis | null;
  smartOptions: SmartOptions;
}): CrossfadePlan {
  const { mode, requestedDurationSec, outgoingDurationMs, outgoing, incoming, smartOptions } = params;
  const clampedSec = Math.max(1, Math.min(12, requestedDurationSec));
  const safeCrossfadeMs = Math.min(
    clampedSec * 1000,
    Math.max(500, Math.floor(outgoingDurationMs * 0.45))
  );

  if (mode === 'off') {
    return {
      appliedMode: 'off',
      crossfadeDurationMs: 0,
      startTriggerMs: outgoingDurationMs,
      incomingStartMs: 0,
      playbackSpeedRatio: 1,
      fallbackReason: null,
    };
  }

  const normalStart = Math.max(0, outgoingDurationMs - safeCrossfadeMs);
  if (mode === 'normal') {
    return {
      appliedMode: 'normal',
      crossfadeDurationMs: safeCrossfadeMs,
      startTriggerMs: normalStart,
      incomingStartMs: 0,
      playbackSpeedRatio: 1,
      fallbackReason: null,
    };
  }

  if (!outgoing && !incoming) {
    return {
      appliedMode: 'normal',
      crossfadeDurationMs: safeCrossfadeMs,
      startTriggerMs: normalStart,
      incomingStartMs: 0,
      playbackSpeedRatio: 1,
      fallbackReason: 'Analiz verisi bulunamadı; normal crossfade geçişine dönüldü.',
    };
  }

  let speedRatio = 1;
  let smartApplied = false;

  // (a) BPM eşleştirme (öncelikli)
  if (smartOptions.matchBpmPriority && outgoing?.bpm && incoming?.bpm) {
    const diff = Math.abs(outgoing.bpm - incoming.bpm);
    if (diff <= 14) {
      speedRatio = Math.max(0.92, Math.min(1.08, incoming.bpm / outgoing.bpm));
      smartApplied = true;
    }
  }

  // (c) Sessiz baş ve son kısımları atla
  const incomingStartMs = smartOptions.skipSilenceEdges
    ? Math.max(0, Math.min(12000, incoming?.introSilenceMs ?? 0))
    : 0;

  const effectiveEndMs =
    smartOptions.skipSilenceEdges && outgoing
      ? Math.max(safeCrossfadeMs, outgoingDurationMs - outgoing.outroSilenceMs)
      : outgoingDurationMs;

  // (b) Şarkının kendi fade-out'u başlamadan önce crossfade
  const fadeAnchorMs =
    smartOptions.avoidTrackFadeOut && outgoing?.fadeOutStartMs !== null && outgoing?.fadeOutStartMs !== undefined
      ? Math.min(effectiveEndMs, outgoing.fadeOutStartMs)
      : effectiveEndMs;

  if (smartOptions.avoidTrackFadeOut && outgoing?.fadeOutStartMs !== null && outgoing?.fadeOutStartMs !== undefined) {
    smartApplied = true;
  }

  if (
    smartOptions.skipSilenceEdges &&
    ((outgoing?.outroSilenceMs ?? 0) > 250 || incomingStartMs > 250)
  ) {
    smartApplied = true;
  }

  if (!smartApplied) {
    return {
      appliedMode: 'normal',
      crossfadeDurationMs: safeCrossfadeMs,
      startTriggerMs: normalStart,
      incomingStartMs: 0,
      playbackSpeedRatio: 1,
      fallbackReason: 'Uygun BPM / fade-out / sessizlik eşleşmesi yok; normal geçiş kullanıldı.',
    };
  }

  return {
    appliedMode: 'smart',
    crossfadeDurationMs: safeCrossfadeMs,
    startTriggerMs: Math.max(0, fadeAnchorMs - safeCrossfadeMs),
    incomingStartMs,
    playbackSpeedRatio: Number(speedRatio.toFixed(3)),
    fallbackReason: null,
  };
}
