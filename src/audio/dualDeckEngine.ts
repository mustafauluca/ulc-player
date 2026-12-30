import { analyzeAudioBuffer } from './bpmAnalyzer';
import { AudioTrack, CrossfadePlan } from '../types/ulc';

export interface PlaybackSnapshot {
  isPlaying: boolean;
  activeTrackId: string | null;
  incomingTrackId: string | null;
  positionMs: number;
  durationMs: number;
  deckAGain: number;
  deckBGain: number;
  crossfadeProgress: number; // 0 = full A, 1 = full B
  isCrossfading: boolean;
}

interface SynthSpec {
  id: string;
  title: string;
  artist: string;
  album: string;
  folder: string;
  fileName: string;
  bpm: number;
  baseFreq: number;
  introSilenceSec: number;
  outroSilenceSec: number;
  fadeOutSec: number;
  durationSec: number;
  coverUrl: string;
}

export const STUDIO_AUDIO_SPECS: SynthSpec[] = [
  {
    id: 'trk_gece_nabzi',
    title: 'Gece Nabzı',
    artist: 'ULC Akustik Laboratuvarı',
    album: 'Analog Oturumlar',
    folder: '/Music/ULC Favoriler',
    fileName: 'gece_nabzi_120bpm.wav',
    bpm: 120,
    baseFreq: 110, // A2
    introSilenceSec: 1.0,
    outroSilenceSec: 1.2,
    fadeOutSec: 3.5,
    durationSec: 22,
    coverUrl: '/src/assets/images/album_amber_pulse_1798662576776.jpg',
  },
  {
    id: 'trk_mavi_ufuk',
    title: 'Mavi Ufuk',
    artist: 'ULC Akustik Laboratuvarı',
    album: 'Analog Oturumlar',
    folder: '/Music/ULC Favoriler',
    fileName: 'mavi_ufuk_124bpm.wav',
    bpm: 124,
    baseFreq: 130.81, // C3
    introSilenceSec: 1.4,
    outroSilenceSec: 0.9,
    fadeOutSec: 3.2,
    durationSec: 22,
    coverUrl: '/src/assets/images/album_cyan_horizon_1798662576758.jpg',
  },
  {
    id: 'trk_bant_kaydi',
    title: 'Bant Kaydı 04',
    artist: 'Stüdyo Makara',
    album: 'Gece Kasetleri',
    folder: '/Music/Elektronik',
    fileName: 'bant_kaydi_04_128bpm.wav',
    bpm: 128,
    baseFreq: 98.0, // G2
    introSilenceSec: 0.8,
    outroSilenceSec: 1.1,
    fadeOutSec: 3.8,
    durationSec: 21,
    coverUrl: '/src/assets/images/album_midnight_tape_1798662577655.jpg',
  },
  {
    id: 'trk_sessiz_oda',
    title: 'Sessiz Oda',
    artist: 'Kayıt Odası 2',
    album: 'Akustik Denemeler',
    folder: '/Music/Akustik',
    fileName: 'sessiz_oda_96bpm.wav',
    bpm: 96,
    baseFreq: 146.83, // D3
    introSilenceSec: 1.5,
    outroSilenceSec: 1.4,
    fadeOutSec: 4.0,
    durationSec: 24,
    coverUrl: '/src/assets/images/album_acoustic_room_1798662578102.jpg',
  },
];

/**
 * Generates real playable WAV AudioBuffers at exact BPMs with real intro silence
 * and smooth outro fade-out so dual-deck crossfade, BPM matching, and silence
 * edge skipping can be genuinely heard and analyzed in-browser.
 */
function renderSynthBuffer(spec: SynthSpec): AudioBuffer {
  const sampleRate = 22050;
  const totalSamples = Math.floor(spec.durationSec * sampleRate);
  const buffer = new AudioBuffer({ length: totalSamples, numberOfChannels: 2, sampleRate });
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const beatSec = 60 / spec.bpm;
  const activeStart = spec.introSilenceSec;
  const activeEnd = spec.durationSec - spec.outroSilenceSec;
  const fadeStart = activeEnd - spec.fadeOutSec;
  const chordRatios = [1, 1.189, 1.498, 1.782]; // minor 7th voicing

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    if (t < activeStart || t > activeEnd) {
      left[i] = 0;
      right[i] = 0;
      continue;
    }

    const relT = t - activeStart;
    const beatPos = relT % beatSec;
    const beatIndex = Math.floor(relT / beatSec);

    // Warm kick drum pulse on each beat
    const kickEnv = Math.exp(-beatPos * 14);
    const kickFreq = 52 + 95 * Math.exp(-beatPos * 32);
    const kick = Math.sin(2 * Math.PI * kickFreq * beatPos) * kickEnv * 0.42;

    // Subtle off-beat hi-hat tick
    const halfBeatPos = (relT + beatSec * 0.5) % beatSec;
    const hatEnv = Math.exp(-halfBeatPos * 48);
    const hatNoise = Math.sin(i * 12.9898) * Math.sin(i * 78.233);
    const hat = hatNoise * hatEnv * 0.06;

    // Warm pulsing bass & ambient pad chord
    const bassFreq = spec.baseFreq * (beatIndex % 8 >= 4 ? 0.891 : 1);
    const bass = Math.sin(2 * Math.PI * bassFreq * relT) * (0.14 + 0.08 * Math.exp(-beatPos * 5));

    let padL = 0;
    let padR = 0;
    for (let c = 0; c < chordRatios.length; c++) {
      const f = spec.baseFreq * 2 * chordRatios[c];
      const detune = c % 2 === 0 ? 1.002 : 0.998;
      padL += Math.sin(2 * Math.PI * f * relT) * 0.055;
      padR += Math.sin(2 * Math.PI * f * detune * relT) * 0.055;
    }

    // Gentle fade-in and real fade-out tail
    let env = 1;
    if (t < activeStart + 0.4) env = (t - activeStart) / 0.4;
    if (t > fadeStart) {
      env = Math.max(0, 1 - (t - fadeStart) / Math.max(0.1, spec.fadeOutSec));
    }

    left[i] = Math.max(-0.95, Math.min(0.95, (kick + hat + bass + padL) * env));
    right[i] = Math.max(-0.95, Math.min(0.95, (kick + hat + bass + padR) * env));
  }

  return buffer;
}

class DualDeckAudioEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private deckASource: AudioBufferSourceNode | null = null;
  private deckBSource: AudioBufferSourceNode | null = null;
  private deckAGain: GainNode | null = null;
  private deckBGain: GainNode | null = null;
  private masterGain: GainNode | null = null;

  private activeTrackId: string | null = null;
  private incomingTrackId: string | null = null;
  private startedAtCtxTime = 0;
  private startOffsetSec = 0;
  private isPlaying = false;
  private isCrossfading = false;
  private crossfadeStartedAt = 0;
  private crossfadeDurationSec = 4;
  private rafId: number | null = null;
  private volume = 0.82;
  private lastPlan: CrossfadePlan | null = null;
  private onCrossfadeTrigger: (() => void) | null = null;
  private onTrackEnded: (() => void) | null = null;
  private onSnapshot: ((snap: PlaybackSnapshot) => void) | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setCallbacks(opts: {
    onSnapshot: (snap: PlaybackSnapshot) => void;
    onCrossfadeTrigger: () => void;
    onTrackEnded: () => void;
  }): void {
    this.onSnapshot = opts.onSnapshot;
    this.onCrossfadeTrigger = opts.onCrossfadeTrigger;
    this.onTrackEnded = opts.onTrackEnded;
  }

  public setPlan(plan: CrossfadePlan | null): void {
    this.lastPlan = plan;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public buildInitialStudioTracks(): AudioTrack[] {
    return STUDIO_AUDIO_SPECS.map((spec) => {
      const buf = renderSynthBuffer(spec);
      this.buffers.set(spec.id, buf);
      const analysis = analyzeAudioBuffer(buf);
      return {
        id: spec.id,
        title: spec.title,
        artist: spec.artist,
        album: spec.album,
        folder: spec.folder,
        fileName: spec.fileName,
        format: 'wav',
        durationMs: Math.round(buf.duration * 1000),
        sizeBytes: buf.length * 4,
        coverUrl: spec.coverUrl,
        liked: spec.id === 'trk_gece_nabzi',
        source: 'studio-synth',
        analysis,
      };
    });
  }

  public async loadLocalFile(file: File, folder = '/Music/Yüklenenler'): Promise<AudioTrack> {
    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this.buffers.set(id, decoded);
    const analysis = analyzeAudioBuffer(decoded);
    const ext = file.name.toLowerCase().endsWith('.wav') ? 'wav' : 'mp3';
    const cleanTitle = file.name.replace(/\.(mp3|wav)$/i, '').replace(/[_-]+/g, ' ');
    const coverChoices = [
      '/src/assets/images/album_amber_pulse_1798662576776.jpg',
      '/src/assets/images/album_cyan_horizon_1798662576758.jpg',
      '/src/assets/images/album_midnight_tape_1798662577655.jpg',
      '/src/assets/images/album_acoustic_room_1798662578102.jpg',
    ];
    return {
      id,
      title: cleanTitle,
      artist: 'Yerel Dosya',
      album: folder.split('/').filter(Boolean).pop() || 'Klasör',
      folder,
      fileName: file.name,
      format: ext,
      durationMs: Math.round(decoded.duration * 1000),
      sizeBytes: file.size,
      coverUrl: coverChoices[cleanTitle.length % coverChoices.length],
      liked: false,
      source: 'local-upload',
      analysis,
    };
  }

  public play(trackId: string, offsetSec = 0): void {
    const ctx = this.ensureContext();
    const buf = this.buffers.get(trackId);
    if (!buf || !this.masterGain) return;

    this.stopSources();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = 1;
    src.connect(gain);
    gain.connect(this.masterGain);

    const safeOffset = Math.max(0, Math.min(buf.duration - 0.1, offsetSec));
    src.start(0, safeOffset);

    this.deckASource = src;
    this.deckAGain = gain;
    this.activeTrackId = trackId;
    this.incomingTrackId = null;
    this.isCrossfading = false;
    this.startedAtCtxTime = ctx.currentTime;
    this.startOffsetSec = safeOffset;
    this.isPlaying = true;
    this.startLoop();
  }

  public startCrossfadeTo(nextTrackId: string, plan: CrossfadePlan): void {
    if (!this.ctx || !this.masterGain || !this.isPlaying) {
      this.play(nextTrackId, plan.incomingStartMs / 1000);
      return;
    }
    const nextBuf = this.buffers.get(nextTrackId);
    if (!nextBuf) return;

    if (this.deckBSource) {
      try {
        this.deckBSource.stop();
        this.deckBSource.disconnect();
      } catch {
        // ignore
      }
    }

    const fadeSec = Math.max(0.5, plan.crossfadeDurationMs / 1000);
    const now = this.ctx.currentTime;

    const srcB = this.ctx.createBufferSource();
    srcB.buffer = nextBuf;
    srcB.playbackRate.setValueAtTime(plan.playbackSpeedRatio, now);
    srcB.playbackRate.linearRampToValueAtTime(1, now + fadeSec);

    const gainB = this.ctx.createGain();
    gainB.gain.setValueAtTime(0.001, now);
    srcB.connect(gainB);
    gainB.connect(this.masterGain);
    srcB.start(now, Math.max(0, Math.min(nextBuf.duration - 0.2, plan.incomingStartMs / 1000)));

    // Equal-power crossfade curves (smooth cosine/sine law)
    const steps = 32;
    const curveA = new Float32Array(steps);
    const curveB = new Float32Array(steps);
    for (let i = 0; i < steps; i++) {
      const p = i / (steps - 1);
      curveA[i] = Math.cos(p * Math.PI * 0.5);
      curveB[i] = Math.sin(p * Math.PI * 0.5);
    }

    if (this.deckAGain) {
      this.deckAGain.gain.cancelScheduledValues(now);
      this.deckAGain.gain.setValueCurveAtTime(curveA, now, fadeSec);
    }
    gainB.gain.setValueCurveAtTime(curveB, now, fadeSec);

    this.deckBSource = srcB;
    this.deckBGain = gainB;
    this.incomingTrackId = nextTrackId;
    this.isCrossfading = true;
    this.crossfadeStartedAt = now;
    this.crossfadeDurationSec = fadeSec;
  }

  public pause(): void {
    if (!this.ctx || !this.isPlaying) return;
    this.startOffsetSec = this.getCurrentPositionSec();
    this.stopSources();
    this.isPlaying = false;
    this.isCrossfading = false;
    this.emitSnapshot();
  }

  public resume(): void {
    if (!this.activeTrackId || this.isPlaying) return;
    this.play(this.activeTrackId, this.startOffsetSec);
  }

  public seek(positionMs: number): void {
    if (!this.activeTrackId) return;
    const sec = Math.max(0, positionMs / 1000);
    if (this.isPlaying) {
      this.play(this.activeTrackId, sec);
    } else {
      this.startOffsetSec = sec;
      this.emitSnapshot();
    }
  }

  public stop(): void {
    this.stopSources();
    this.isPlaying = false;
    this.isCrossfading = false;
    this.startOffsetSec = 0;
    this.emitSnapshot();
  }

  private stopSources(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    for (const s of [this.deckASource, this.deckBSource]) {
      if (s) {
        try {
          s.stop();
          s.disconnect();
        } catch {
          // ignore
        }
      }
    }
    for (const g of [this.deckAGain, this.deckBGain]) {
      if (g) {
        try {
          g.disconnect();
        } catch {
          // ignore
        }
      }
    }
    this.deckASource = null;
    this.deckBSource = null;
    this.deckAGain = null;
    this.deckBGain = null;
  }

  private getCurrentPositionSec(): number {
    if (!this.ctx || !this.isPlaying) return this.startOffsetSec;
    return this.startOffsetSec + (this.ctx.currentTime - this.startedAtCtxTime);
  }

  private startLoop(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    const tick = () => {
      if (!this.isPlaying || !this.ctx || !this.activeTrackId) return;

      const buf = this.buffers.get(this.activeTrackId);
      const durMs = buf ? buf.duration * 1000 : 0;
      const posMs = Math.min(durMs, this.getCurrentPositionSec() * 1000);

      // Check smart/normal crossfade trigger
      if (!this.isCrossfading && this.lastPlan && this.lastPlan.appliedMode !== 'off') {
        if (posMs >= this.lastPlan.startTriggerMs && durMs > 0) {
          this.onCrossfadeTrigger?.();
        }
      }

      // Check completion of active crossfade -> promote Deck B to Deck A
      if (this.isCrossfading && this.incomingTrackId) {
        const elapsed = this.ctx.currentTime - this.crossfadeStartedAt;
        if (elapsed >= this.crossfadeDurationSec) {
          if (this.deckASource) {
            try {
              this.deckASource.stop();
              this.deckASource.disconnect();
            } catch {
              // ignore
            }
          }
          if (this.deckAGain) {
            try {
              this.deckAGain.disconnect();
            } catch {
              // ignore
            }
          }
          this.deckASource = this.deckBSource;
          this.deckAGain = this.deckBGain;
          this.deckBSource = null;
          this.deckBGain = null;
          this.activeTrackId = this.incomingTrackId;
          this.incomingTrackId = null;
          this.isCrossfading = false;
          this.startedAtCtxTime = this.crossfadeStartedAt;
          this.startOffsetSec = (this.lastPlan?.incomingStartMs ?? 0) / 1000;
          this.onTrackEnded?.();
        }
      } else if (!this.isCrossfading && posMs >= durMs - 40 && durMs > 0) {
        this.onTrackEnded?.();
      }

      this.emitSnapshot();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private emitSnapshot(): void {
    const buf = this.activeTrackId ? this.buffers.get(this.activeTrackId) : null;
    const durationMs = buf ? buf.duration * 1000 : 0;
    const positionMs = Math.min(durationMs, Math.max(0, this.getCurrentPositionSec() * 1000));

    let crossfadeProgress = 0;
    let deckAGain = this.isPlaying ? 1 : 0;
    let deckBGain = 0;

    if (this.isCrossfading && this.ctx) {
      crossfadeProgress = Math.max(
        0,
        Math.min(1, (this.ctx.currentTime - this.crossfadeStartedAt) / Math.max(0.1, this.crossfadeDurationSec))
      );
      deckAGain = Math.cos(crossfadeProgress * Math.PI * 0.5);
      deckBGain = Math.sin(crossfadeProgress * Math.PI * 0.5);
    }

    this.onSnapshot?.({
      isPlaying: this.isPlaying,
      activeTrackId: this.activeTrackId,
      incomingTrackId: this.incomingTrackId,
      positionMs,
      durationMs,
      deckAGain,
      deckBGain,
      crossfadeProgress,
      isCrossfading: this.isCrossfading,
    });
  }
}

export const dualDeckEngine = new DualDeckAudioEngine();
