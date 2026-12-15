export type NoteLetter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';

export type Clef = 'treble' | 'bass';

export type NoteDuration = 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth';

export type Accidental = 'none' | 'sharp' | 'flat' | 'natural';

export type Articulation = 'none' | 'staccato' | 'accent' | 'tenuto' | 'fermata';

export type DynamicLevel = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff';

export type KeySignatureId =
  | 'C'
  | 'G'
  | 'D'
  | 'A'
  | 'E'
  | 'B'
  | 'F'
  | 'Bb'
  | 'Eb'
  | 'Ab'
  | 'Db';

export interface TimeSignature {
  numerator: number;
  denominator: 4 | 8;
}

export interface Pitch {
  letter: NoteLetter;
  octave: number;
}

export interface NoteEvent {
  id: string;
  clef: Clef;
  /** Starting beat within the measure (0-indexed, in quarter-note units, e.g., 0, 0.5, 1, 1.5...) */
  beat: number;
  duration: NoteDuration;
  dotted?: boolean;
  isRest?: boolean;
  /** Pitch is required when isRest is false/undefined */
  pitch: Pitch;
  accidental: Accidental;
  articulation: Articulation;
  /** When true, sustains seamlessly into the next matching pitch in the same clef */
  tiedToNext?: boolean;
}

export interface MeasureData {
  id: string;
  notes: NoteEvent[];
  dynamic?: DynamicLevel;
  pedal?: boolean;
  annotation?: string;
}

export interface ScoreSection {
  id: string;
  rehearsalMark: string; // e.g., "A", "B", "C"
  name: string; // e.g., "Exposition", "Development"
  startMeasure: number; // 1-indexed inclusive
  endMeasure: number; // 1-indexed inclusive
  character: string; // e.g., "Cantabile, flowing left-hand accompaniment"
  notes: string; // Composer performance / arrangement notes
}

export type SlurPlacement = 'auto' | 'above' | 'below';

export interface ScoreSlur {
  id: string;
  clef: Clef;
  startNoteId: string;
  endNoteId: string;
  placement?: SlurPlacement;
}

export interface ScoreDocument {
  id: string;
  title: string;
  subtitle: string;
  composer: string;
  tempo: number; // Quarter notes per minute (40 - 220)
  keySignature: KeySignatureId;
  timeSignature: TimeSignature;
  measures: MeasureData[];
  sections: ScoreSection[];
  slurs?: ScoreSlur[];
}

export type EditorTool = 'select' | 'note' | 'rest' | 'erase';

export type OctaveShift = -2 | -1 | 0 | 1 | 2;

export type OttavaMark = '15mb' | '8vb' | 'loco' | '8va' | '15ma';

export type InfoTabId = 'properties' | 'sections' | 'guide' | 'score';

export type GuideTopicId = 'staff' | 'rhythm' | 'harmony' | 'expression';

export interface PaletteDragPayload {
  kind: 'palette-note';
  duration: NoteDuration;
  isRest: boolean;
  dotted: boolean;
  accidental: Accidental;
  articulation: Articulation;
  octaveShift: OctaveShift;
}

export interface SavedSketch {
  id: string;
  score: ScoreDocument;
  updatedAt: number;
}

