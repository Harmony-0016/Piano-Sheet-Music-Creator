import type {
  Accidental,
  Articulation,
  Clef,
  NoteDuration,
  NoteEvent,
  NoteLetter,
  ScoreDocument,
} from './types';

function n(
  id: string,
  clef: Clef,
  beat: number,
  letter: NoteLetter,
  octave: number,
  duration: NoteDuration = 'quarter',
  opts?: {
    accidental?: Accidental;
    articulation?: Articulation;
    dotted?: boolean;
    isRest?: boolean;
  }
): NoteEvent {
  return {
    id,
    clef,
    beat,
    duration,
    pitch: { letter, octave },
    accidental: opts?.accidental ?? 'none',
    articulation: opts?.articulation ?? 'none',
    dotted: opts?.dotted ?? false,
    isRest: opts?.isRest ?? false,
  };
}

export interface ScoreTemplateMeta {
  id: string;
  name: string;
  description: string;
  keyLabel: string;
  timeLabel: string;
  create: () => ScoreDocument;
}

export function createPreludeInCMajor(): ScoreDocument {
  return {
    id: 'score_prelude_c',
    title: 'Prelude in C Major',
    subtitle: 'Study No. 1 for Solo Piano',
    composer: 'Original Sketch',
    tempo: 92,
    keySignature: 'C',
    timeSignature: { numerator: 4, denominator: 4 },
    sections: [
      {
        id: 'sec_a',
        rehearsalMark: 'A',
        name: 'Exposition',
        startMeasure: 1,
        endMeasure: 4,
        character: 'Cantabile, steady left-hand pulse',
        notes:
          'Establishes the tonic C major harmony before drifting gently through A minor, F major, and a dominant G7 turnaround.',
      },
      {
        id: 'sec_b',
        rehearsalMark: 'B',
        name: 'Resolution',
        startMeasure: 5,
        endMeasure: 8,
        character: 'Expressive swell to authentic cadence',
        notes:
          'Lifts the melody to high G5 with richer chordal voicings before settling softly back onto middle C.',
      },
    ],
    measures: [
      // M1: C major
      {
        id: 'm1',
        dynamic: 'mp',
        pedal: true,
        notes: [
          n('p1_b1', 'bass', 0, 'C', 3, 'half'),
          n('p1_b2', 'bass', 1, 'G', 3, 'quarter'),
          n('p1_b3', 'bass', 2, 'C', 3, 'half'),
          n('p1_b4', 'bass', 3, 'G', 3, 'quarter'),
          n('p1_t1', 'treble', 0, 'E', 4, 'quarter'),
          n('p1_t2', 'treble', 1, 'G', 4, 'quarter'),
          n('p1_t3', 'treble', 2, 'C', 5, 'quarter'),
          n('p1_t4', 'treble', 3, 'G', 4, 'quarter'),
        ],
      },
      // M2: Am7
      {
        id: 'm2',
        pedal: true,
        notes: [
          n('p2_b1', 'bass', 0, 'A', 2, 'half'),
          n('p2_b2', 'bass', 1, 'E', 3, 'quarter'),
          n('p2_b3', 'bass', 2, 'A', 2, 'half'),
          n('p2_b4', 'bass', 3, 'E', 3, 'quarter'),
          n('p2_t1', 'treble', 0, 'C', 5, 'quarter'),
          n('p2_t2', 'treble', 1, 'B', 4, 'quarter'),
          n('p2_t3', 'treble', 2, 'A', 4, 'quarter'),
          n('p2_t4', 'treble', 3, 'E', 4, 'quarter'),
        ],
      },
      // M3: Fmaj7
      {
        id: 'm3',
        pedal: true,
        notes: [
          n('p3_b1', 'bass', 0, 'F', 2, 'half'),
          n('p3_b2', 'bass', 1, 'C', 3, 'quarter'),
          n('p3_b3', 'bass', 2, 'F', 3, 'half'),
          n('p3_t1', 'treble', 0, 'A', 4, 'half'),
          n('p3_t2', 'treble', 2, 'C', 5, 'quarter'),
          n('p3_t3', 'treble', 3, 'A', 4, 'quarter'),
        ],
      },
      // M4: G7
      {
        id: 'm4',
        pedal: true,
        notes: [
          n('p4_b1', 'bass', 0, 'G', 2, 'half'),
          n('p4_b2', 'bass', 1, 'D', 3, 'quarter'),
          n('p4_b3', 'bass', 2, 'G', 3, 'half'),
          n('p4_t1', 'treble', 0, 'B', 4, 'quarter'),
          n('p4_t2', 'treble', 1, 'D', 5, 'quarter'),
          n('p4_t3', 'treble', 2, 'F', 5, 'quarter'),
          n('p4_t4', 'treble', 3, 'D', 5, 'quarter'),
        ],
      },
      // M5: C major higher lift
      {
        id: 'm5',
        dynamic: 'mf',
        pedal: true,
        notes: [
          n('p5_b1', 'bass', 0, 'C', 3, 'half'),
          n('p5_b2', 'bass', 0, 'G', 3, 'half'),
          n('p5_b3', 'bass', 2, 'E', 3, 'half'),
          n('p5_t1', 'treble', 0, 'E', 5, 'quarter'),
          n('p5_t2', 'treble', 1, 'G', 5, 'quarter', { articulation: 'tenuto' }),
          n('p5_t3', 'treble', 2, 'E', 5, 'quarter'),
          n('p5_t4', 'treble', 3, 'C', 5, 'quarter'),
        ],
      },
      // M6: Dm7
      {
        id: 'm6',
        pedal: true,
        notes: [
          n('p6_b1', 'bass', 0, 'D', 3, 'half'),
          n('p6_b2', 'bass', 2, 'A', 3, 'half'),
          n('p6_t1', 'treble', 0, 'F', 5, 'quarter'),
          n('p6_t2', 'treble', 1, 'E', 5, 'eighth'),
          n('p6_t3', 'treble', 1.5, 'D', 5, 'eighth'),
          n('p6_t4', 'treble', 2, 'C', 5, 'quarter'),
          n('p6_t5', 'treble', 3, 'A', 4, 'quarter'),
        ],
      },
      // M7: G7 cadence
      {
        id: 'm7',
        dynamic: 'mp',
        pedal: true,
        notes: [
          n('p7_b1', 'bass', 0, 'G', 2, 'whole'),
          n('p7_b2', 'bass', 0, 'D', 3, 'whole'),
          n('p7_t1', 'treble', 0, 'B', 4, 'half'),
          n('p7_t2', 'treble', 2, 'D', 5, 'quarter'),
          n('p7_t3', 'treble', 3, 'B', 4, 'quarter'),
        ],
      },
      // M8: Final C major chord
      {
        id: 'm8',
        dynamic: 'p',
        pedal: true,
        notes: [
          n('p8_b1', 'bass', 0, 'C', 3, 'whole'),
          n('p8_b2', 'bass', 0, 'G', 3, 'whole'),
          n('p8_t1', 'treble', 0, 'E', 4, 'whole'),
          n('p8_t2', 'treble', 0, 'C', 5, 'whole', { articulation: 'fermata' }),
        ],
      },
    ],
  };
}

export function createWaltzInGMajor(): ScoreDocument {
  return {
    id: 'score_waltz_g',
    title: 'Chamber Waltz in G',
    subtitle: 'Tempo di Valse',
    composer: 'Original Sketch',
    tempo: 116,
    keySignature: 'G',
    timeSignature: { numerator: 3, denominator: 4 },
    sections: [
      {
        id: 'sec_w1',
        rehearsalMark: 'A',
        name: 'Principal Waltz',
        startMeasure: 1,
        endMeasure: 4,
        character: 'Graceful three-beat lilt',
        notes: 'Classic bass-chord-chord waltz accompaniment in G major (F♯ in key signature).',
      },
      {
        id: 'sec_w2',
        rehearsalMark: 'B',
        name: 'Closing Phrase',
        startMeasure: 5,
        endMeasure: 8,
        character: 'Warm cadence in G major',
        notes: 'Gentle stepwise descent resolving to the tonic G.',
      },
    ],
    measures: [
      {
        id: 'wm1',
        dynamic: 'mp',
        pedal: false,
        notes: [
          n('w1_b1', 'bass', 0, 'G', 2, 'quarter'),
          n('w1_b2', 'bass', 1, 'B', 3, 'quarter', { articulation: 'staccato' }),
          n('w1_b3', 'bass', 1, 'D', 3, 'quarter', { articulation: 'staccato' }),
          n('w1_b4', 'bass', 2, 'B', 3, 'quarter', { articulation: 'staccato' }),
          n('w1_b5', 'bass', 2, 'D', 3, 'quarter', { articulation: 'staccato' }),
          n('w1_t1', 'treble', 0, 'B', 4, 'half'),
          n('w1_t2', 'treble', 2, 'D', 5, 'quarter'),
        ],
      },
      {
        id: 'wm2',
        notes: [
          n('w2_b1', 'bass', 0, 'G', 2, 'quarter'),
          n('w2_b2', 'bass', 1, 'D', 3, 'quarter', { articulation: 'staccato' }),
          n('w2_b3', 'bass', 2, 'D', 3, 'quarter', { articulation: 'staccato' }),
          n('w2_t1', 'treble', 0, 'G', 5, 'quarter'),
          n('w2_t2', 'treble', 1, 'F', 5, 'quarter'),
          n('w2_t3', 'treble', 2, 'E', 5, 'quarter'),
        ],
      },
      {
        id: 'wm3',
        notes: [
          n('w3_b1', 'bass', 0, 'C', 3, 'quarter'),
          n('w3_b2', 'bass', 1, 'E', 3, 'quarter', { articulation: 'staccato' }),
          n('w3_b3', 'bass', 1, 'G', 3, 'quarter', { articulation: 'staccato' }),
          n('w3_b4', 'bass', 2, 'E', 3, 'quarter', { articulation: 'staccato' }),
          n('w3_t1', 'treble', 0, 'E', 5, 'half'),
          n('w3_t2', 'treble', 2, 'C', 5, 'quarter'),
        ],
      },
      {
        id: 'wm4',
        notes: [
          n('w4_b1', 'bass', 0, 'D', 3, 'quarter'),
          n('w4_b2', 'bass', 1, 'F', 3, 'quarter', { articulation: 'staccato' }),
          n('w4_b3', 'bass', 1, 'A', 3, 'quarter', { articulation: 'staccato' }),
          n('w4_b4', 'bass', 2, 'A', 3, 'quarter', { articulation: 'staccato' }),
          n('w4_t1', 'treble', 0, 'D', 5, 'half', { dotted: true }),
        ],
      },
      {
        id: 'wm5',
        dynamic: 'mf',
        notes: [
          n('w5_b1', 'bass', 0, 'E', 3, 'quarter'),
          n('w5_b2', 'bass', 1, 'G', 3, 'quarter', { articulation: 'staccato' }),
          n('w5_b3', 'bass', 2, 'B', 3, 'quarter', { articulation: 'staccato' }),
          n('w5_t1', 'treble', 0, 'B', 4, 'quarter'),
          n('w5_t2', 'treble', 1, 'C', 5, 'quarter'),
          n('w5_t3', 'treble', 2, 'D', 5, 'quarter'),
        ],
      },
      {
        id: 'wm6',
        notes: [
          n('w6_b1', 'bass', 0, 'C', 3, 'quarter'),
          n('w6_b2', 'bass', 1, 'G', 3, 'quarter', { articulation: 'staccato' }),
          n('w6_b3', 'bass', 2, 'G', 3, 'quarter', { articulation: 'staccato' }),
          n('w6_t1', 'treble', 0, 'E', 5, 'quarter'),
          n('w6_t2', 'treble', 1, 'D', 5, 'quarter'),
          n('w6_t3', 'treble', 2, 'C', 5, 'quarter'),
        ],
      },
      {
        id: 'wm7',
        dynamic: 'mp',
        notes: [
          n('w7_b1', 'bass', 0, 'D', 3, 'quarter'),
          n('w7_b2', 'bass', 1, 'F', 3, 'quarter'),
          n('w7_b3', 'bass', 2, 'A', 3, 'quarter'),
          n('w7_t1', 'treble', 0, 'A', 4, 'half'),
          n('w7_t2', 'treble', 2, 'F', 4, 'quarter'),
        ],
      },
      {
        id: 'wm8',
        dynamic: 'p',
        pedal: true,
        notes: [
          n('w8_b1', 'bass', 0, 'G', 2, 'half', { dotted: true }),
          n('w8_b2', 'bass', 0, 'D', 3, 'half', { dotted: true }),
          n('w8_t1', 'treble', 0, 'G', 4, 'half', { dotted: true }),
          n('w8_t2', 'treble', 0, 'B', 4, 'half', { dotted: true }),
        ],
      },
    ],
  };
}

export function createNocturneInDMinor(): ScoreDocument {
  return {
    id: 'score_nocturne_dm',
    title: 'Nocturne in D Minor',
    subtitle: 'Andante Espressivo',
    composer: 'Original Sketch',
    tempo: 72,
    keySignature: 'F',
    timeSignature: { numerator: 4, denominator: 4 },
    sections: [
      {
        id: 'sec_n1',
        rehearsalMark: 'A',
        name: 'Nocturne Theme',
        startMeasure: 1,
        endMeasure: 4,
        character: 'Slow, singing melody with pedal warmth',
        notes: 'Uses one flat (B♭) with raised C♯ leading tone in measure 3 for harmonic minor color.',
      },
    ],
    measures: [
      {
        id: 'nm1',
        dynamic: 'p',
        pedal: true,
        notes: [
          n('n1_b1', 'bass', 0, 'D', 3, 'quarter'),
          n('n1_b2', 'bass', 1, 'A', 3, 'quarter'),
          n('n1_b3', 'bass', 2, 'F', 3, 'quarter'),
          n('n1_b4', 'bass', 3, 'A', 3, 'quarter'),
          n('n1_t1', 'treble', 0, 'F', 4, 'half', { dotted: true }),
          n('n1_t2', 'treble', 3, 'G', 4, 'quarter'),
        ],
      },
      {
        id: 'nm2',
        pedal: true,
        notes: [
          n('n2_b1', 'bass', 0, 'G', 2, 'quarter'),
          n('n2_b2', 'bass', 1, 'D', 3, 'quarter'),
          n('n2_b3', 'bass', 2, 'B', 3, 'quarter'),
          n('n2_b4', 'bass', 3, 'D', 3, 'quarter'),
          n('n2_t1', 'treble', 0, 'A', 4, 'half'),
          n('n2_t2', 'treble', 2, 'B', 4, 'quarter'),
          n('n2_t3', 'treble', 3, 'G', 4, 'quarter'),
        ],
      },
      {
        id: 'nm3',
        dynamic: 'mp',
        pedal: true,
        notes: [
          n('n3_b1', 'bass', 0, 'A', 2, 'quarter'),
          n('n3_b2', 'bass', 1, 'E', 3, 'quarter'),
          n('n3_b3', 'bass', 2, 'A', 3, 'half'),
          n('n3_t1', 'treble', 0, 'E', 4, 'half'),
          n('n3_t2', 'treble', 2, 'C', 5, 'half', { accidental: 'sharp' }),
        ],
      },
      {
        id: 'nm4',
        dynamic: 'pp',
        pedal: true,
        notes: [
          n('n4_b1', 'bass', 0, 'D', 3, 'whole'),
          n('n4_b2', 'bass', 0, 'A', 3, 'whole'),
          n('n4_t1', 'treble', 0, 'D', 5, 'whole', { articulation: 'fermata' }),
          n('n4_t2', 'treble', 0, 'F', 4, 'whole'),
        ],
      },
    ],
  };
}

export function createBlankGrandStaff(): ScoreDocument {
  return {
    id: 'score_blank',
    title: 'Untitled Piano Piece',
    subtitle: 'Solo Piano',
    composer: 'Composer',
    tempo: 96,
    keySignature: 'C',
    timeSignature: { numerator: 4, denominator: 4 },
    sections: [
      {
        id: 'sec_blank_a',
        rehearsalMark: 'A',
        name: 'Section A',
        startMeasure: 1,
        endMeasure: 4,
        character: 'Main theme',
        notes: 'Drag notes from the palette or click directly on the grand staff to begin composing.',
      },
    ],
    measures: [
      { id: 'bm1', dynamic: 'mf', notes: [] },
      { id: 'bm2', notes: [] },
      { id: 'bm3', notes: [] },
      { id: 'bm4', notes: [] },
      { id: 'bm5', notes: [] },
      { id: 'bm6', notes: [] },
      { id: 'bm7', notes: [] },
      { id: 'bm8', notes: [] },
    ],
  };
}

export const SCORE_TEMPLATES: ScoreTemplateMeta[] = [
  {
    id: 'prelude-c',
    name: 'Prelude in C Major',
    description: 'Eight-measure lyrical study with two sections and pedal phrasing.',
    keyLabel: 'C Major',
    timeLabel: '4/4',
    create: createPreludeInCMajor,
  },
  {
    id: 'waltz-g',
    name: 'Chamber Waltz in G',
    description: 'Three-beat waltz accompaniment in G major with staccato chords.',
    keyLabel: 'G Major',
    timeLabel: '3/4',
    create: createWaltzInGMajor,
  },
  {
    id: 'nocturne-dm',
    name: 'Nocturne in D Minor',
    description: 'Slow expressive melody in D minor with harmonic minor inflection.',
    keyLabel: 'F Major / D Minor',
    timeLabel: '4/4',
    create: createNocturneInDMinor,
  },
  {
    id: 'blank',
    name: 'Blank Grand Staff',
    description: 'Eight empty measures ready for a fresh composition from scratch.',
    keyLabel: 'C Major',
    timeLabel: '4/4',
    create: createBlankGrandStaff,
  },
];
