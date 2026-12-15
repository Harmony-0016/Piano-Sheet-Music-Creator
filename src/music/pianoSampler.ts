export interface PianoSampleSpec {
  midi: number;
  file: string;
  priority: boolean;
}

/**
 * Real Yamaha C5 Concert Grand Piano (Salamander Grand Piano V3, CC-BY-3.0).
 * Sampled every minor third across all 88 keys (A0 MIDI 21 to C8 MIDI 108)
 * so no key is ever pitch-shifted more than ±1 semitone.
 */
export const SALAMANDER_SAMPLES: readonly PianoSampleSpec[] = [
  { midi: 21, file: 'A0.mp3', priority: false },
  { midi: 24, file: 'C1.mp3', priority: false },
  { midi: 27, file: 'Ds1.mp3', priority: false },
  { midi: 30, file: 'Fs1.mp3', priority: false },
  { midi: 33, file: 'A1.mp3', priority: false },
  { midi: 36, file: 'C2.mp3', priority: true },
  { midi: 39, file: 'Ds2.mp3', priority: true },
  { midi: 42, file: 'Fs2.mp3', priority: true },
  { midi: 45, file: 'A2.mp3', priority: true },
  { midi: 48, file: 'C3.mp3', priority: true },
  { midi: 51, file: 'Ds3.mp3', priority: true },
  { midi: 54, file: 'Fs3.mp3', priority: true },
  { midi: 57, file: 'A3.mp3', priority: true },
  { midi: 60, file: 'C4.mp3', priority: true },
  { midi: 63, file: 'Ds4.mp3', priority: true },
  { midi: 66, file: 'Fs4.mp3', priority: true },
  { midi: 69, file: 'A4.mp3', priority: true },
  { midi: 72, file: 'C5.mp3', priority: true },
  { midi: 75, file: 'Ds5.mp3', priority: true },
  { midi: 78, file: 'Fs5.mp3', priority: true },
  { midi: 81, file: 'A5.mp3', priority: true },
  { midi: 84, file: 'C6.mp3', priority: true },
  { midi: 87, file: 'Ds6.mp3', priority: false },
  { midi: 90, file: 'Fs6.mp3', priority: false },
  { midi: 93, file: 'A6.mp3', priority: false },
  { midi: 96, file: 'C7.mp3', priority: false },
  { midi: 99, file: 'Ds7.mp3', priority: false },
  { midi: 102, file: 'Fs7.mp3', priority: false },
  { midi: 105, file: 'A7.mp3', priority: false },
  { midi: 108, file: 'C8.mp3', priority: false },
];

export const SAMPLE_CDN_BASES: readonly string[] = [
  'https://tonejs.github.io/audio/salamander',
  'https://cdn.jsdelivr.net/gh/nbrosowsky/tonejs-instruments@master/samples/piano',
];

export interface SampleMatch {
  sampleMidi: number;
  semitoneOffset: number;
  playbackRate: number;
}

/**
 * Selects the closest loaded acoustic piano sample for a target MIDI key
 * and calculates the exact equal-temperament playback rate.
 */
export function findNearestSample(
  targetMidi: number,
  availableMidis: Iterable<number>
): SampleMatch | null {
  const clamped = Math.max(21, Math.min(108, Math.round(targetMidi)));
  let bestMidi: number | null = null;
  let bestDist = Infinity;

  for (const candidate of availableMidis) {
    const dist = Math.abs(clamped - candidate);
    if (dist < bestDist || (dist === bestDist && bestMidi !== null && candidate < bestMidi)) {
      bestDist = dist;
      bestMidi = candidate;
      if (dist === 0) break;
    }
  }

  if (bestMidi === null) return null;

  const semitoneOffset = clamped - bestMidi;
  const playbackRate = Math.pow(2, semitoneOffset / 12);
  return { sampleMidi: bestMidi, semitoneOffset, playbackRate };
}

export interface AcousticVoiceParams {
  clampedMidi: number;
  keyPos: number;
  isUndampedTreble: boolean;
  gain: number;
  filterHz: number;
  holdSec: number;
  releaseSec: number;
  pan: number;
}

/**
 * Maps MIDI note, dynamic velocity, duration, and damper pedal state into
 * natural concert grand piano expression parameters.
 */
export function computeAcousticVoiceParams(
  midi: number,
  velocity: number,
  durationSec: number,
  sustain: boolean
): AcousticVoiceParams {
  const clampedMidi = Math.max(21, Math.min(108, Math.round(midi)));
  const keyPos = (clampedMidi - 21) / 87;
  const vel = Math.max(0.15, Math.min(1, velocity));
  // Real concert grands have no dampers above F#6 (MIDI 90)
  const isUndampedTreble = clampedMidi >= 90;

  // Expressive acoustic dynamic curve with gentle register balance
  const registerBalance = 1.04 - keyPos * 0.14;
  const gain = Math.min(1.15, (0.2 + Math.pow(vel, 1.35) * 0.88) * registerBalance);

  // Soft felt hammer at pp/p rolls off upper overtones; f/ff opens full acoustic shimmer
  const baseCutoff = 1650 + Math.pow(vel, 1.55) * 14500;
  const trebleLift = 1 + keyPos * 0.28;
  const filterHz = Math.min(19500, Math.max(1400, baseCutoff * trebleLift));

  const holdSec = Math.max(0.08, durationSec);

  // Natural damper drop vs sustained resonance tail
  const releaseSec =
    sustain || isUndampedTreble
      ? Math.max(1.35, 3.1 - keyPos * 1.35)
      : 0.22 + (1 - keyPos) * 0.16;

  // Player-perspective bench stereo image (bass slightly left, treble slightly right)
  const pan = (keyPos - 0.5) * 0.36;

  return {
    clampedMidi,
    keyPos,
    isUndampedTreble,
    gain,
    filterHz,
    holdSec,
    releaseSec,
    pan,
  };
}
