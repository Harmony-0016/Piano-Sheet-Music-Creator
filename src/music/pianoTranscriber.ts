import {
  PIANO_MAX_MIDI,
  PIANO_MIN_MIDI,
  formatPitchLabel,
  getBeatsPerMeasure,
  midiToFrequency,
  midiToPitchAndAccidental,
} from './theory';
import type {
  Clef,
  MeasureData,
  NoteDuration,
  NoteEvent,
  ScoreDocument,
  ScoreSlur,
} from './types';

export type QuantizeGrid = 'quarter' | 'eighth' | 'sixteenth';

export interface SpectrumDetectionOptions {
  sampleRate: number;
  fftSize: number;
  /** Minimum normalized magnitude threshold (0.01–0.25). Lower = more sensitive. */
  sensitivity?: number;
  /** Maximum simultaneous notes extracted per frame (1–6). */
  maxPolyphony?: number;
  minMidi?: number;
  maxMidi?: number;
}

export interface DetectedSpectralPitch {
  midi: number;
  score: number;
  fundamentalEnergy: number;
}

export interface RecordedNoteEvent {
  midi: number;
  startSec: number;
  endSec: number;
  velocity: number;
  peakEnergy: number;
}

export interface DurationSegment {
  duration: NoteDuration;
  dotted: boolean;
  beats: number;
}

export interface TranscribeOptions {
  quantizeGrid: QuantizeGrid;
  mode: 'append' | 'replace';
  /** Maximum gap (in seconds) between raw note release and next onset to qualify as a legato slur. */
  legatoGapSec?: number;
  /** Maximum onset spread (in seconds) to snap simultaneous notes into a vertical chord. */
  chordWindowSec?: number;
}

export interface TranscriptionSummary {
  noteCount: number;
  chordCount: number;
  tieCount: number;
  slurCount: number;
  measuresAdded: number;
  lowestMidi: number | null;
  highestMidi: number | null;
  octaveRangeLabel: string;
}

export interface TranscriptionResult {
  score: ScoreDocument;
  summary: TranscriptionSummary;
  firstAddedMeasureIndex: number;
}

const HARMONIC_WEIGHTS = [1.0, 0.72, 0.52, 0.36, 0.24, 0.16] as const;
const SUBTRACTION_TEMPLATE = [1.0, 0.62, 0.42, 0.28, 0.18, 0.12] as const;
const INHARMONICITY_B = 0.00012;

const QUANTIZE_STEP_BEATS: Record<QuantizeGrid, number> = {
  quarter: 1,
  eighth: 0.5,
  sixteenth: 0.25,
};

const STANDARD_DURATIONS: readonly DurationSegment[] = [
  { duration: 'whole', dotted: false, beats: 4 },
  { duration: 'half', dotted: true, beats: 3 },
  { duration: 'half', dotted: false, beats: 2 },
  { duration: 'quarter', dotted: true, beats: 1.5 },
  { duration: 'quarter', dotted: false, beats: 1 },
  { duration: 'eighth', dotted: true, beats: 0.75 },
  { duration: 'eighth', dotted: false, beats: 0.5 },
  { duration: 'sixteenth', dotted: false, beats: 0.25 },
];

const CHORD_PATTERNS: ReadonlyArray<{ intervals: readonly number[]; label: string }> = [
  { intervals: [0, 4, 7], label: 'Major' },
  { intervals: [0, 3, 7], label: 'Minor' },
  { intervals: [0, 3, 6], label: 'Dim' },
  { intervals: [0, 4, 8], label: 'Aug' },
  { intervals: [0, 2, 7], label: 'Sus2' },
  { intervals: [0, 5, 7], label: 'Sus4' },
  { intervals: [0, 4, 7, 11], label: 'Maj7' },
  { intervals: [0, 4, 7, 10], label: '7' },
  { intervals: [0, 3, 7, 10], label: 'm7' },
  { intervals: [0, 3, 6, 10], label: 'm7b5' },
  { intervals: [0, 3, 6, 9], label: 'Dim7' },
  { intervals: [0, 4, 7, 9], label: '6' },
  { intervals: [0, 3, 7, 9], label: 'm6' },
];

const PC_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

/**
 * Sample local spectral peak amplitude near a target frequency (within ±half-semitone)
 * to tolerate slight piano stretch tuning and FFT bin quantization.
 */
function samplePeakNearFreq(
  spectrum: Float32Array,
  freqHz: number,
  binHz: number
): number {
  const centerBin = freqHz / binHz;
  const maxBin = spectrum.length - 1;
  if (centerBin < 1 || centerBin >= maxBin) return 0;

  // ±3.2% frequency window (approx half a semitone), minimum ±1 bin
  const tolBins = Math.max(1, Math.min(4, Math.round((freqHz * 0.032) / binHz)));
  const lo = Math.max(1, Math.floor(centerBin) - tolBins);
  const hi = Math.min(maxBin, Math.ceil(centerBin) + tolBins);

  let peak = 0;
  for (let b = lo; b <= hi; b += 1) {
    if (spectrum[b] > peak) peak = spectrum[b];
  }
  return peak;
}

/**
 * Subtracts a detected note's harmonic template from the residual spectrum
 * so additional simultaneous chord tones and octaves remain cleanly separable.
 */
function subtractHarmonicTemplate(
  residual: Float32Array,
  midi: number,
  fundamentalAmp: number,
  binHz: number
): void {
  const f0 = midiToFrequency(midi);
  const maxBin = residual.length - 1;

  for (let h = 1; h <= SUBTRACTION_TEMPLATE.length; h += 1) {
    const fh = h * f0 * Math.sqrt(1 + INHARMONICITY_B * h * h);
    const centerBin = fh / binHz;
    if (centerBin >= maxBin) break;

    const tolBins = Math.max(1, Math.min(4, Math.round((fh * 0.032) / binHz)));
    const lo = Math.max(1, Math.floor(centerBin) - tolBins);
    const hi = Math.min(maxBin, Math.ceil(centerBin) + tolBins);

    // Find actual peak in this harmonic band, then attenuate proportionally
    let bandPeak = 0;
    for (let b = lo; b <= hi; b += 1) {
      if (residual[b] > bandPeak) bandPeak = residual[b];
    }

    const predicted = fundamentalAmp * SUBTRACTION_TEMPLATE[h - 1];
    const reduction = Math.min(bandPeak, predicted * 1.05);
    if (reduction <= 0 || bandPeak <= 0) continue;

    const scaleKeep = Math.max(0, 1 - reduction / bandPeak);
    for (let b = lo; b <= hi; b += 1) {
      residual[b] *= scaleKeep;
    }
  }
}

/**
 * Computes piano harmonic comb support for a candidate MIDI pitch against a linear magnitude spectrum.
 */
function scoreCandidateMidi(
  spectrum: Float32Array,
  midi: number,
  binHz: number
): { score: number; fundamental: number; harmonicsPresent: number } {
  const f0 = midiToFrequency(midi);
  const nyquist = (spectrum.length - 1) * binHz;
  if (f0 >= nyquist) return { score: 0, fundamental: 0, harmonicsPresent: 0 };

  let weightedSum = 0;
  let weightTotal = 0;
  let fundamental = 0;
  let harmonicsPresent = 0;

  // Low piano strings (A0–C2) have weaker fundamentals and stronger 2nd–4th harmonics
  const isDeepBass = midi < 36;

  for (let h = 1; h <= HARMONIC_WEIGHTS.length; h += 1) {
    const fh = h * f0 * Math.sqrt(1 + INHARMONICITY_B * h * h);
    if (fh >= nyquist * 0.96) break;

    const amp = samplePeakNearFreq(spectrum, fh, binHz);
    const weight = isDeepBass && h === 1 ? 0.65 : HARMONIC_WEIGHTS[h - 1];
    weightedSum += amp * weight;
    weightTotal += weight;

    if (h === 1) fundamental = amp;
    if (amp > 0.008) harmonicsPresent += 1;
  }

  if (weightTotal <= 0) return { score: 0, fundamental: 0, harmonicsPresent: 0 };

  // Require real fundamental energy (or 2nd+3rd for sub-bass strings below C2)
  const f2 = samplePeakNearFreq(spectrum, 2 * f0, binHz);
  if (!isDeepBass && fundamental < 0.008) {
    return { score: 0, fundamental, harmonicsPresent };
  }
  if (isDeepBass && Math.max(fundamental, f2) < 0.01) {
    return { score: 0, fundamental, harmonicsPresent };
  }

  // Slight preference for notes with rich multi-harmonic support over isolated sine noise
  const harmonicSupportFactor = midi >= 88 ? 1.0 : harmonicsPresent >= 2 ? 1.0 : 0.58;
  return {
    score: (weightedSum / weightTotal) * harmonicSupportFactor,
    fundamental: Math.max(fundamental, isDeepBass ? f2 * 0.85 : 0),
    harmonicsPresent,
  };
}

/**
 * Polyphonic piano pitch & chord extractor using Iterative Harmonic Summation
 * and Spectral Subtraction across the full 88-key range (A0–C8).
 *
 * Explicitly disambiguates played octaves (e.g. C4 + C5) from natural 2nd
 * harmonics by verifying independent odd-harmonic energy in the residual spectrum.
 */
export function detectPolyphonicPitchesFromSpectrum(
  linearMagnitudes: Float32Array,
  options: SpectrumDetectionOptions
): DetectedSpectralPitch[] {
  const {
    sampleRate,
    fftSize,
    sensitivity = 0.55,
    maxPolyphony = 6,
    minMidi = PIANO_MIN_MIDI,
    maxMidi = PIANO_MAX_MIDI,
  } = options;

  const binHz = sampleRate / fftSize;
  const residual = new Float32Array(linearMagnitudes);

  // Measure overall peak to establish dynamic noise floor
  let globalPeak = 0;
  for (let i = 1; i < residual.length; i += 1) {
    if (residual[i] > globalPeak) globalPeak = residual[i];
  }

  // Sensitivity 0..1 maps to noise floor 0.09..0.015
  const clampedSens = Math.max(0.05, Math.min(1, sensitivity));
  const absFloor = 0.095 - clampedSens * 0.078;
  if (globalPeak < absFloor) return [];

  const detected: DetectedSpectralPitch[] = [];
  const chosenSet = new Set<number>();

  for (let voice = 0; voice < maxPolyphony; voice += 1) {
    let bestMidi = -1;
    let bestScore = 0;
    let bestFund = 0;

    for (let midi = minMidi; midi <= maxMidi; midi += 1) {
      if (chosenSet.has(midi)) continue;
      // Avoid immediate ±1 semitone spectral bleed from an already-picked strong voice
      if (chosenSet.has(midi - 1) || chosenSet.has(midi + 1)) continue;

      const res = scoreCandidateMidi(residual, midi, binHz);
      if (res.score > bestScore) {
        bestScore = res.score;
        bestMidi = midi;
        bestFund = res.fundamental;
      }
    }

    const relThreshold = voice === 0 ? absFloor * 0.45 : Math.max(absFloor * 0.5, globalPeak * 0.14);
    if (bestMidi === -1 || bestScore < relThreshold) break;

    // Sub-octave correction: if candidate is an octave above an unpicked note whose
    // fundamental is strong in residual, prefer the true lower fundamental first
    const subOctave = bestMidi - 12;
    if (subOctave >= minMidi && !chosenSet.has(subOctave)) {
      const subRes = scoreCandidateMidi(residual, subOctave, binHz);
      if (subRes.fundamental > bestFund * 0.48 && subRes.score > bestScore * 0.78) {
        bestMidi = subOctave;
        bestScore = subRes.score;
        bestFund = subRes.fundamental;
      }
    }

    // Upper-octave harmonic rejection: if an octave below was already chosen,
    // require genuinely independent odd-harmonic (3rd harmonic) or strong residual energy
    if (chosenSet.has(bestMidi - 12)) {
      const f0 = midiToFrequency(bestMidi);
      const h3 = samplePeakNearFreq(residual, 3 * f0, binHz);
      const hasIndependentOctave =
        bestMidi >= 88
          ? bestFund >= globalPeak * 0.28
          : bestFund >= globalPeak * 0.22 && h3 >= bestFund * 0.18;
      if (!hasIndependentOctave) {
        // Suppress residual false octave peak and continue searching for real chord tones
        subtractHarmonicTemplate(residual, bestMidi, bestFund, binHz);
        continue;
      }
    }

    // Twelfth (octave + fifth, +19 semitones) harmonic ghost rejection
    if (chosenSet.has(bestMidi - 19)) {
      const f0 = midiToFrequency(bestMidi);
      const h2 = samplePeakNearFreq(residual, 2 * f0, binHz);
      if (h2 < bestFund * 0.22) {
        subtractHarmonicTemplate(residual, bestMidi, bestFund, binHz);
        continue;
      }
    }

    chosenSet.add(bestMidi);
    detected.push({
      midi: bestMidi,
      score: bestScore,
      fundamentalEnergy: bestFund,
    });

    subtractHarmonicTemplate(residual, bestMidi, bestFund, binHz);
  }

  return detected.sort((a, b) => a.midi - b.midi);
}

/**
 * Converts a Web Audio AnalyserNode float dB spectrum (-100..0 dB) into linear 0..1 magnitudes.
 */
export function dbSpectrumToLinear(dbBins: Float32Array): Float32Array {
  const out = new Float32Array(dbBins.length);
  for (let i = 0; i < dbBins.length; i += 1) {
    const db = dbBins[i];
    if (!Number.isFinite(db) || db <= -96) {
      out[i] = 0;
    } else {
      out[i] = Math.pow(10, db / 20);
    }
  }
  return out;
}

/**
 * Identifies a readable chord or interval label from currently active MIDI pitches.
 */
export function identifyChordLabel(midis: number[]): string {
  const unique = [...new Set(midis)].sort((a, b) => a - b);
  if (unique.length === 0) return '';
  if (unique.length === 1) {
    const { pitch, accidental } = midiToPitchAndAccidental(unique[0], 'C');
    return formatPitchLabel(pitch, accidental);
  }

  const pitchClasses = [...new Set(unique.map((m) => ((m % 12) + 12) % 12))];
  if (pitchClasses.length === 1) {
    return `${PC_NAMES[pitchClasses[0]]} Octave`;
  }

  if (pitchClasses.length === 2) {
    const interval = (unique[unique.length - 1] - unique[0]) % 12;
    const rootName = PC_NAMES[unique[0] % 12];
    if (interval === 7) return `${rootName}5 (Fifth)`;
    if (interval === 4) return `${rootName} Maj 3rd`;
    if (interval === 3) return `${rootName} Min 3rd`;
    return `${PC_NAMES[unique[0] % 12]} + ${PC_NAMES[unique[1] % 12]}`;
  }

  // Test every pitch class as candidate chord root (prefer bass note first)
  const bassPc = unique[0] % 12;
  const candidateRoots = [bassPc, ...pitchClasses.filter((pc) => pc !== bassPc)];

  for (const root of candidateRoots) {
    const intervals = pitchClasses
      .map((pc) => (pc - root + 12) % 12)
      .sort((a, b) => a - b);

    for (const pattern of CHORD_PATTERNS) {
      if (
        pattern.intervals.length === intervals.length &&
        pattern.intervals.every((val, idx) => val === intervals[idx])
      ) {
        const slash = root !== bassPc ? `/${PC_NAMES[bassPc]}` : '';
        return `${PC_NAMES[root]} ${pattern.label}${slash}`;
      }
    }
  }

  return `${unique.length}-Note Chord`;
}

interface ActiveTrackedNote {
  midi: number;
  startSec: number;
  lastSeenSec: number;
  peakEnergy: number;
  prevEnergy: number;
  missedFrames: number;
}

/**
 * Stateful real-time polyphonic note onset/offset tracker with debounce hysteresis
 * and re-attack detection for repeated piano notes.
 */
export class PianoNoteTracker {
  private pendingCounts: Map<number, { count: number; firstSec: number; energy: number }> =
    new Map();
  private active: Map<number, ActiveTrackedNote> = new Map();
  private completed: RecordedNoteEvent[] = [];

  private readonly confirmFrames: number;
  private readonly releaseFrames: number;
  private readonly minDurationSec: number;

  constructor(options?: {
    confirmFrames?: number;
    releaseFrames?: number;
    minDurationSec?: number;
  }) {
    this.confirmFrames = options?.confirmFrames ?? 2;
    this.releaseFrames = options?.releaseFrames ?? 2;
    this.minDurationSec = options?.minDurationSec ?? 0.08;
  }

  public processFrame(timeSec: number, pitches: DetectedSpectralPitch[]): number[] {
    const currentMap = new Map<number, DetectedSpectralPitch>();
    for (const p of pitches) {
      currentMap.set(p.midi, p);
    }

    // 1. Update already-active notes (check release or repeated-note re-attack)
    for (const [midi, note] of this.active.entries()) {
      const hit = currentMap.get(midi);
      if (hit) {
        // Detect re-struck repeated note: sharp jump in fundamental energy after note settled
        const elapsed = timeSec - note.startSec;
        if (
          elapsed >= 0.14 &&
          note.prevEnergy > 0.001 &&
          hit.score > note.prevEnergy * 1.75 &&
          hit.score > 0.04
        ) {
          this.finalizeNote(note, timeSec);
          this.active.set(midi, {
            midi,
            startSec: timeSec,
            lastSeenSec: timeSec,
            peakEnergy: hit.score,
            prevEnergy: hit.score,
            missedFrames: 0,
          });
        } else {
          note.lastSeenSec = timeSec;
          note.missedFrames = 0;
          if (hit.score > note.peakEnergy) note.peakEnergy = hit.score;
          note.prevEnergy = hit.score;
        }
      } else {
        note.missedFrames += 1;
        if (note.missedFrames >= this.releaseFrames) {
          this.finalizeNote(note, note.lastSeenSec);
          this.active.delete(midi);
        }
      }
    }

    // 2. Track newly appearing candidate pitches with onset confirmation
    for (const [midi, hit] of currentMap.entries()) {
      if (this.active.has(midi)) {
        this.pendingCounts.delete(midi);
        continue;
      }

      const pending = this.pendingCounts.get(midi);
      if (pending) {
        pending.count += 1;
        pending.energy = Math.max(pending.energy, hit.score);
        if (pending.count >= this.confirmFrames) {
          this.active.set(midi, {
            midi,
            startSec: pending.firstSec,
            lastSeenSec: timeSec,
            peakEnergy: pending.energy,
            prevEnergy: hit.score,
            missedFrames: 0,
          });
          this.pendingCounts.delete(midi);
        }
      } else if (this.confirmFrames <= 1) {
        this.active.set(midi, {
          midi,
          startSec: timeSec,
          lastSeenSec: timeSec,
          peakEnergy: hit.score,
          prevEnergy: hit.score,
          missedFrames: 0,
        });
      } else {
        this.pendingCounts.set(midi, { count: 1, firstSec: timeSec, energy: hit.score });
      }
    }

    // Clear stale pending candidates not present in this frame
    for (const midi of this.pendingCounts.keys()) {
      if (!currentMap.has(midi)) {
        this.pendingCounts.delete(midi);
      }
    }

    return [...this.active.keys()].sort((a, b) => a - b);
  }

  public flush(endSec: number): RecordedNoteEvent[] {
    for (const note of this.active.values()) {
      this.finalizeNote(note, Math.max(note.lastSeenSec, endSec));
    }
    this.active.clear();
    this.pendingCounts.clear();
    return this.getCompletedEvents();
  }

  public getCompletedEvents(): RecordedNoteEvent[] {
    return [...this.completed].sort((a, b) => a.startSec - b.startSec || a.midi - b.midi);
  }

  public getEventCount(): number {
    return this.completed.length + this.active.size;
  }

  public reset(): void {
    this.pendingCounts.clear();
    this.active.clear();
    this.completed = [];
  }

  private finalizeNote(note: ActiveTrackedNote, endSec: number): void {
    const dur = Math.max(0, endSec - note.startSec);
    if (dur < this.minDurationSec) return;
    const velocity = Math.max(0.35, Math.min(0.96, 0.35 + note.peakEnergy * 2.4));
    this.completed.push({
      midi: note.midi,
      startSec: note.startSec,
      endSec: Math.max(note.startSec + this.minDurationSec, endSec),
      velocity,
      peakEnergy: note.peakEnergy,
    });
  }
}

/**
 * Greedily decomposes any beat span (in multiples of 0.25 beats) into standard
 * musical notation durations (whole, dotted half, half, dotted quarter, quarter,
 * dotted eighth, eighth, sixteenth) suitable for engraving with ties.
 */
export function decomposeDurationIntoSegments(beats: number): DurationSegment[] {
  let remaining = Math.max(0.25, Math.round(beats * 4) / 4);
  const result: DurationSegment[] = [];

  while (remaining >= 0.249) {
    const match =
      STANDARD_DURATIONS.find((d) => d.beats <= remaining + 0.001) ??
      STANDARD_DURATIONS[STANDARD_DURATIONS.length - 1];
    result.push({ ...match });
    remaining = Math.round((remaining - match.beats) * 4) / 4;
  }

  return result;
}

interface ClusteredEvent {
  midi: number;
  rawStartSec: number;
  rawEndSec: number;
  quantizedStartBeat: number;
  quantizedDurationBeats: number;
  chordGroupId: number;
  clef: Clef;
}

/**
 * Converts recorded polyphonic piano events into engraved grand-staff measures,
 * automatically resolving chords, 88-key octaves & clefs, cross-barline and
 * compound-duration ties, and legato phrase slurs.
 */
export function transcribeRecordedNotesToScore(
  baseScore: ScoreDocument,
  recordedEvents: RecordedNoteEvent[],
  options: TranscribeOptions
): TranscriptionResult {
  if (recordedEvents.length === 0) {
    return {
      score: baseScore,
      summary: {
        noteCount: 0,
        chordCount: 0,
        tieCount: 0,
        slurCount: 0,
        measuresAdded: 0,
        lowestMidi: null,
        highestMidi: null,
        octaveRangeLabel: '—',
      },
      firstAddedMeasureIndex: 0,
    };
  }

  const beatsPerMeasure = getBeatsPerMeasure(baseScore.timeSignature);
  const secPerBeat = 60 / Math.max(40, baseScore.tempo);
  const gridStep = QUANTIZE_STEP_BEATS[options.quantizeGrid];
  const chordWindowSec = options.chordWindowSec ?? 0.065;
  const legatoGapSec = options.legatoGapSec ?? 0.055;

  const sorted = [...recordedEvents].sort(
    (a, b) => a.startSec - b.startSec || a.midi - b.midi
  );

  // Trim leading silence so the recording starts cleanly on beat 0
  const originSec = sorted[0].startSec;

  // Step 1: Cluster simultaneous notes into vertical chords
  const clusters: RecordedNoteEvent[][] = [];
  for (const evt of sorted) {
    const lastCluster = clusters[clusters.length - 1];
    if (
      lastCluster &&
      evt.startSec - lastCluster[0].startSec <= chordWindowSec &&
      !lastCluster.some((e) => e.midi === evt.midi)
    ) {
      lastCluster.push(evt);
    } else {
      clusters.push([evt]);
    }
  }

  const clusteredEvents: ClusteredEvent[] = [];
  let chordCount = 0;

  clusters.forEach((cluster, clusterIdx) => {
    if (cluster.length >= 2) chordCount += 1;

    const avgStartSec =
      cluster.reduce((sum, e) => sum + e.startSec, 0) / cluster.length;
    const rawBeat = Math.max(0, (avgStartSec - originSec) / secPerBeat);
    const quantizedStartBeat = Math.round(rawBeat / gridStep) * gridStep;

    // Choose clef per note with chord-cohesion for close-position chords around middle C
    const minM = Math.min(...cluster.map((e) => e.midi));
    const maxM = Math.max(...cluster.map((e) => e.midi));
    const isCloseCluster = cluster.length >= 2 && maxM - minM <= 11;
    const avgMidi = cluster.reduce((sum, e) => sum + e.midi, 0) / cluster.length;

    for (const evt of cluster) {
      const rawDurBeats = Math.max(gridStep, (evt.endSec - evt.startSec) / secPerBeat);
      const quantizedDurationBeats = Math.max(
        gridStep,
        Math.round(rawDurBeats / gridStep) * gridStep
      );
      const clef: Clef = isCloseCluster
        ? avgMidi >= 58
          ? 'treble'
          : 'bass'
        : evt.midi >= 60
          ? 'treble'
          : 'bass';

      clusteredEvents.push({
        midi: evt.midi,
        rawStartSec: evt.startSec,
        rawEndSec: evt.endSec,
        quantizedStartBeat,
        quantizedDurationBeats,
        chordGroupId: clusterIdx,
        clef,
      });
    }
  });

  // Step 2: Determine base measure offset (append vs replace)
  const existingMeasures =
    options.mode === 'replace'
      ? []
      : baseScore.measures.map((m) => ({ ...m, notes: [...m.notes] }));
  const startMeasureOffset = existingMeasures.length;

  const maxEndBeat = Math.max(
    beatsPerMeasure,
    ...clusteredEvents.map((e) => e.quantizedStartBeat + e.quantizedDurationBeats)
  );
  const newMeasureCount = Math.max(1, Math.ceil(maxEndBeat / beatsPerMeasure));

  const newMeasures: MeasureData[] = Array.from({ length: newMeasureCount }, (_, idx) => ({
    id: `m_rec_${Date.now()}_${idx}`,
    dynamic: idx === 0 ? 'mf' : undefined,
    pedal: false,
    notes: [],
  }));

  let uidCounter = 1;
  const makeId = (prefix: string) => `${prefix}_${Date.now()}_${uidCounter++}`;

  // Track the first engraved NoteEvent id per ClusteredEvent so we can link legato slurs
  interface PlacedPhraseNode {
    firstNoteId: string;
    lastNoteId: string;
    midi: number;
    clef: Clef;
    rawStartSec: number;
    rawEndSec: number;
    chordGroupId: number;
    quantizedStartBeat: number;
  }

  const placedNodes: PlacedPhraseNode[] = [];
  let tieCount = 0;
  let engravedNoteCount = 0;

  // Step 3: Split notes across barlines & non-standard durations with automatic TIES
  for (const item of clusteredEvents) {
    const { pitch, accidental } = midiToPitchAndAccidental(
      item.midi,
      baseScore.keySignature
    );

    let cursorBeat = item.quantizedStartBeat;
    let remainingBeats = item.quantizedDurationBeats;
    const chainIds: string[] = [];
    const chainRefs: NoteEvent[] = [];

    while (remainingBeats >= 0.249) {
      const mIdx = Math.floor(cursorBeat / beatsPerMeasure);
      const beatInBar = Math.round((cursorBeat - mIdx * beatsPerMeasure) * 4) / 4;
      const spaceInBar = Math.round((beatsPerMeasure - beatInBar) * 4) / 4;
      const barSlice = Math.min(remainingBeats, spaceInBar);

      // Ensure measure exists
      while (mIdx >= newMeasures.length) {
        newMeasures.push({
          id: makeId('m_rec'),
          pedal: false,
          notes: [],
        });
      }

      const segments = decomposeDurationIntoSegments(barSlice);
      let localBeat = beatInBar;

      for (const seg of segments) {
        const noteId = makeId('rec_n');
        const noteEvent: NoteEvent = {
          id: noteId,
          clef: item.clef,
          pitch,
          accidental,
          duration: seg.duration,
          dotted: seg.dotted,
          beat: Math.round(localBeat * 4) / 4,
          articulation: 'none',
          isRest: false,
        };
        newMeasures[mIdx].notes.push(noteEvent);
        chainIds.push(noteId);
        chainRefs.push(noteEvent);
        engravedNoteCount += 1;
        localBeat += seg.beats;
      }

      cursorBeat = Math.round((cursorBeat + barSlice) * 4) / 4;
      remainingBeats = Math.round((remainingBeats - barSlice) * 4) / 4;
    }

    // Link multi-segment chains with engraved ties
    for (let i = 0; i < chainRefs.length - 1; i += 1) {
      chainRefs[i].tiedToNext = true;
      tieCount += 1;
    }

    if (chainIds.length > 0) {
      placedNodes.push({
        firstNoteId: chainIds[0],
        lastNoteId: chainIds[chainIds.length - 1],
        midi: item.midi,
        clef: item.clef,
        rawStartSec: item.rawStartSec,
        rawEndSec: item.rawEndSec,
        chordGroupId: item.chordGroupId,
        quantizedStartBeat: item.quantizedStartBeat,
      });
    }
  }

  // Sort notes inside each measure cleanly by beat, clef, and MIDI
  for (const m of newMeasures) {
    m.notes.sort((a, b) => a.beat - b.beat || a.clef.localeCompare(b.clef));
  }

  // Step 4: Detect legato phrases per hand (different consecutive pitches with seamless/overlapping transition)
  const newSlurs: ScoreSlur[] = [];
  for (const clef of ['treble', 'bass'] as const) {
    // Representative top melody note per chord/beat in this clef
    const clefNodes = placedNodes
      .filter((n) => n.clef === clef)
      .sort((a, b) => a.quantizedStartBeat - b.quantizedStartBeat || b.midi - a.midi);

    const melodicLine: PlacedPhraseNode[] = [];
    for (const node of clefNodes) {
      const prev = melodicLine[melodicLine.length - 1];
      if (!prev || prev.chordGroupId !== node.chordGroupId) {
        melodicLine.push(node);
      }
    }

    let run: PlacedPhraseNode[] = [];
    const flushRun = () => {
      if (run.length >= 2) {
        newSlurs.push({
          id: makeId('rec_slur'),
          clef,
          startNoteId: run[0].firstNoteId,
          endNoteId: run[run.length - 1].lastNoteId,
          placement: 'auto',
        });
      }
      run = [];
    };

    for (const node of melodicLine) {
      if (run.length === 0) {
        run.push(node);
        continue;
      }

      const prev = run[run.length - 1];
      const gapSec = node.rawStartSec - prev.rawEndSec;
      const isDifferentPitch = node.midi !== prev.midi;
      const isLegatoTransition = gapSec <= legatoGapSec && gapSec >= -0.35;

      if (isDifferentPitch && isLegatoTransition && run.length < 8) {
        run.push(node);
      } else {
        flushRun();
        run.push(node);
      }
    }
    flushRun();
  }

  const allMidis = clusteredEvents.map((e) => e.midi);
  const lowestMidi = Math.min(...allMidis);
  const highestMidi = Math.max(...allMidis);
  const lowLabel = formatPitchLabel(
    midiToPitchAndAccidental(lowestMidi, baseScore.keySignature).pitch,
    midiToPitchAndAccidental(lowestMidi, baseScore.keySignature).accidental
  );
  const highLabel = formatPitchLabel(
    midiToPitchAndAccidental(highestMidi, baseScore.keySignature).pitch,
    midiToPitchAndAccidental(highestMidi, baseScore.keySignature).accidental
  );

  const combinedMeasures = [...existingMeasures, ...newMeasures];
  const combinedSlurs =
    options.mode === 'replace'
      ? newSlurs
      : [...(baseScore.slurs ?? []), ...newSlurs];

  const updatedSections =
    options.mode === 'replace'
      ? [
          {
            id: makeId('sec_rec'),
            rehearsalMark: 'A',
            name: 'Recorded Passage',
            startMeasure: 1,
            endMeasure: combinedMeasures.length,
            character: 'Live microphone transcription',
            notes: `Captured ${clusteredEvents.length} notes (${lowLabel}–${highLabel}) via microphone.`,
          },
        ]
      : baseScore.sections;

  const updatedScore: ScoreDocument = {
    ...baseScore,
    measures: combinedMeasures,
    slurs: combinedSlurs,
    sections: updatedSections,
  };

  return {
    score: updatedScore,
    summary: {
      noteCount: engravedNoteCount,
      chordCount,
      tieCount,
      slurCount: newSlurs.length,
      measuresAdded: newMeasures.length,
      lowestMidi,
      highestMidi,
      octaveRangeLabel: lowestMidi === highestMidi ? lowLabel : `${lowLabel}–${highLabel}`,
    },
    firstAddedMeasureIndex: startMeasureOffset,
  };
}
