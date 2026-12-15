import type {
  Accidental,
  Clef,
  DynamicLevel,
  KeySignatureId,
  NoteDuration,
  NoteEvent,
  NoteLetter,
  OctaveShift,
  OttavaMark,
  Pitch,
  TimeSignature,
} from './types';

export const PIANO_MIN_MIDI = 21; // A0
export const PIANO_MAX_MIDI = 108; // C8
export const PIANO_MIN_DIATONIC = 0 * 7 + 5; // A0 = 5
export const PIANO_MAX_DIATONIC = 8 * 7 + 0; // C8 = 56

export const NOTE_LETTERS: NoteLetter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

const LETTER_TO_INDEX: Record<NoteLetter, number> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};

const LETTER_TO_SEMITONE: Record<NoteLetter, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export const DURATION_BEATS: Record<NoteDuration, number> = {
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  sixteenth: 0.25,
};

export const DURATION_LABELS: Record<NoteDuration, string> = {
  whole: 'Whole',
  half: 'Half',
  quarter: 'Quarter',
  eighth: 'Eighth',
  sixteenth: 'Sixteenth',
};

export const DYNAMIC_VELOCITY: Record<DynamicLevel, number> = {
  pp: 0.28,
  p: 0.42,
  mp: 0.56,
  mf: 0.72,
  f: 0.86,
  ff: 0.98,
};

export const DYNAMIC_DESCRIPTIONS: Record<DynamicLevel, { name: string; meaning: string }> = {
  pp: { name: 'Pianissimo', meaning: 'Very soft, delicate key touch' },
  p: { name: 'Piano', meaning: 'Soft, intimate accompaniment or lyric line' },
  mp: { name: 'Mezzo-piano', meaning: 'Moderately soft, balanced inner voice' },
  mf: { name: 'Mezzo-forte', meaning: 'Moderately loud, natural singing tone' },
  f: { name: 'Forte', meaning: 'Loud, resonant and projected' },
  ff: { name: 'Fortissimo', meaning: 'Very loud, full dramatic weight' },
};

export interface KeySignatureDefinition {
  id: KeySignatureId;
  label: string;
  relativeMinor: string;
  type: 'none' | 'sharp' | 'flat';
  count: number;
  alteredLetters: NoteLetter[];
  trebleSteps: number[];
  bassSteps: number[];
  scaleDegrees: string[];
}

export const KEY_SIGNATURES: Record<KeySignatureId, KeySignatureDefinition> = {
  C: {
    id: 'C',
    label: 'C Major',
    relativeMinor: 'A Minor',
    type: 'none',
    count: 0,
    alteredLetters: [],
    trebleSteps: [],
    bassSteps: [],
    scaleDegrees: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  },
  G: {
    id: 'G',
    label: 'G Major',
    relativeMinor: 'E Minor',
    type: 'sharp',
    count: 1,
    alteredLetters: ['F'],
    trebleSteps: [8],
    bassSteps: [6],
    scaleDegrees: ['G', 'A', 'B', 'C', 'D', 'E', 'F♯'],
  },
  D: {
    id: 'D',
    label: 'D Major',
    relativeMinor: 'B Minor',
    type: 'sharp',
    count: 2,
    alteredLetters: ['F', 'C'],
    trebleSteps: [8, 5],
    bassSteps: [6, 3],
    scaleDegrees: ['D', 'E', 'F♯', 'G', 'A', 'B', 'C♯'],
  },
  A: {
    id: 'A',
    label: 'A Major',
    relativeMinor: 'F♯ Minor',
    type: 'sharp',
    count: 3,
    alteredLetters: ['F', 'C', 'G'],
    trebleSteps: [8, 5, 9],
    bassSteps: [6, 3, 7],
    scaleDegrees: ['A', 'B', 'C♯', 'D', 'E', 'F♯', 'G♯'],
  },
  E: {
    id: 'E',
    label: 'E Major',
    relativeMinor: 'C♯ Minor',
    type: 'sharp',
    count: 4,
    alteredLetters: ['F', 'C', 'G', 'D'],
    trebleSteps: [8, 5, 9, 6],
    bassSteps: [6, 3, 7, 4],
    scaleDegrees: ['E', 'F♯', 'G♯', 'A', 'B', 'C♯', 'D♯'],
  },
  B: {
    id: 'B',
    label: 'B Major',
    relativeMinor: 'G♯ Minor',
    type: 'sharp',
    count: 5,
    alteredLetters: ['F', 'C', 'G', 'D', 'A'],
    trebleSteps: [8, 5, 9, 6, 3],
    bassSteps: [6, 3, 7, 4, 1],
    scaleDegrees: ['B', 'C♯', 'D♯', 'E', 'F♯', 'G♯', 'A♯'],
  },
  F: {
    id: 'F',
    label: 'F Major',
    relativeMinor: 'D Minor',
    type: 'flat',
    count: 1,
    alteredLetters: ['B'],
    trebleSteps: [4],
    bassSteps: [2],
    scaleDegrees: ['F', 'G', 'A', 'B♭', 'C', 'D', 'E'],
  },
  Bb: {
    id: 'Bb',
    label: 'B♭ Major',
    relativeMinor: 'G Minor',
    type: 'flat',
    count: 2,
    alteredLetters: ['B', 'E'],
    trebleSteps: [4, 7],
    bassSteps: [2, 5],
    scaleDegrees: ['B♭', 'C', 'D', 'E♭', 'F', 'G', 'A'],
  },
  Eb: {
    id: 'Eb',
    label: 'E♭ Major',
    relativeMinor: 'C Minor',
    type: 'flat',
    count: 3,
    alteredLetters: ['B', 'E', 'A'],
    trebleSteps: [4, 7, 3],
    bassSteps: [2, 5, 1],
    scaleDegrees: ['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D'],
  },
  Ab: {
    id: 'Ab',
    label: 'A♭ Major',
    relativeMinor: 'F Minor',
    type: 'flat',
    count: 4,
    alteredLetters: ['B', 'E', 'A', 'D'],
    trebleSteps: [4, 7, 3, 6],
    bassSteps: [2, 5, 1, 4],
    scaleDegrees: ['A♭', 'B♭', 'C', 'D♭', 'E♭', 'F', 'G'],
  },
  Db: {
    id: 'Db',
    label: 'D♭ Major',
    relativeMinor: 'B♭ Minor',
    type: 'flat',
    count: 5,
    alteredLetters: ['B', 'E', 'A', 'D', 'G'],
    trebleSteps: [4, 7, 3, 6, 2],
    bassSteps: [2, 5, 1, 4, 0],
    scaleDegrees: ['D♭', 'E♭', 'F', 'G♭', 'A♭', 'B♭', 'C'],
  },
};

export const TIME_SIGNATURES: TimeSignature[] = [
  { numerator: 4, denominator: 4 },
  { numerator: 3, denominator: 4 },
  { numerator: 2, denominator: 4 },
  { numerator: 6, denominator: 8 },
];

/** Bottom line diatonic index for each clef: E4 (30) for treble, G2 (18) for bass */
export const CLEF_BASE_DIATONIC: Record<Clef, number> = {
  treble: 4 * 7 + 2, // E4 = 30
  bass: 2 * 7 + 4, // G2 = 18
};

export function pitchToDiatonic(pitch: Pitch): number {
  return pitch.octave * 7 + LETTER_TO_INDEX[pitch.letter];
}

export function diatonicToPitch(diatonic: number): Pitch {
  const octave = Math.floor(diatonic / 7);
  const idx = ((diatonic % 7) + 7) % 7;
  return { letter: NOTE_LETTERS[idx], octave };
}

/**
 * Staff step relative to the bottom staff line (0 = bottom line, 4 = middle line, 8 = top line).
 * Negative values are below the staff; values > 8 are above the staff.
 */
export function pitchToStaffStep(pitch: Pitch, clef: Clef): number {
  return pitchToDiatonic(pitch) - CLEF_BASE_DIATONIC[clef];
}

export function staffStepToPitch(step: number, clef: Clef): Pitch {
  // Clamp to comfortable visual engraving range per clef
  const clampedStep = Math.max(-5, Math.min(13, Math.round(step)));
  return diatonicToPitch(CLEF_BASE_DIATONIC[clef] + clampedStep);
}

/** Applies an octave shift (-2..+2) while clamping strictly inside the 88-key piano range (A0–C8) */
export function applyOctaveShiftToPitch(pitch: Pitch, octaveShift: OctaveShift): Pitch {
  const shiftedDiatonic = pitchToDiatonic({
    letter: pitch.letter,
    octave: pitch.octave + octaveShift,
  });
  const clamped = Math.max(PIANO_MIN_DIATONIC, Math.min(PIANO_MAX_DIATONIC, shiftedDiatonic));
  return diatonicToPitch(clamped);
}

export function octaveShiftToOttava(shift: OctaveShift): OttavaMark {
  if (shift === 2) return '15ma';
  if (shift === 1) return '8va';
  if (shift === -1) return '8vb';
  if (shift === -2) return '15mb';
  return 'loco';
}

export function ottavaToShift(mark: OttavaMark): OctaveShift {
  if (mark === '15ma') return 2;
  if (mark === '8va') return 1;
  if (mark === '8vb') return -1;
  if (mark === '15mb') return -2;
  return 0;
}

/**
 * Automatically maps any sounding piano pitch (A0 through C8) onto a legible written
 * staff position with an ottava mark (8va, 15ma, 8vb, 15mb) when outside comfortable ledger range.
 */
export function getDisplayPitchAndOttava(
  pitch: Pitch,
  clef: Clef
): {
  writtenPitch: Pitch;
  writtenStep: number;
  ottava: OttavaMark;
  octaveOffset: OctaveShift;
} {
  const rawStep = pitchToStaffStep(pitch, clef);
  let octaveOffset: OctaveShift = 0;

  if (clef === 'treble') {
    // Above C6 (step 12): shift written pitch down 1 octave (8va) or 2 octaves (15ma)
    if (rawStep > 19) {
      octaveOffset = 2; // 15ma (e.g., D7..C8 written on D5..C6)
    } else if (rawStep > 12) {
      octaveOffset = 1; // 8va (e.g., D6..C7 written on D5..C6)
    } else if (rawStep < -9) {
      octaveOffset = -2;
    } else if (rawStep < -4) {
      octaveOffset = -1;
    }
  } else {
    // Bass clef: Below E2 (step -2): shift written pitch up 1 octave (8vb) or 2 octaves (15mb)
    if (rawStep < -9) {
      octaveOffset = -2; // 15mb (e.g., A0..D1 written on A2..D3)
    } else if (rawStep < -2) {
      octaveOffset = -1; // 8vb (e.g., E1..D2 written on E2..D3)
    } else if (rawStep > 17) {
      octaveOffset = 2;
    } else if (rawStep > 10) {
      octaveOffset = 1;
    }
  }

  const writtenPitch: Pitch = {
    letter: pitch.letter,
    octave: pitch.octave - octaveOffset,
  };
  const writtenStep = pitchToStaffStep(writtenPitch, clef);

  return {
    writtenPitch,
    writtenStep,
    ottava: octaveShiftToOttava(octaveOffset),
    octaveOffset,
  };
}

/**
 * Returns the staff steps where ledger lines must be drawn for a given note's staff step.
 * Staff lines sit at 0, 2, 4, 6, 8.
 */
export function getLedgerLineSteps(step: number): number[] {
  const lines: number[] = [];
  if (step <= -2) {
    for (let s = -2; s >= step; s -= 2) {
      lines.push(s);
    }
  } else if (step >= 10) {
    for (let s = 10; s <= step; s += 2) {
      lines.push(s);
    }
  }
  return lines;
}

/** Effective duration in quarter-note beats */
export function getNoteBeats(duration: NoteDuration, dotted?: boolean): number {
  const base = DURATION_BEATS[duration];
  return dotted ? base * 1.5 : base;
}

/** Total quarter-note beats per measure */
export function getBeatsPerMeasure(timeSignature: TimeSignature): number {
  return (timeSignature.numerator * 4) / timeSignature.denominator;
}

/** Resolves the MIDI note number (Middle C4 = 60) honoring explicit accidentals or the active key signature. */
export function resolveMidiNote(
  pitch: Pitch,
  accidental: Accidental,
  keySignature: KeySignatureId
): number {
  let offset = 0;
  if (accidental === 'sharp') {
    offset = 1;
  } else if (accidental === 'flat') {
    offset = -1;
  } else if (accidental === 'natural') {
    offset = 0;
  } else {
    const keyDef = KEY_SIGNATURES[keySignature];
    if (keyDef.alteredLetters.includes(pitch.letter)) {
      offset = keyDef.type === 'sharp' ? 1 : -1;
    }
  }
  return (pitch.octave + 1) * 12 + LETTER_TO_SEMITONE[pitch.letter] + offset;
}

/** Converts a MIDI number (e.g. 60) into a diatonic Pitch + Accidental suitable for the staff */
export function midiToPitchAndAccidental(
  midi: number,
  keySignature: KeySignatureId
): { pitch: Pitch; accidental: Accidental; clef: Clef } {
  const octave = Math.floor(midi / 12) - 1;
  const semitone = ((midi % 12) + 12) % 12;
  const keyDef = KEY_SIGNATURES[keySignature];
  const preferFlat = keyDef.type === 'flat';

  const sharpMap: Array<{ letter: NoteLetter; acc: Accidental }> = [
    { letter: 'C', acc: 'none' },
    { letter: 'C', acc: 'sharp' },
    { letter: 'D', acc: 'none' },
    { letter: 'D', acc: 'sharp' },
    { letter: 'E', acc: 'none' },
    { letter: 'F', acc: 'none' },
    { letter: 'F', acc: 'sharp' },
    { letter: 'G', acc: 'none' },
    { letter: 'G', acc: 'sharp' },
    { letter: 'A', acc: 'none' },
    { letter: 'A', acc: 'sharp' },
    { letter: 'B', acc: 'none' },
  ];

  const flatMap: Array<{ letter: NoteLetter; acc: Accidental }> = [
    { letter: 'C', acc: 'none' },
    { letter: 'D', acc: 'flat' },
    { letter: 'D', acc: 'none' },
    { letter: 'E', acc: 'flat' },
    { letter: 'E', acc: 'none' },
    { letter: 'F', acc: 'none' },
    { letter: 'G', acc: 'flat' },
    { letter: 'G', acc: 'none' },
    { letter: 'A', acc: 'flat' },
    { letter: 'A', acc: 'none' },
    { letter: 'B', acc: 'flat' },
    { letter: 'B', acc: 'none' },
  ];

  const mapped = preferFlat ? flatMap[semitone] : sharpMap[semitone];
  const keyHasLetter = keyDef.alteredLetters.includes(mapped.letter);
  let accidental: Accidental = mapped.acc;

  if (keyHasLetter) {
    if (mapped.acc === 'none') {
      accidental = 'natural';
    } else if (
      (keyDef.type === 'sharp' && mapped.acc === 'sharp') ||
      (keyDef.type === 'flat' && mapped.acc === 'flat')
    ) {
      accidental = 'none'; // Already covered by key signature
    }
  }

  return {
    pitch: { letter: mapped.letter, octave },
    accidental,
    clef: midi >= 60 ? 'treble' : 'bass',
  };
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function formatPitchLabel(
  pitch: Pitch,
  accidental: Accidental,
  keySignature?: KeySignatureId
): string {
  let symbol = '';
  if (accidental === 'sharp') symbol = '♯';
  else if (accidental === 'flat') symbol = '♭';
  else if (accidental === 'natural') symbol = '♮';
  else if (keySignature) {
    const keyDef = KEY_SIGNATURES[keySignature];
    if (keyDef.alteredLetters.includes(pitch.letter)) {
      symbol = keyDef.type === 'sharp' ? '♯' : '♭';
    }
  }
  return `${pitch.letter}${symbol}${pitch.octave}`;
}

export function getTempoMarking(bpm: number): string {
  if (bpm < 56) return 'Largo';
  if (bpm < 70) return 'Adagio';
  if (bpm < 86) return 'Andante';
  if (bpm < 108) return 'Moderato';
  if (bpm < 132) return 'Allegretto';
  if (bpm < 164) return 'Allegro';
  return 'Presto';
}

export interface DiatonicChord {
  roman: string;
  name: string;
  quality: 'Major' | 'Minor' | 'Diminished';
  midiNotes: number[];
}

/** Builds the 7 diatonic triads for the active major key signature so composers can audition harmony */
export function getDiatonicChordsForKey(keySignature: KeySignatureId): DiatonicChord[] {
  const tonicMap: Record<KeySignatureId, number> = {
    C: 60,
    G: 55,
    D: 62,
    A: 57,
    E: 64,
    B: 59,
    F: 65,
    Bb: 58,
    Eb: 63,
    Ab: 56,
    Db: 61,
  };
  const scaleOffsets = [0, 2, 4, 5, 7, 9, 11];
  const romans = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
  const qualities: Array<'Major' | 'Minor' | 'Diminished'> = [
    'Major',
    'Minor',
    'Minor',
    'Major',
    'Major',
    'Minor',
    'Diminished',
  ];
  const suffixes = ['', 'm', 'm', '', '', 'm', '°'];
  const rootMidi = tonicMap[keySignature];
  const degreeNames = KEY_SIGNATURES[keySignature].scaleDegrees;

  return scaleOffsets.map((offset, idx) => {
    const thirdOffset = scaleOffsets[(idx + 2) % 7] + (idx + 2 >= 7 ? 12 : 0);
    const fifthOffset = scaleOffsets[(idx + 4) % 7] + (idx + 4 >= 7 ? 12 : 0);
    return {
      roman: romans[idx],
      name: `${degreeNames[idx]}${suffixes[idx]}`,
      quality: qualities[idx],
      midiNotes: [rootMidi + offset, rootMidi + thirdOffset, rootMidi + fifthOffset],
    };
  });
}

/** Snap a continuous beat coordinate to clean musical grid slots */
export function snapBeatToGrid(beat: number, beatsPerMeasure: number, gridStep = 0.5): number {
  const snapped = Math.round(beat / gridStep) * gridStep;
  const maxBeat = Math.max(0, beatsPerMeasure - gridStep);
  return Math.max(0, Math.min(maxBeat, snapped));
}

/** Determine whether a note stem should point upward (true) or downward (false) using written display step */
export function shouldStemPointUp(note: NoteEvent): boolean {
  const { writtenStep } = getDisplayPitchAndOttava(note.pitch, note.clef);
  return writtenStep < 4;
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}
