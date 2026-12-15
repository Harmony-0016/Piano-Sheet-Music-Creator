import {
  SALAMANDER_SAMPLES,
  SAMPLE_CDN_BASES,
  computeAcousticVoiceParams,
  findNearestSample,
  type PianoSampleSpec,
} from './pianoSampler';
import {
  resolveTiedPlaybackEvents,
  type ResolvedPlaybackEvent,
} from './scoreOperations';
import {
  getBeatsPerMeasure,
  midiToFrequency,
} from './theory';
import type { ScoreDocument } from './types';

export interface PlaybackProgress {
  isPlaying: boolean;
  currentBeat: number;
  measureIndex: number;
  beatInMeasure: number;
  elapsedSeconds: number;
  activeNoteIds: string[];
  activeMidiNotes: number[];
}

type ScheduledNote = ResolvedPlaybackEvent;

/**
 * True Acoustic Concert Grand Piano Engine & Scheduler
 *
 * Plays genuine multi-sampled Yamaha C5 Concert Grand Piano recordings
 * (Salamander Grand Piano, sampled every minor third across all 88 keys A0–C8)
 * with velocity-sensitive hammer brightness filtering, realistic damper release
 * and sustain pedal resonance, bench-perspective stereo imaging, and subtle
 * concert-hall room ambience. Includes an offline-only warm acoustic fallback.
 */
class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private inputBus: BiquadFilterNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.82;

  // Real Yamaha C5 Grand Piano sample storage
  private rawBuffers: Map<number, ArrayBuffer> = new Map();
  private decodedBuffers: Map<number, AudioBuffer> = new Map();
  private inFlightFetches: Map<number, Promise<ArrayBuffer | null>> = new Map();
  private inFlightDecodes: Map<number, Promise<AudioBuffer | null>> = new Map();
  private preloadStarted = false;
  private corePreloadPromise: Promise<void> | null = null;

  private isPlaying = false;
  private playSessionId = 0;
  private rafId: number | null = null;
  private schedulerTimer: number | null = null;

  private score: ScoreDocument | null = null;
  private scheduledNotes: ScheduledNote[] = [];
  private scheduledIndex = 0;
  private nextMetronomeBeat = 0;
  private metronomeEnabled = false;
  private loopEnabled = false;

  private rangeStartBeat = 0;
  private rangeEndBeat = 0;
  private playOriginAudioTime = 0;
  private playOriginBeat = 0;
  private pausedBeat = 0;

  private activeVoices: Set<{ stop: (time?: number) => void }> = new Set();
  private onProgress: ((progress: PlaybackProgress) => void) | null = null;

  private createConcertHallImpulse(ctx: AudioContext): AudioBuffer {
    const duration = 1.45;
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i += 1) {
        const t = i / ctx.sampleRate;
        const decay = Math.exp(-t * 3.4) * (1 - Math.exp(-t * 90));
        const noise = Math.random() * 2 - 1;
        lp = lp * 0.68 + noise * 0.32;
        data[i] = lp * decay * 0.36;
      }
      const reflections = ch === 0 ? [0.012, 0.021, 0.033] : [0.014, 0.025, 0.037];
      reflections.forEach((sec, idx) => {
        const sampleIdx = Math.floor(sec * ctx.sampleRate);
        if (sampleIdx < length) {
          data[sampleIdx] += (0.16 - idx * 0.04) * (ch === 0 ? 1 : -1);
        }
      });
    }
    return impulse;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Subtle soundboard warmth that complements the real Yamaha C5 recordings
      this.inputBus = ctx.createBiquadFilter();
      this.inputBus.type = 'peaking';
      this.inputBus.frequency.value = 195;
      this.inputBus.Q.value = 0.7;
      this.inputBus.gain.value = 1.1;

      this.dryBus = ctx.createGain();
      this.dryBus.gain.value = 0.92;

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createConcertHallImpulse(ctx);

      this.wetBus = ctx.createGain();
      this.wetBus.gain.value = 0.14;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 3.5;
      this.compressor.attack.value = 0.01;
      this.compressor.release.value = 0.22;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.inputBus.connect(this.dryBus);
      this.inputBus.connect(convolver);
      convolver.connect(this.wetBus);

      this.dryBus.connect(this.compressor);
      this.wetBus.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      // Decode any samples already prefetched before user gesture
      this.decodeAvailableRawBuffers(ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Wait for user gesture
      });
    }

    if (!this.preloadStarted) {
      this.preloadSamples();
    }

    return this.ctx;
  }

  /**
   * Prefetches real Yamaha C5 Concert Grand Piano recordings in the background
   * (core C2–C6 range first, followed by outer bass and extreme treble octaves).
   */
  public preloadSamples(): void {
    if (typeof window === 'undefined' || this.preloadStarted) return;
    this.preloadStarted = true;

    const prioritySpecs = SALAMANDER_SAMPLES.filter((s) => s.priority);
    const outerSpecs = SALAMANDER_SAMPLES.filter((s) => !s.priority);

    this.corePreloadPromise = this.fetchBatch(prioritySpecs, 6).then(() => {
      void this.fetchBatch(outerSpecs, 4);
    });
  }

  public getSampleLoadStats(): {
    fetchedCount: number;
    decodedCount: number;
    totalCount: number;
    isRealPianoReady: boolean;
  } {
    return {
      fetchedCount: this.rawBuffers.size,
      decodedCount: this.decodedBuffers.size,
      totalCount: SALAMANDER_SAMPLES.length,
      isRealPianoReady: this.decodedBuffers.size > 0 || this.rawBuffers.size > 0,
    };
  }

  private async fetchBatch(specs: PianoSampleSpec[], concurrency: number): Promise<void> {
    const queue = [...specs];
    const worker = async () => {
      while (queue.length > 0) {
        const next = queue.shift();
        if (!next) break;
        await this.fetchSampleSpec(next);
      }
    };
    const workers = Array.from({ length: Math.min(concurrency, specs.length) }, () => worker());
    await Promise.all(workers);
  }

  private fetchSampleSpec(spec: PianoSampleSpec): Promise<ArrayBuffer | null> {
    const existing = this.rawBuffers.get(spec.midi);
    if (existing) return Promise.resolve(existing);

    const inflight = this.inFlightFetches.get(spec.midi);
    if (inflight) return inflight;

    const task = (async () => {
      for (const baseUrl of SAMPLE_CDN_BASES) {
        try {
          const response = await fetch(`${baseUrl}/${spec.file}`, { mode: 'cors' });
          if (!response.ok) continue;
          const arrayBuf = await response.arrayBuffer();
          if (arrayBuf.byteLength < 1024) continue;

          this.rawBuffers.set(spec.midi, arrayBuf);
          if (this.ctx) {
            void this.decodeSample(this.ctx, spec.midi, arrayBuf);
          }
          return arrayBuf;
        } catch {
          // Try fallback CDN
        }
      }
      return null;
    })().finally(() => {
      this.inFlightFetches.delete(spec.midi);
    });

    this.inFlightFetches.set(spec.midi, task);
    return task;
  }

  private decodeAvailableRawBuffers(ctx: AudioContext): void {
    for (const [midi, raw] of this.rawBuffers.entries()) {
      if (!this.decodedBuffers.has(midi)) {
        void this.decodeSample(ctx, midi, raw);
      }
    }
  }

  private decodeSample(
    ctx: AudioContext,
    midi: number,
    raw: ArrayBuffer
  ): Promise<AudioBuffer | null> {
    const existing = this.decodedBuffers.get(midi);
    if (existing) return Promise.resolve(existing);

    const inflight = this.inFlightDecodes.get(midi);
    if (inflight) return inflight;

    // Pass a sliced copy because decodeAudioData detaches the ArrayBuffer
    const copy = raw.slice(0);
    const task = ctx
      .decodeAudioData(copy)
      .then((audioBuffer) => {
        this.decodedBuffers.set(midi, audioBuffer);
        return audioBuffer;
      })
      .catch(() => null)
      .finally(() => {
        this.inFlightDecodes.delete(midi);
      });

    this.inFlightDecodes.set(midi, task);
    return task;
  }

  private findClosestSpec(midi: number): PianoSampleSpec {
    const clamped = Math.max(21, Math.min(108, Math.round(midi)));
    let best = SALAMANDER_SAMPLES[0];
    let bestDist = Math.abs(clamped - best.midi);
    for (const spec of SALAMANDER_SAMPLES) {
      const d = Math.abs(clamped - spec.midi);
      if (d < bestDist) {
        best = spec;
        bestDist = d;
      }
    }
    return best;
  }

  private async ensureSampleReadyForMidi(
    ctx: AudioContext,
    midi: number,
    timeoutMs = 1200
  ): Promise<boolean> {
    if (this.decodedBuffers.size > 0) return true;
    const spec = this.findClosestSpec(midi);
    const loadTask = (async () => {
      const raw = await this.fetchSampleSpec(spec);
      if (!raw) return false;
      const decoded = await this.decodeSample(ctx, spec.midi, raw);
      return Boolean(decoded);
    })();
    const timeoutTask = new Promise<boolean>((resolve) => {
      window.setTimeout(() => resolve(false), timeoutMs);
    });
    return Promise.race([loadTask, timeoutTask]);
  }

  private async ensureCoreSamplesReady(ctx: AudioContext, timeoutMs = 1500): Promise<void> {
    this.preloadSamples();
    this.decodeAvailableRawBuffers(ctx);

    const prioritySpecs = SALAMANDER_SAMPLES.filter((s) => s.priority);
    const decodedPriorityCount = prioritySpecs.filter((s) =>
      this.decodedBuffers.has(s.midi)
    ).length;
    if (decodedPriorityCount >= 8) return;

    const waitTask = (async () => {
      if (this.corePreloadPromise) {
        await this.corePreloadPromise;
      }
      const decodePromises = prioritySpecs.map((spec) => {
        const raw = this.rawBuffers.get(spec.midi);
        return raw ? this.decodeSample(ctx, spec.midi, raw) : Promise.resolve(null);
      });
      await Promise.all(decodePromises);
    })();

    const timeoutTask = new Promise<void>((resolve) => {
      window.setTimeout(resolve, timeoutMs);
    });

    await Promise.race([waitTask, timeoutTask]);
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public setMetronome(enabled: boolean): void {
    this.metronomeEnabled = enabled;
  }

  public setLoop(enabled: boolean): void {
    this.loopEnabled = enabled;
  }

  public setProgressListener(listener: ((progress: PlaybackProgress) => void) | null): void {
    this.onProgress = listener;
  }

  /**
   * Triggers a real recorded Yamaha C5 Concert Grand Piano voice across all 88 keys (A0–C8).
   */
  public triggerPianoVoice(
    midi: number,
    startTime: number,
    durationSec: number,
    velocity = 0.72,
    sustain = false
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.inputBus) return;

    const now = Math.max(startTime, ctx.currentTime);
    const match = findNearestSample(midi, this.decodedBuffers.keys());

    // Ensure the exact local zone sample is fetched & decoded if not yet ready
    const idealSpec = this.findClosestSpec(midi);
    if (!this.decodedBuffers.has(idealSpec.midi)) {
      void this.fetchSampleSpec(idealSpec).then((raw) => {
        if (raw && this.ctx) void this.decodeSample(this.ctx, idealSpec.midi, raw);
      });
    }

    if (match) {
      const buffer = this.decodedBuffers.get(match.sampleMidi);
      if (buffer) {
        this.triggerSampledGrandVoice(
          ctx,
          buffer,
          match.playbackRate,
          midi,
          now,
          durationSec,
          velocity,
          sustain
        );
        return;
      }
    }

    // Offline-only fallback if no real sample could be fetched
    this.triggerOfflineFallbackVoice(ctx, midi, now, durationSec, velocity, sustain);
  }

  private triggerSampledGrandVoice(
    ctx: AudioContext,
    buffer: AudioBuffer,
    playbackRate: number,
    midi: number,
    startTime: number,
    durationSec: number,
    velocity: number,
    sustain: boolean
  ): void {
    if (!this.inputBus) return;

    const params = computeAcousticVoiceParams(midi, velocity, durationSec, sustain);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(playbackRate, startTime);

    // Velocity-sensitive acoustic felt-hammer brightness filter
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.Q.value = 0.55;
    toneFilter.frequency.setValueAtTime(params.filterHz, startTime);

    const voiceGain = ctx.createGain();
    const noteOffTime = startTime + params.holdSec;
    const sampleDurationSec = buffer.duration / playbackRate;
    const stopTime = Math.min(startTime + sampleDurationSec, noteOffTime + params.releaseSec);

    // Zero-click micro-attack preserving the authentic recorded hammer transient
    voiceGain.gain.setValueAtTime(0.0001, startTime);
    voiceGain.gain.linearRampToValueAtTime(params.gain, startTime + 0.0025);
    voiceGain.gain.setValueAtTime(params.gain, noteOffTime);

    // Natural felt damper release (or long sustained resonance tail)
    const releaseEnd = Math.max(noteOffTime + 0.08, stopTime);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);

    const panner =
      typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

    source.connect(toneFilter);
    toneFilter.connect(voiceGain);
    if (panner) {
      panner.pan.setValueAtTime(params.pan, startTime);
      voiceGain.connect(panner);
      panner.connect(this.inputBus);
    } else {
      voiceGain.connect(this.inputBus);
    }

    source.start(startTime);
    source.stop(releaseEnd + 0.04);

    const handle = {
      stop: (stopAt?: number) => {
        try {
          const t = stopAt ?? ctx.currentTime;
          voiceGain.gain.cancelScheduledValues(t);
          voiceGain.gain.setTargetAtTime(0.0001, t, 0.035);
          source.stop(t + 0.14);
        } catch {
          // Already stopped
        }
      },
    };

    this.activeVoices.add(handle);
    source.onended = () => {
      this.activeVoices.delete(handle);
      source.disconnect();
      toneFilter.disconnect();
      voiceGain.disconnect();
      panner?.disconnect();
    };
  }

  /**
   * Warm offline-only fallback voice used strictly when the device has no network
   * connection to load the recorded Yamaha C5 samples.
   */
  private triggerOfflineFallbackVoice(
    ctx: AudioContext,
    midi: number,
    now: number,
    durationSec: number,
    velocity: number,
    sustain: boolean
  ): void {
    if (!this.inputBus) return;
    const params = computeAcousticVoiceParams(midi, velocity, durationSec, sustain);
    const f0 = midiToFrequency(params.clampedMidi);
    const noteOff = now + params.holdSec;
    const stopTime = noteOff + params.releaseSec;

    const voiceGain = ctx.createGain();
    const amp = params.gain * 0.22;
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(amp, now + 0.006);
    voiceGain.gain.exponentialRampToValueAtTime(Math.max(0.0005, amp * 0.35), noteOff);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, Math.max(noteOff + 0.06, stopTime));

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(Math.min(3600, params.filterHz * 0.45), now);
    toneFilter.frequency.exponentialRampToValueAtTime(
      Math.max(320, f0 * 2.2),
      Math.max(now + 0.25, stopTime)
    );

    const oscs: OscillatorNode[] = [];
    const partials = [
      { k: 1, g: 0.72, d: 0 },
      { k: 1, g: 0.36, d: 0.8 },
      { k: 2, g: 0.34, d: -0.3 },
      { k: 3, g: 0.16, d: 0.4 },
    ];
    for (const p of partials) {
      const freq = p.k * f0;
      if (freq > ctx.sampleRate * 0.42) continue;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (p.d !== 0) osc.detune.setValueAtTime(p.d, now);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(p.g, now);
      osc.connect(pg);
      pg.connect(toneFilter);
      osc.start(now);
      osc.stop(stopTime + 0.04);
      oscs.push(osc);
    }

    toneFilter.connect(voiceGain);
    voiceGain.connect(this.inputBus);

    const handle = {
      stop: (stopAt?: number) => {
        try {
          const t = stopAt ?? ctx.currentTime;
          voiceGain.gain.cancelScheduledValues(t);
          voiceGain.gain.setTargetAtTime(0.0001, t, 0.03);
          oscs.forEach((o) => o.stop(t + 0.1));
        } catch {
          // Already stopped
        }
      },
    };
    this.activeVoices.add(handle);
    if (oscs[0]) {
      oscs[0].onended = () => {
        this.activeVoices.delete(handle);
        toneFilter.disconnect();
        voiceGain.disconnect();
      };
    }
  }

  /** Warm wooden mechanical metronome click (no electronic beep) */
  private triggerMetronomeClick(startTime: number, accented: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = Math.max(startTime, ctx.currentTime);
    const length = Math.floor(ctx.sampleRate * 0.025);
    const noiseBuf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const env = Math.exp((-i / length) * 7.5);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(accented ? 1580 : 1120, now);
    filter.Q.value = 5.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(accented ? 0.34 : 0.2, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.03);
  }

  public previewNote(midi: number, durationSec = 0.85, velocity = 0.72): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.decodedBuffers.size > 0) {
      this.triggerPianoVoice(midi, ctx.currentTime, durationSec, velocity, false);
      return;
    }

    // On the very first click of a cold load, wait briefly for the real piano sample to decode
    void this.ensureSampleReadyForMidi(ctx, midi, 900).then(() => {
      if (!this.ctx) return;
      this.triggerPianoVoice(midi, this.ctx.currentTime, durationSec, velocity, false);
    });
  }

  public previewChord(midiNotes: number[], durationSec = 1.4, velocity = 0.66): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const triggerAll = () => {
      if (!this.ctx) return;
      const base = this.ctx.currentTime;
      midiNotes.forEach((midi, idx) => {
        this.triggerPianoVoice(midi, base + idx * 0.022, durationSec, velocity, true);
      });
    };

    if (this.decodedBuffers.size > 0) {
      triggerAll();
      return;
    }

    void this.ensureCoreSamplesReady(ctx, 1100).then(triggerAll);
  }

  private compileScoreEvents(score: ScoreDocument): ScheduledNote[] {
    return resolveTiedPlaybackEvents(score);
  }

  public play(
    score: ScoreDocument,
    options?: { startMeasureIndex?: number; endMeasureIndex?: number; startBeat?: number }
  ): void {
    this.stop(false);
    const ctx = this.ensureContext();
    const sessionId = ++this.playSessionId;

    this.score = score;
    const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
    const totalBeats = score.measures.length * beatsPerMeasure;

    const rangeStart =
      options?.startMeasureIndex !== undefined
        ? Math.max(0, options.startMeasureIndex) * beatsPerMeasure
        : 0;
    const rangeEnd =
      options?.endMeasureIndex !== undefined
        ? Math.min(score.measures.length, options.endMeasureIndex + 1) * beatsPerMeasure
        : totalBeats;

    const initialBeat =
      options?.startBeat !== undefined
        ? Math.max(rangeStart, Math.min(rangeEnd - 0.01, options.startBeat))
        : rangeStart;

    this.rangeStartBeat = rangeStart;
    this.rangeEndBeat = Math.max(rangeStart + beatsPerMeasure, rangeEnd);
    this.scheduledNotes = this.compileScoreEvents(score);
    this.scheduledIndex = this.scheduledNotes.findIndex(
      (n) => n.startBeat >= initialBeat - 0.001
    );
    if (this.scheduledIndex === -1) this.scheduledIndex = this.scheduledNotes.length;

    this.nextMetronomeBeat = Math.ceil(initialBeat - 0.001);
    this.playOriginBeat = initialBeat;
    this.isPlaying = true;

    const startClockAndSchedule = () => {
      if (!this.isPlaying || this.playSessionId !== sessionId) return;
      const activeCtx = this.ctx;
      this.playOriginAudioTime = activeCtx
        ? activeCtx.currentTime + 0.04
        : performance.now() / 1000;
      this.scheduleAhead();
      this.schedulerTimer = window.setInterval(() => this.scheduleAhead(), 35);
      this.startProgressLoop();
    };

    // If real Yamaha C5 samples are already decoded, start with zero delay;
    // otherwise wait briefly so the opening notes play with the genuine grand piano.
    if (!ctx || this.decodedBuffers.size >= 4) {
      startClockAndSchedule();
    } else {
      this.emitProgress(initialBeat);
      void this.ensureCoreSamplesReady(ctx, 1400).then(startClockAndSchedule);
    }
  }

  public pause(): void {
    if (!this.isPlaying || !this.score) return;
    this.playSessionId += 1;
    this.pausedBeat = this.getCurrentBeat();
    this.clearTimersAndVoices();
    this.isPlaying = false;
    this.emitProgress(this.pausedBeat);
  }

  public stop(resetBeat = true): void {
    this.playSessionId += 1;
    this.clearTimersAndVoices();
    this.isPlaying = false;
    if (resetBeat) {
      this.pausedBeat = 0;
      this.emitProgress(0);
    }
  }

  public getPausedBeat(): number {
    return this.pausedBeat;
  }

  private clearTimersAndVoices(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    for (const voice of this.activeVoices) {
      voice.stop();
    }
    this.activeVoices.clear();
  }

  private getCurrentBeat(): number {
    if (!this.score) return 0;
    const secPerBeat = 60 / Math.max(40, this.score.tempo);
    const now = this.ctx ? this.ctx.currentTime : performance.now() / 1000;
    const elapsedSec = Math.max(0, now - this.playOriginAudioTime);
    return this.playOriginBeat + elapsedSec / secPerBeat;
  }

  private scheduleAhead(): void {
    if (!this.isPlaying || !this.score) return;
    const ctx = this.ctx;
    const secPerBeat = 60 / Math.max(40, this.score.tempo);
    const now = ctx ? ctx.currentTime : performance.now() / 1000;
    const lookaheadSec = 0.18;
    const currentBeat = this.getCurrentBeat();
    const horizonBeat = currentBeat + lookaheadSec / secPerBeat;

    if (this.metronomeEnabled && ctx) {
      const beatsPerMeasure = getBeatsPerMeasure(this.score.timeSignature);
      while (
        this.nextMetronomeBeat <= horizonBeat &&
        this.nextMetronomeBeat < this.rangeEndBeat
      ) {
        const clickTime =
          this.playOriginAudioTime +
          (this.nextMetronomeBeat - this.playOriginBeat) * secPerBeat;
        const beatInBar = Math.round(this.nextMetronomeBeat % beatsPerMeasure);
        this.triggerMetronomeClick(clickTime, beatInBar === 0);
        this.nextMetronomeBeat += 1;
      }
    }

    while (this.scheduledIndex < this.scheduledNotes.length) {
      const evt = this.scheduledNotes[this.scheduledIndex];
      if (evt.startBeat >= this.rangeEndBeat) {
        this.scheduledIndex = this.scheduledNotes.length;
        break;
      }
      if (evt.startBeat > horizonBeat) break;

      if (ctx) {
        const triggerTime =
          this.playOriginAudioTime + (evt.startBeat - this.playOriginBeat) * secPerBeat;
        const durationSec = Math.max(0.08, evt.gateBeats * secPerBeat);
        this.triggerPianoVoice(evt.midi, triggerTime, durationSec, evt.velocity, evt.sustain);
      }
      this.scheduledIndex += 1;
    }

    if (currentBeat >= this.rangeEndBeat) {
      if (this.loopEnabled) {
        this.playOriginBeat = this.rangeStartBeat;
        this.playOriginAudioTime = now + 0.03;
        this.scheduledIndex = this.scheduledNotes.findIndex(
          (n) => n.startBeat >= this.rangeStartBeat - 0.001
        );
        if (this.scheduledIndex === -1) this.scheduledIndex = this.scheduledNotes.length;
        this.nextMetronomeBeat = Math.ceil(this.rangeStartBeat - 0.001);
      } else {
        this.stop(true);
      }
    }
  }

  private startProgressLoop(): void {
    const tick = () => {
      if (!this.isPlaying || !this.score) return;
      const beat = Math.min(this.rangeEndBeat, this.getCurrentBeat());
      this.emitProgress(beat);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private emitProgress(currentBeat: number): void {
    if (!this.onProgress || !this.score) return;
    const beatsPerMeasure = getBeatsPerMeasure(this.score.timeSignature);
    const measureIndex = Math.min(
      this.score.measures.length - 1,
      Math.max(0, Math.floor(currentBeat / beatsPerMeasure))
    );
    const beatInMeasure = Math.max(0, currentBeat - measureIndex * beatsPerMeasure);
    const secPerBeat = 60 / Math.max(40, this.score.tempo);

    const activeNoteIds: string[] = [];
    const activeMidiNotes: number[] = [];

    if (this.isPlaying) {
      for (const evt of this.scheduledNotes) {
        if (currentBeat >= evt.startBeat && currentBeat < evt.startBeat + evt.gateBeats) {
          activeMidiNotes.push(evt.midi);
          let matchedMember = false;
          for (const span of evt.memberSpans) {
            if (currentBeat >= span.startBeat && currentBeat < span.endBeat) {
              activeNoteIds.push(span.id);
              matchedMember = true;
            }
          }
          if (!matchedMember) {
            activeNoteIds.push(evt.id);
          }
        }
      }
    }

    this.onProgress({
      isPlaying: this.isPlaying,
      currentBeat,
      measureIndex,
      beatInMeasure,
      elapsedSeconds: currentBeat * secPerBeat,
      activeNoteIds,
      activeMidiNotes,
    });
  }
}

export const pianoAudioEngine = new PianoAudioEngine();
