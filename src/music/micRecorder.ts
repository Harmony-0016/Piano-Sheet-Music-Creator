import {
  PianoNoteTracker,
  dbSpectrumToLinear,
  detectPolyphonicPitchesFromSpectrum,
  identifyChordLabel,
  type RecordedNoteEvent,
} from './pianoTranscriber';

export type MicRecorderPhase =
  | 'idle'
  | 'requesting'
  | 'countin'
  | 'recording'
  | 'review'
  | 'error';

export interface MicRecordingSnapshot {
  phase: MicRecorderPhase;
  countInBeat: number;
  countInTotal: number;
  elapsedSec: number;
  rmsLevel: number;
  waveform: number[];
  liveMidis: number[];
  liveChordLabel: string;
  capturedCount: number;
  errorMessage: string | null;
}

export interface MicStartConfig {
  tempo: number;
  beatsPerMeasure: number;
  countInBars: 0 | 1;
  sensitivity: number;
}

/**
 * Browser Microphone Piano Capture Controller.
 *
 * Explicitly requests user microphone permission with speech-oriented filters
 * disabled (no echo cancellation, noise suppression, or AGC) so acoustic piano
 * sustain and harmonic overtones stay intact for polyphonic FFT transcription.
 */
export class MicPianoRecorder {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private dbBuffer: Float32Array<ArrayBuffer> | null = null;
  private timeBuffer: Float32Array<ArrayBuffer> | null = null;
  private pollTimer: number | null = null;
  private countInTimer: number | null = null;

  private tracker = new PianoNoteTracker({
    confirmFrames: 2,
    releaseFrames: 2,
    minDurationSec: 0.08,
  });

  private phase: MicRecorderPhase = 'idle';
  private sensitivity = 0.58;
  private recordingStartPerfMs = 0;
  private lastSnapshot: MicRecordingSnapshot = this.makeIdleSnapshot();
  private onUpdate: ((snap: MicRecordingSnapshot) => void) | null = null;

  public setListener(listener: ((snap: MicRecordingSnapshot) => void) | null): void {
    this.onUpdate = listener;
  }

  public setSensitivity(value: number): void {
    this.sensitivity = Math.max(0.1, Math.min(1, value));
  }

  public getSnapshot(): MicRecordingSnapshot {
    return this.lastSnapshot;
  }

  public async start(config: MicStartConfig): Promise<boolean> {
    this.cleanupHardware();
    this.tracker.reset();
    this.sensitivity = config.sensitivity;

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      this.emit({
        ...this.makeIdleSnapshot(),
        phase: 'error',
        errorMessage:
          'Microphone recording is not supported in this browser context. Please open Partitura over HTTPS or localhost.',
      });
      return false;
    }

    this.emit({
      ...this.makeIdleSnapshot(),
      phase: 'requesting',
    });

    try {
      // Disable voice-call DSP filters so acoustic piano resonance is preserved cleanly
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
        video: false,
      });

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach((t) => t.stop());
        throw new Error('Web Audio API is unavailable in this browser.');
      }

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const sourceNode = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 8192;
      analyser.smoothingTimeConstant = 0.42;
      analyser.minDecibels = -96;
      analyser.maxDecibels = -8;
      sourceNode.connect(analyser);

      this.stream = stream;
      this.ctx = ctx;
      this.sourceNode = sourceNode;
      this.analyser = analyser;
      this.dbBuffer = new Float32Array(new ArrayBuffer(analyser.frequencyBinCount * 4));
      this.timeBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));

      const countInBeats = config.countInBars > 0 ? Math.max(1, Math.round(config.beatsPerMeasure)) : 0;
      if (countInBeats > 0) {
        this.runCountIn(config.tempo, countInBeats);
      } else {
        this.beginTrackingLoop();
      }
      return true;
    } catch (err) {
      this.cleanupHardware();
      const message = this.formatPermissionError(err);
      this.emit({
        ...this.makeIdleSnapshot(),
        phase: 'error',
        errorMessage: message,
      });
      return false;
    }
  }

  public stopAndCollect(): RecordedNoteEvent[] {
    const endSec =
      this.recordingStartPerfMs > 0
        ? Math.max(0, (performance.now() - this.recordingStartPerfMs) / 1000)
        : 0;
    const events = this.tracker.flush(endSec);
    this.cleanupHardware();
    this.emit({
      ...this.makeIdleSnapshot(),
      phase: 'review',
      elapsedSec: endSec,
      capturedCount: events.length,
    });
    return events;
  }

  public cancel(): void {
    this.cleanupHardware();
    this.tracker.reset();
    this.emit(this.makeIdleSnapshot());
  }

  private runCountIn(tempo: number, totalBeats: number): void {
    const beatMs = Math.max(250, Math.round((60 / Math.max(40, tempo)) * 1000));
    let beat = 1;

    const tickCountIn = () => {
      this.playSoftWoodClick(beat === 1);
      this.emit({
        ...this.makeIdleSnapshot(),
        phase: 'countin',
        countInBeat: beat,
        countInTotal: totalBeats,
      });

      if (beat >= totalBeats) {
        this.countInTimer = window.setTimeout(() => {
          this.countInTimer = null;
          this.beginTrackingLoop();
        }, beatMs);
      } else {
        beat += 1;
        this.countInTimer = window.setTimeout(tickCountIn, beatMs);
      }
    };

    tickCountIn();
  }

  private beginTrackingLoop(): void {
    this.tracker.reset();
    this.recordingStartPerfMs = performance.now();
    this.phase = 'recording';

    this.pollTimer = window.setInterval(() => {
      this.sampleFrame();
    }, 35);
    this.sampleFrame();
  }

  private sampleFrame(): void {
    if (!this.analyser || !this.ctx || !this.dbBuffer || !this.timeBuffer) return;

    this.analyser.getFloatFrequencyData(this.dbBuffer);
    this.analyser.getFloatTimeDomainData(this.timeBuffer);

    // Compute RMS input level & 48-point monochrome waveform strip
    let sumSq = 0;
    const n = this.timeBuffer.length;
    for (let i = 0; i < n; i += 1) {
      const s = this.timeBuffer[i];
      sumSq += s * s;
    }
    const rms = Math.min(1, Math.sqrt(sumSq / n) * 4.2);

    const waveformPoints = 48;
    const stride = Math.max(1, Math.floor(n / waveformPoints));
    const waveform: number[] = [];
    for (let i = 0; i < waveformPoints; i += 1) {
      let peak = 0;
      const start = i * stride;
      for (let j = start; j < Math.min(n, start + stride); j += 4) {
        const abs = Math.abs(this.timeBuffer[j]);
        if (abs > peak) peak = abs;
      }
      waveform.push(Math.min(1, peak * 3.2));
    }

    const linear = dbSpectrumToLinear(this.dbBuffer);
    const detected = detectPolyphonicPitchesFromSpectrum(linear, {
      sampleRate: this.ctx.sampleRate,
      fftSize: this.analyser.fftSize,
      sensitivity: this.sensitivity,
      maxPolyphony: 6,
    });

    const elapsedSec = Math.max(0, (performance.now() - this.recordingStartPerfMs) / 1000);
    const liveMidis = this.tracker.processFrame(elapsedSec, detected);
    const liveChordLabel = identifyChordLabel(liveMidis);

    this.emit({
      phase: 'recording',
      countInBeat: 0,
      countInTotal: 0,
      elapsedSec,
      rmsLevel: rms,
      waveform,
      liveMidis,
      liveChordLabel,
      capturedCount: this.tracker.getEventCount(),
      errorMessage: null,
    });
  }

  private playSoftWoodClick(accented: boolean): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.022);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 7.5);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(accented ? 1560 : 1100, now);
    filter.Q.value = 5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(accented ? 0.28 : 0.16, now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.025);
  }

  private cleanupHardware(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.countInTimer !== null) {
      window.clearTimeout(this.countInTimer);
      this.countInTimer = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.sourceNode = null;
    }
    this.analyser = null;
    this.dbBuffer = null;
    this.timeBuffer = null;

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {
        // Ignore close errors
      });
      this.ctx = null;
    }
  }

  private formatPermissionError(err: unknown): string {
    if (err instanceof DOMException) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        return 'Microphone permission was denied. Allow microphone access in your browser address bar, then try again.';
      }
      if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        return 'No microphone device was detected. Connect a microphone and try again.';
      }
      if (err.name === 'NotReadableError') {
        return 'Your microphone is currently in use by another application. Close it and try again.';
      }
    }
    return err instanceof Error
      ? err.message
      : 'Unable to access microphone. Please check browser permissions.';
  }

  private makeIdleSnapshot(): MicRecordingSnapshot {
    return {
      phase: 'idle',
      countInBeat: 0,
      countInTotal: 0,
      elapsedSec: 0,
      rmsLevel: 0,
      waveform: Array(48).fill(0),
      liveMidis: [],
      liveChordLabel: '',
      capturedCount: 0,
      errorMessage: null,
    };
  }

  private emit(snapshot: MicRecordingSnapshot): void {
    this.phase = snapshot.phase;
    this.lastSnapshot = snapshot;
    this.onUpdate?.(snapshot);
  }
}
