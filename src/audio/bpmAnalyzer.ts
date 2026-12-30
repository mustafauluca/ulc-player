import { TrackAnalysis } from '../types/ulc';

export function normalizeBpm(raw: number): number {
  let b = raw;
  while (b < 75) b *= 2;
  while (b > 175) b /= 2;
  return Math.max(70, Math.min(180, Math.round(b)));
}

export function analyzeAudioBuffer(buffer: AudioBuffer): TrackAnalysis {
  const sampleRate = buffer.sampleRate;
  const durationMs = Math.round(buffer.duration * 1000);
  const length = buffer.length;
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;

  // Compute waveform peaks (64 buckets for visual display)
  const bucketCount = 64;
  const bucketSize = Math.max(1, Math.floor(length / bucketCount));
  const waveformPeaks: number[] = [];
  for (let b = 0; b < bucketCount; b++) {
    const start = b * bucketSize;
    const end = Math.min(length, start + bucketSize);
    let maxVal = 0;
    const step = Math.max(1, Math.floor((end - start) / 256));
    for (let i = start; i < end; i += step) {
      const sample = ch1 ? (Math.abs(ch0[i]) + Math.abs(ch1[i])) * 0.5 : Math.abs(ch0[i]);
      if (sample > maxVal) maxVal = sample;
    }
    waveformPeaks.push(Math.min(1, maxVal));
  }

  // Energy envelope (~20ms frames)
  const frameSize = Math.max(256, Math.floor(sampleRate / 50));
  const frameCount = Math.floor(length / frameSize);
  if (frameCount < 16) {
    return {
      bpm: null,
      introSilenceMs: 0,
      outroSilenceMs: 0,
      fadeOutStartMs: null,
      waveformPeaks,
    };
  }

  const energy = new Float32Array(frameCount);
  let peakEnergy = 0;
  for (let i = 0; i < frameCount; i++) {
    let sumSq = 0;
    const offset = i * frameSize;
    for (let j = 0; j < frameSize; j += 2) {
      const s = ch1 ? (ch0[offset + j] + ch1[offset + j]) * 0.5 : ch0[offset + j];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / (frameSize / 2));
    energy[i] = rms;
    if (rms > peakEnergy) peakEnergy = rms;
  }

  if (peakEnergy < 1e-4) {
    return {
      bpm: null,
      introSilenceMs: durationMs,
      outroSilenceMs: 0,
      fadeOutStartMs: null,
      waveformPeaks,
    };
  }

  const msPerFrame = (frameSize * 1000) / sampleRate;
  const silenceThreshold = peakEnergy * 0.06;
  let firstAudible = 0;
  while (firstAudible < frameCount && energy[firstAudible] <= silenceThreshold) {
    firstAudible++;
  }
  let lastAudible = frameCount - 1;
  while (lastAudible > firstAudible && energy[lastAudible] <= silenceThreshold) {
    lastAudible--;
  }

  const introSilenceMs = Math.round(firstAudible * msPerFrame);
  const outroSilenceMs = Math.round((frameCount - 1 - lastAudible) * msPerFrame);

  // Fade-out detection: look back up to 12 seconds for steady drop below 48% peak RMS
  const fadeLookback = Math.min(lastAudible - firstAudible, Math.floor(12000 / msPerFrame));
  let fadeOutStartMs: number | null = null;
  const fadeThreshold = peakEnergy * 0.48;
  for (let i = lastAudible; i >= Math.max(firstAudible, lastAudible - fadeLookback); i--) {
    if (energy[i] >= fadeThreshold) {
      const candidateMs = Math.round(i * msPerFrame);
      const tailSpan = durationMs - outroSilenceMs - candidateMs;
      if (tailSpan >= 1200 && tailSpan <= 16000) {
        fadeOutStartMs = candidateMs;
      }
      break;
    }
  }

  // Onset envelope + autocorrelation in 70-180 BPM range
  const onset = new Float32Array(frameCount);
  for (let i = 1; i < frameCount; i++) {
    onset[i] = Math.max(0, energy[i] - energy[i - 1]);
  }

  const fps = sampleRate / frameSize;
  const minLag = Math.max(2, Math.floor((fps * 60) / 180));
  const maxLag = Math.min(Math.floor(frameCount / 2), Math.floor((fps * 60) / 70));

  let bestLag = -1;
  let bestScore = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    for (let i = lag; i < frameCount; i++) {
      corr += onset[i] * onset[i - lag];
    }
    if (corr > bestScore) {
      bestScore = corr;
      bestLag = lag;
    }
  }

  const bpm = bestLag > 0 && bestScore > 0 ? normalizeBpm((fps * 60) / bestLag) : null;

  return {
    bpm,
    introSilenceMs,
    outroSilenceMs,
    fadeOutStartMs,
    waveformPeaks,
  };
}
