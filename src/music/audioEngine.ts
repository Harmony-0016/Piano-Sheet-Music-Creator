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
 * Acoustic Concert Grand Piano Synthesizer & Scheduler
 *
 * Uses pure additive sine partials with steel-string inharmonicity, triple-string
 * unison beating, per-partial frequency-dependent decay, wool-felt hammer noise
 * transient, wooden soundboard body EQ, and a synthesized concert hall impulse
 * response — avoiding harsh electronic waveforms.
 */
class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private bodyEqLow: BiquadFilterNode | null = null;
  private bodyEqHigh: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private hammerNoiseBuffer: AudioBuffer | null = null;
  private volume = 0.82;

  private isPlaying = false;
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

  private createHammerNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Soft pink-ish felt noise (running average softens harsh white hiss)
    let prev = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      prev = prev * 0.72 + white * 0.28;
      // Natural hammer contact envelope baked into buffer
      const env = Math.pow(1 - i / length, 2.2);
      data[i] = prev * env;
    }
    return buffer;
  }

  private createConcertHallImpulse(ctx: AudioContext): AudioBuffer {
    const duration = 1.65;
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i += 1) {
        const t = i / ctx.sampleRate;
        // Exponential room decay with warm air damping
        const decay = Math.exp(-t * 3.1) * (1 - Math.exp(-t * 85));
        const noise = Math.random() * 2 - 1;
        // Low-pass smooth the tail so reverb sounds like wood & air, never metallic
        lp = lp * 0.62 + noise * 0.38;
        data[i] = lp * decay * 0.42;
      }
      // Subtle early lid reflections (11ms, 19ms, 29ms)
      const reflections = ch === 0 ? [0.011, 0.019, 0.031] : [0.013, 0.023, 0.035];
      reflections.forEach((sec, idx) => {
        const sampleIdx = Math.floor(sec * ctx.sampleRate);
        if (sampleIdx < length) {
          data[sampleIdx] += (0.22 - idx * 0.05) * (ch === 0 ? 1 : -1);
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

      this.hammerNoiseBuffer = this.createHammerNoiseBuffer(ctx);

      // Wooden grand piano soundboard warmth & natural top-end silkiness
      this.bodyEqLow = ctx.createBiquadFilter();
      this.bodyEqLow.type = 'peaking';
      this.bodyEqLow.frequency.value = 230;
      this.bodyEqLow.Q.value = 0.75;
      this.bodyEqLow.gain.value = 2.8;

      this.bodyEqHigh = ctx.createBiquadFilter();
      this.bodyEqHigh.type = 'highshelf';
      this.bodyEqHigh.frequency.value = 4600;
      this.bodyEqHigh.gain.value = -4.5;

      this.dryBus = ctx.createGain();
      this.dryBus.gain.value = 0.86;

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createConcertHallImpulse(ctx);

      this.wetBus = ctx.createGain();
      this.wetBus.gain.value = 0.24;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -13;
      this.compressor.knee.value = 20;
      this.compressor.ratio.value = 4.5;
      this.compressor.attack.value = 0.008;
      this.compressor.release.value = 0.22;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.volume;

      // Routing: voices -> bodyEqLow -> bodyEqHigh -> (dryBus + convolver->wetBus) -> compressor -> masterGain -> destination
      this.bodyEqLow.connect(this.bodyEqHigh);
      this.bodyEqHigh.connect(this.dryBus);
      this.bodyEqHigh.connect(convolver);
      convolver.connect(this.wetBus);

      this.dryBus.connect(this.compressor);
      this.wetBus.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Wait for user gesture
      });
    }
    return this.ctx;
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
   * Synthesizes a realistic acoustic concert grand piano note across the full 88-key range (A0–C8).
   */
  public triggerPianoVoice(
    midi: number,
    startTime: number,
    durationSec: number,
    velocity = 0.72,
    sustain = false
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.bodyEqLow) return;

    const clampedMidi = Math.max(21, Math.min(108, Math.round(midi)));
    const now = Math.max(startTime, ctx.currentTime);
    const f0 = midiToFrequency(clampedMidi);
    const vel = Math.max(0.18, Math.min(1, velocity));

    // Normalized position along the 88-key keyboard (0 = A0, 1 = C8)
    const keyPos = (clampedMidi - 21) / 87;
    // Upper strings (above F#6, MIDI 90) are naturally undamped on a real grand piano
    const isUndampedTreble = clampedMidi >= 90;

    // Natural string decay scales smoothly from long resonant bass (~4.8s) to short sparkling high treble (~0.9s)
    const naturalRingSec = 4.6 * Math.pow(0.19, keyPos);
    const holdSec = Math.max(0.1, durationSec);
    const releaseSec = sustain || isUndampedTreble
      ? Math.min(naturalRingSec, holdSec + 1.85)
      : Math.min(0.42, 0.18 + (1 - keyPos) * 0.22);
    const noteOffTime = now + holdSec;
    const stopTime = Math.min(now + naturalRingSec + 0.4, noteOffTime + releaseSec);

    // Master envelope for this voice (smooth damper release on key-up)
    const voiceGain = ctx.createGain();
    const overallAmp = (0.24 - keyPos * 0.06) * Math.pow(vel, 1.15);
    voiceGain.gain.setValueAtTime(0.0001, now);
    // Soft felt hammer attack (~5ms in treble, ~10ms in deep bass)
    const attackSec = 0.0045 + (1 - keyPos) * 0.0055;
    voiceGain.gain.linearRampToValueAtTime(overallAmp, now + attackSec);

    // Two-stage acoustic string decay (prompt sound -> singing aftersound)
    const promptTime = now + Math.min(holdSec * 0.55, 0.16 + (1 - keyPos) * 0.35);
    voiceGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0008, overallAmp * (0.56 - keyPos * 0.12)),
      promptTime
    );
    voiceGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0005, overallAmp * 0.28),
      Math.max(promptTime + 0.05, noteOffTime)
    );
    // Damper release or pedal tail
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, Math.max(noteOffTime + 0.06, stopTime));

    // Gentle stereo panning like sitting at the piano bench (bass slightly left, treble slightly right)
    const panner =
      typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime((keyPos - 0.5) * 0.48, now);
      voiceGain.connect(panner);
      panner.connect(this.bodyEqLow);
    } else {
      voiceGain.connect(this.bodyEqLow);
    }

    // Steel string stiffness inharmonicity B: slightly higher on bass & extreme treble
    const inharmonicityB = 0.00009 + Math.pow(keyPos, 2.6) * 0.00055;

    // Acoustic piano partial amplitudes & per-partial decay multipliers
    // Deep bass notes rely more strongly on 2nd–5th harmonics; high treble is purer fundamental
    const bassBoost = Math.max(0, 1 - keyPos * 2.2);
    const brightness = 0.45 + vel * 0.72;
    const partialSpecs = [
      { k: 1, amp: 1.0 - bassBoost * 0.38, decayMul: 1.0, detuneCents: 0 },
      // Second string of unison choir for authentic grand piano beating warmth
      { k: 1, amp: (0.48 - bassBoost * 0.12), decayMul: 0.96, detuneCents: 0.85 + keyPos * 0.7 },
      { k: 2, amp: (0.42 + bassBoost * 0.42) * brightness, decayMul: 0.68, detuneCents: -0.4 },
      { k: 3, amp: (0.21 + bassBoost * 0.34) * brightness, decayMul: 0.46, detuneCents: 0.5 },
      { k: 4, amp: (0.11 + bassBoost * 0.24) * brightness, decayMul: 0.31, detuneCents: -0.6 },
      { k: 5, amp: (0.055 + bassBoost * 0.16) * brightness, decayMul: 0.21, detuneCents: 0.4 },
      { k: 6, amp: (0.028 + bassBoost * 0.10) * brightness, decayMul: 0.15, detuneCents: 0 },
    ];

    const oscNodes: OscillatorNode[] = [];
    const nyquistLimit = ctx.sampleRate * 0.43;

    for (const spec of partialSpecs) {
      const partialFreq =
        spec.k * f0 * Math.sqrt(1 + inharmonicityB * spec.k * spec.k);
      if (partialFreq > nyquistLimit || spec.amp < 0.008) continue;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(partialFreq, now);
      if (spec.detuneCents !== 0) {
        osc.detune.setValueAtTime(spec.detuneCents, now);
      }

      const pGain = ctx.createGain();
      const partialDecayTime = Math.max(
        0.09,
        Math.min(stopTime - now, naturalRingSec * spec.decayMul)
      );
      pGain.gain.setValueAtTime(spec.amp, now);
      pGain.gain.exponentialRampToValueAtTime(
        Math.max(0.0001, spec.amp * 0.015),
        now + partialDecayTime
      );

      osc.connect(pGain);
      pGain.connect(voiceGain);
      osc.start(now);
      osc.stop(stopTime + 0.03);
      oscNodes.push(osc);
    }

    // Organic wool-felt hammer contact transient (filtered soft noise, zero electronic beep)
    let hammerSource: AudioBufferSourceNode | null = null;
    if (this.hammerNoiseBuffer) {
      hammerSource = ctx.createBufferSource();
      hammerSource.buffer = this.hammerNoiseBuffer;

      const hammerFilter = ctx.createBiquadFilter();
      hammerFilter.type = 'bandpass';
      hammerFilter.frequency.setValueAtTime(
        Math.min(3400, Math.max(320, f0 * 2.4 + 360 * vel)),
        now
      );
      hammerFilter.Q.value = 1.1;

      const hammerGain = ctx.createGain();
      const hammerAmp = (0.09 + vel * 0.14) * (0.75 + keyPos * 0.35);
      hammerGain.gain.setValueAtTime(hammerAmp, now);
      hammerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

      hammerSource.connect(hammerFilter);
      hammerFilter.connect(hammerGain);
      hammerGain.connect(voiceGain);
      hammerSource.start(now);
      hammerSource.stop(now + 0.045);
    }

    const handle = {
      stop: (stopAt?: number) => {
        try {
          const t = stopAt ?? ctx.currentTime;
          voiceGain.gain.cancelScheduledValues(t);
          voiceGain.gain.setTargetAtTime(0.0001, t, 0.03);
          for (const osc of oscNodes) {
            osc.stop(t + 0.12);
          }
          hammerSource?.stop(t + 0.04);
        } catch {
          // Already stopped
        }
      },
    };

    this.activeVoices.add(handle);
    const primaryOsc = oscNodes[0];
    if (primaryOsc) {
      primaryOsc.onended = () => {
        this.activeVoices.delete(handle);
        voiceGain.disconnect();
        panner?.disconnect();
      };
    }
  }

  /** Soft wooden mechanical metronome tick */
  private triggerMetronomeClick(startTime: number, accented: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = Math.max(startTime, ctx.currentTime);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accented ? 1120 : 840, now);
    osc.frequency.exponentialRampToValueAtTime(accented ? 680 : 540, now + 0.018);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(accented ? 0.11 : 0.065, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public previewNote(midi: number, durationSec = 0.85, velocity = 0.72): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.triggerPianoVoice(midi, ctx.currentTime, durationSec, velocity, false);
  }

  public previewChord(midiNotes: number[], durationSec = 1.4, velocity = 0.66): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const base = ctx.currentTime;
    midiNotes.forEach((midi, idx) => {
      this.triggerPianoVoice(midi, base + idx * 0.022, durationSec, velocity, true);
    });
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
    this.playOriginAudioTime = ctx ? ctx.currentTime + 0.04 : performance.now() / 1000;
    this.isPlaying = true;

    this.scheduleAhead();
    this.schedulerTimer = window.setInterval(() => this.scheduleAhead(), 35);
    this.startProgressLoop();
  }

  public pause(): void {
    if (!this.isPlaying || !this.score) return;
    this.pausedBeat = this.getCurrentBeat();
    this.clearTimersAndVoices();
    this.isPlaying = false;
    this.emitProgress(this.pausedBeat);
  }

  public stop(resetBeat = true): void {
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
