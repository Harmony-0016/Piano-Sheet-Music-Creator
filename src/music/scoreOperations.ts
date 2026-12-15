import {
  diatonicToPitch,
  DYNAMIC_VELOCITY,
  getBeatsPerMeasure,
  getNoteBeats,
  pitchToDiatonic,
  pitchToStaffStep,
  resolveMidiNote,
  snapBeatToGrid,
} from './theory';
import type {
  Clef,
  DynamicLevel,
  MeasureData,
  NoteDuration,
  NoteEvent,
  Pitch,
  ScoreDocument,
  ScoreSection,
  ScoreSlur,
  SlurPlacement,
} from './types';

let idCounter = 1;

export function createId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

export function addNoteToMeasure(
  score: ScoreDocument,
  measureIndex: number,
  noteInput: Omit<NoteEvent, 'id'> & { id?: string }
): { score: ScoreDocument; noteId: string } {
  if (measureIndex < 0 || measureIndex >= score.measures.length) {
    return { score, noteId: '' };
  }

  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const clampedBeat = Math.max(0, Math.min(beatsPerMeasure - 0.25, noteInput.beat));
  const noteId = noteInput.id ?? createId('n');

  const newNote: NoteEvent = {
    ...noteInput,
    id: noteId,
    beat: clampedBeat,
  };

  const measures = score.measures.map((m, idx) => {
    if (idx !== measureIndex) return m;
    // Prevent duplicate identical note at exact same clef, beat, and pitch
    const filtered = m.notes.filter(
      (existing) =>
        !(
          existing.clef === newNote.clef &&
          Math.abs(existing.beat - newNote.beat) < 0.001 &&
          Boolean(existing.isRest) === Boolean(newNote.isRest) &&
          (newNote.isRest ||
            (existing.pitch.letter === newNote.pitch.letter &&
              existing.pitch.octave === newNote.pitch.octave))
        )
    );
    const nextNotes = [...filtered, newNote].sort((a, b) => a.beat - b.beat);
    return { ...m, notes: nextNotes };
  });

  return {
    score: { ...score, measures },
    noteId,
  };
}

export function updateNoteInScore(
  score: ScoreDocument,
  noteId: string,
  patch: Partial<Omit<NoteEvent, 'id'>>
): ScoreDocument {
  let changed = false;
  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);

  const measures = score.measures.map((m) => {
    const idx = m.notes.findIndex((n) => n.id === noteId);
    if (idx === -1) return m;
    changed = true;
    const updatedNotes = m.notes
      .map((n) => {
        if (n.id !== noteId) return n;
        const nextBeat =
          patch.beat !== undefined
            ? Math.max(0, Math.min(beatsPerMeasure - 0.25, patch.beat))
            : n.beat;
        return { ...n, ...patch, beat: nextBeat };
      })
      .sort((a, b) => a.beat - b.beat);
    return { ...m, notes: updatedNotes };
  });

  return changed ? { ...score, measures } : score;
}

function roundBeat(val: number): number {
  return Math.round(val * 1000) / 1000;
}

/**
 * Changes the duration (and/or dotted flag) of an already-placed note and automatically
 * shifts subsequent notes in the same hand/clef forward (expanding) or backward (shortening)
 * across measure boundaries as required, appending measures if notes overflow the score end.
 */
export function changeNoteDurationWithShift(
  score: ScoreDocument,
  noteId: string,
  nextDuration: NoteDuration,
  nextDotted?: boolean
): ScoreDocument {
  const located = findNoteById(score, noteId);
  if (!located) return score;

  const targetNote = located.note;
  const resolvedDotted = nextDotted !== undefined ? nextDotted : Boolean(targetNote.dotted);
  const oldBeats = getNoteBeats(targetNote.duration, targetNote.dotted);
  const newBeats = getNoteBeats(nextDuration, resolvedDotted);
  const delta = roundBeat(newBeats - oldBeats);

  // If effective beat length didn't change, just patch metadata cleanly
  if (Math.abs(delta) < 0.0001) {
    return updateNoteInScore(score, noteId, {
      duration: nextDuration,
      dotted: resolvedDotted,
    });
  }

  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const targetClef = targetNote.clef;
  const targetGlobalBeat = roundBeat(located.measureIndex * beatsPerMeasure + targetNote.beat);
  const oldEnd = roundBeat(targetGlobalBeat + oldBeats);
  const newEnd = roundBeat(targetGlobalBeat + newBeats);

  // Gather all notes belonging to the same clef with their global beat positions
  interface PositionedNote {
    note: NoteEvent;
    origGlobalBeat: number;
    newGlobalBeat: number;
  }

  const sameClefNotes: PositionedNote[] = [];
  const otherClefNotesByMeasure: NoteEvent[][] = score.measures.map(() => []);

  score.measures.forEach((m, mIdx) => {
    m.notes.forEach((n) => {
      if (n.clef === targetClef) {
        const gBeat = roundBeat(mIdx * beatsPerMeasure + n.beat);
        const updatedNote =
          n.id === noteId
            ? { ...n, duration: nextDuration, dotted: resolvedDotted }
            : n;
        sameClefNotes.push({
          note: updatedNote,
          origGlobalBeat: gBeat,
          newGlobalBeat: gBeat,
        });
      } else {
        otherClefNotesByMeasure[mIdx].push(n);
      }
    });
  });

  // Group notes after target's original end into beat columns so chords move together
  const subsequent = sameClefNotes
    .filter((item) => item.origGlobalBeat >= oldEnd - 0.001)
    .sort((a, b) => a.origGlobalBeat - b.origGlobalBeat);

  interface BeatColumn {
    origBeat: number;
    newBeat: number;
    items: PositionedNote[];
    minDur: number;
    maxDur: number;
  }

  const columns: BeatColumn[] = [];
  for (const item of subsequent) {
    const last = columns[columns.length - 1];
    const dur = getNoteBeats(item.note.duration, item.note.dotted);
    if (last && Math.abs(last.origBeat - item.origGlobalBeat) < 0.001) {
      last.items.push(item);
      last.minDur = Math.min(last.minDur, dur);
      last.maxDur = Math.max(last.maxDur, dur);
    } else {
      columns.push({
        origBeat: item.origGlobalBeat,
        newBeat: item.origGlobalBeat,
        items: [item],
        minDur: dur,
        maxDur: dur,
      });
    }
  }

  if (delta > 0 && columns.length > 0) {
    // Expanding: push overlapping subsequent columns forward, cascading until a gap absorbs it
    let minRequiredStart = newEnd;
    for (let i = 0; i < columns.length; i += 1) {
      const col = columns[i];
      if (col.origBeat < minRequiredStart - 0.001) {
        col.newBeat = roundBeat(minRequiredStart);
        col.items.forEach((it) => {
          it.newGlobalBeat = col.newBeat;
        });
        // Preserve spacing for the next column: either its original inter-onset gap or this column's duration
        const nextCol = columns[i + 1];
        if (nextCol) {
          const origGap = roundBeat(nextCol.origBeat - col.origBeat);
          const stepForward =
            origGap <= col.maxDur + 0.001 ? Math.max(0.25, origGap) : col.maxDur;
          minRequiredStart = roundBeat(col.newBeat + stepForward);
        }
      } else {
        // Sufficient empty space already exists — stop rippling
        break;
      }
    }
  } else if (delta < 0 && columns.length > 0) {
    // Shortening: pull contiguous subsequent columns backward if the first followed directly after oldEnd
    const firstCol = columns[0];
    if (Math.abs(firstCol.origBeat - oldEnd) < 0.001) {
      // Ensure we never pull earlier than any overlapping inner voice in the same clef
      const innerVoiceMaxBeat = sameClefNotes
        .filter(
          (item) =>
            item.origGlobalBeat > targetGlobalBeat + 0.001 &&
            item.origGlobalBeat < oldEnd - 0.001
        )
        .reduce((max, item) => Math.max(max, item.origGlobalBeat + 0.25), newEnd);

      const targetPullStart = Math.max(newEnd, innerVoiceMaxBeat);
      const pullShift = roundBeat(targetPullStart - firstCol.origBeat);

      if (pullShift < -0.0001) {
        let prevOrigEnd = firstCol.origBeat;
        for (let i = 0; i < columns.length; i += 1) {
          const col = columns[i];
          // Stop pulling once a genuine silence gap separates phrases
          if (i > 0 && col.origBeat > prevOrigEnd + 0.001) {
            break;
          }
          col.newBeat = roundBeat(Math.max(0, col.origBeat + pullShift));
          col.items.forEach((it) => {
            it.newGlobalBeat = col.newBeat;
          });
          prevOrigEnd = roundBeat(col.origBeat + col.maxDur);
        }
      }
    }
  }

  // Determine how many measures we need (auto-append if shifted notes overflow the final measure)
  let maxMeasureIndex = score.measures.length - 1;
  for (const item of sameClefNotes) {
    const mIdx = Math.floor((item.newGlobalBeat + 0.0001) / beatsPerMeasure);
    if (mIdx > maxMeasureIndex) {
      maxMeasureIndex = mIdx;
    }
  }

  const nextMeasures: MeasureData[] = [];
  for (let mIdx = 0; mIdx <= maxMeasureIndex; mIdx += 1) {
    const existing = score.measures[mIdx];
    nextMeasures.push({
      id: existing ? existing.id : createId('m'),
      dynamic: existing?.dynamic,
      pedal: existing?.pedal,
      annotation: existing?.annotation,
      notes: [...(otherClefNotesByMeasure[mIdx] ?? [])],
    });
  }

  // Place all same-clef notes into their target measures with local beats
  for (const item of sameClefNotes) {
    const mIdx = Math.max(0, Math.floor((item.newGlobalBeat + 0.0001) / beatsPerMeasure));
    const localBeat = roundBeat(item.newGlobalBeat - mIdx * beatsPerMeasure);
    nextMeasures[mIdx].notes.push({
      ...item.note,
      beat: Math.max(0, Math.min(beatsPerMeasure - 0.125, localBeat)),
    });
  }

  // Sort notes chronologically inside each measure
  nextMeasures.forEach((m) => {
    m.notes.sort((a, b) => a.beat - b.beat);
  });

  return {
    ...score,
    measures: nextMeasures,
  };
}

export function moveNoteInScore(
  score: ScoreDocument,
  noteId: string,
  targetMeasureIndex: number,
  targetClef: NoteEvent['clef'],
  targetBeat: number,
  targetPitch: Pitch
): ScoreDocument {
  if (targetMeasureIndex < 0 || targetMeasureIndex >= score.measures.length) {
    return score;
  }

  let foundNote: NoteEvent | null = null;
  const strippedMeasures = score.measures.map((m) => {
    const idx = m.notes.findIndex((n) => n.id === noteId);
    if (idx === -1) return m;
    foundNote = m.notes[idx];
    return { ...m, notes: m.notes.filter((n) => n.id !== noteId) };
  });

  if (!foundNote) return score;

  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const moved: NoteEvent = {
    ...(foundNote as NoteEvent),
    clef: targetClef,
    beat: snapBeatToGrid(targetBeat, beatsPerMeasure, 0.25),
    pitch: targetPitch,
  };

  const measures = strippedMeasures.map((m, idx) => {
    if (idx !== targetMeasureIndex) return m;
    const nextNotes = [...m.notes, moved].sort((a, b) => a.beat - b.beat);
    return { ...m, notes: nextNotes };
  });

  const slurs = pruneOrphanedSlurs(measures, score.slurs);
  return { ...score, measures, slurs };
}

export function transposeNoteDiatonic(
  score: ScoreDocument,
  noteId: string,
  diatonicDelta: number
): ScoreDocument {
  const located = findNoteById(score, noteId);
  if (!located || located.note.isRest) return score;

  const currentDiatonic = pitchToDiatonic(located.note.pitch);
  const nextDiatonic = currentDiatonic + diatonicDelta;
  // Clamp strictly to the 88-key piano range: A0 (5) through C8 (56)
  if (nextDiatonic < 5 || nextDiatonic > 56) return score;

  const nextPitch = diatonicToPitch(nextDiatonic);
  // Keep clef intuitive when crossing far past Middle C4 (diatonic 28)
  let nextClef = located.note.clef;
  if (located.note.clef === 'treble' && nextDiatonic < 24) {
    nextClef = 'bass';
  } else if (located.note.clef === 'bass' && nextDiatonic > 32) {
    nextClef = 'treble';
  }

  return updateNoteInScore(score, noteId, { pitch: nextPitch, clef: nextClef });
}

export function deleteNoteFromScore(score: ScoreDocument, noteId: string): ScoreDocument {
  let changed = false;
  const measures = score.measures.map((m) => {
    if (!m.notes.some((n) => n.id === noteId)) return m;
    changed = true;
    return { ...m, notes: m.notes.filter((n) => n.id !== noteId) };
  });
  if (!changed) return score;
  const slurs = pruneOrphanedSlurs(measures, score.slurs);
  return { ...score, measures, slurs };
}

export function findNoteById(
  score: ScoreDocument,
  noteId: string
): { measureIndex: number; note: NoteEvent } | null {
  for (let i = 0; i < score.measures.length; i += 1) {
    const found = score.measures[i].notes.find((n) => n.id === noteId);
    if (found) return { measureIndex: i, note: found };
  }
  return null;
}

export function addMeasureToScore(
  score: ScoreDocument,
  insertAfterIndex?: number
): ScoreDocument {
  const newMeasure: MeasureData = {
    id: createId('m'),
    notes: [],
  };
  const measures = [...score.measures];
  if (
    insertAfterIndex !== undefined &&
    insertAfterIndex >= 0 &&
    insertAfterIndex < measures.length
  ) {
    measures.splice(insertAfterIndex + 1, 0, newMeasure);
  } else {
    measures.push(newMeasure);
  }
  return { ...score, measures };
}

export function removeMeasureFromScore(
  score: ScoreDocument,
  measureIndex: number
): ScoreDocument {
  if (score.measures.length <= 1) return score;
  if (measureIndex < 0 || measureIndex >= score.measures.length) return score;

  const measures = score.measures.filter((_, idx) => idx !== measureIndex);
  const maxMeasureNum = measures.length;
  const sections = score.sections
    .map((sec) => ({
      ...sec,
      startMeasure: Math.min(sec.startMeasure, maxMeasureNum),
      endMeasure: Math.min(sec.endMeasure, maxMeasureNum),
    }))
    .filter((sec) => sec.startMeasure <= sec.endMeasure);

  const slurs = pruneOrphanedSlurs(measures, score.slurs);
  return { ...score, measures, sections, slurs };
}

export function updateMeasureMeta(
  score: ScoreDocument,
  measureIndex: number,
  patch: Partial<Pick<MeasureData, 'dynamic' | 'pedal' | 'annotation'>>
): ScoreDocument {
  if (measureIndex < 0 || measureIndex >= score.measures.length) return score;
  const measures = score.measures.map((m, idx) =>
    idx === measureIndex ? { ...m, ...patch } : m
  );
  return { ...score, measures };
}

export function clearMeasureNotes(score: ScoreDocument, measureIndex: number): ScoreDocument {
  if (measureIndex < 0 || measureIndex >= score.measures.length) return score;
  const measures = score.measures.map((m, idx) =>
    idx === measureIndex ? { ...m, notes: [] } : m
  );
  const slurs = pruneOrphanedSlurs(measures, score.slurs);
  return { ...score, measures, slurs };
}

export function addSectionToScore(
  score: ScoreDocument,
  sectionInput: Omit<ScoreSection, 'id'>
): ScoreDocument {
  const maxM = score.measures.length;
  const startMeasure = Math.max(1, Math.min(maxM, sectionInput.startMeasure));
  const endMeasure = Math.max(startMeasure, Math.min(maxM, sectionInput.endMeasure));
  const section: ScoreSection = {
    ...sectionInput,
    id: createId('sec'),
    startMeasure,
    endMeasure,
  };
  const sections = [...score.sections, section].sort(
    (a, b) => a.startMeasure - b.startMeasure
  );
  return { ...score, sections };
}

export function updateSectionInScore(
  score: ScoreDocument,
  sectionId: string,
  patch: Partial<Omit<ScoreSection, 'id'>>
): ScoreDocument {
  const maxM = score.measures.length;
  const sections = score.sections
    .map((sec) => {
      if (sec.id !== sectionId) return sec;
      const startMeasure = Math.max(
        1,
        Math.min(maxM, patch.startMeasure ?? sec.startMeasure)
      );
      const endMeasure = Math.max(
        startMeasure,
        Math.min(maxM, patch.endMeasure ?? sec.endMeasure)
      );
      return { ...sec, ...patch, startMeasure, endMeasure };
    })
    .sort((a, b) => a.startMeasure - b.startMeasure);
  return { ...score, sections };
}

export function removeSectionFromScore(
  score: ScoreDocument,
  sectionId: string
): ScoreDocument {
  return {
    ...score,
    sections: score.sections.filter((s) => s.id !== sectionId),
  };
}

/** Computes the active dynamic level at any measure index by scanning backward */
export function getActiveDynamicAtMeasure(
  score: ScoreDocument,
  measureIndex: number
): DynamicLevel {
  for (let i = Math.min(measureIndex, score.measures.length - 1); i >= 0; i -= 1) {
    const dyn = score.measures[i]?.dynamic;
    if (dyn) return dyn;
  }
  return 'mf';
}

export function countTotalNotes(score: ScoreDocument): number {
  return score.measures.reduce(
    (sum, m) => sum + m.notes.filter((n) => !n.isRest).length,
    0
  );
}

/**
 * Finds the continuation note that a tied source note connects to.
 * Priority 1: Same clef, same sounding MIDI pitch starting right at source end beat.
 * Priority 2: Immediate next non-rest note in the same clef if it has the same sounding MIDI pitch.
 */
export function findTiedPartnerNote(
  score: ScoreDocument,
  noteId: string
): { measureIndex: number; note: NoteEvent } | null {
  const located = findNoteById(score, noteId);
  if (!located || located.note.isRest) return null;

  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const source = located.note;
  const sourceMidi = resolveMidiNote(source.pitch, source.accidental, score.keySignature);
  const sourceStart = roundBeat(located.measureIndex * beatsPerMeasure + source.beat);
  const sourceEnd = roundBeat(sourceStart + getNoteBeats(source.duration, source.dotted));

  interface Candidate {
    measureIndex: number;
    note: NoteEvent;
    globalBeat: number;
    midi: number;
  }

  const sameClefAfter: Candidate[] = [];
  score.measures.forEach((m, mIdx) => {
    m.notes.forEach((n) => {
      if (n.isRest || n.clef !== source.clef || n.id === source.id) return;
      const gBeat = roundBeat(mIdx * beatsPerMeasure + n.beat);
      if (gBeat <= sourceStart + 0.001) return;
      sameClefAfter.push({
        measureIndex: mIdx,
        note: n,
        globalBeat: gBeat,
        midi: resolveMidiNote(n.pitch, n.accidental, score.keySignature),
      });
    });
  });

  sameClefAfter.sort((a, b) => a.globalBeat - b.globalBeat);

  // Priority 1: exact-onset matching pitch at sourceEnd (handles polyphonic voices & chords)
  const exactMatch = sameClefAfter.find(
    (c) => c.midi === sourceMidi && Math.abs(c.globalBeat - sourceEnd) < 0.02
  );
  if (exactMatch) {
    return { measureIndex: exactMatch.measureIndex, note: exactMatch.note };
  }

  // Priority 2: immediate next onset column in the same clef contains the same pitch
  if (sameClefAfter.length > 0) {
    const firstOnset = sameClefAfter[0].globalBeat;
    const immediateMatch = sameClefAfter.find(
      (c) => Math.abs(c.globalBeat - firstOnset) < 0.02 && c.midi === sourceMidi
    );
    if (immediateMatch) {
      return { measureIndex: immediateMatch.measureIndex, note: immediateMatch.note };
    }
  }

  return null;
}

/**
 * Toggles a musical tie on a placed note.
 * - If already tied: removes the tie non-destructively (both notes remain).
 * - If untied and a matching same-pitch partner already follows: links them with a tie.
 * - If untied and no matching partner follows: inserts a tied continuation note of the same
 *   pitch right at the note's end beat (shifting subsequent notes in that clef forward across
 *   barlines and appending measures if required).
 */
export function toggleTieOnNote(
  score: ScoreDocument,
  noteId: string,
  preferredDuration?: NoteDuration
): { score: ScoreDocument; tied: boolean; createdNoteId?: string } {
  const located = findNoteById(score, noteId);
  if (!located || located.note.isRest) {
    return { score, tied: false };
  }

  const source = located.note;
  if (source.tiedToNext) {
    return {
      score: updateNoteInScore(score, noteId, { tiedToNext: false }),
      tied: false,
    };
  }

  const existingPartner = findTiedPartnerNote(score, noteId);
  if (existingPartner) {
    return {
      score: updateNoteInScore(score, noteId, { tiedToNext: true }),
      tied: true,
    };
  }

  // No matching continuation exists yet — insert one right at sourceEnd and reflow following notes
  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const targetClef = source.clef;
  const sourceGlobalBeat = roundBeat(located.measureIndex * beatsPerMeasure + source.beat);
  const insertGlobalBeat = roundBeat(
    sourceGlobalBeat + getNoteBeats(source.duration, source.dotted)
  );
  const contDuration: NoteDuration = preferredDuration ?? source.duration;
  const contBeats = getNoteBeats(contDuration, false);
  const createdNoteId = createId('n');

  interface PositionedNote {
    note: NoteEvent;
    origGlobalBeat: number;
    newGlobalBeat: number;
  }

  const sameClefNotes: PositionedNote[] = [];
  const otherClefNotesByMeasure: NoteEvent[][] = score.measures.map(() => []);

  score.measures.forEach((m, mIdx) => {
    m.notes.forEach((n) => {
      if (n.clef === targetClef) {
        const gBeat = roundBeat(mIdx * beatsPerMeasure + n.beat);
        const updated = n.id === noteId ? { ...n, tiedToNext: true } : n;
        sameClefNotes.push({
          note: updated,
          origGlobalBeat: gBeat,
          newGlobalBeat: gBeat,
        });
      } else {
        otherClefNotesByMeasure[mIdx].push(n);
      }
    });
  });

  // Group subsequent notes at or after insertGlobalBeat into beat columns so chords shift together
  const subsequent = sameClefNotes
    .filter((item) => item.origGlobalBeat >= insertGlobalBeat - 0.001)
    .sort((a, b) => a.origGlobalBeat - b.origGlobalBeat);

  interface BeatColumn {
    origBeat: number;
    newBeat: number;
    items: PositionedNote[];
    maxDur: number;
  }

  const columns: BeatColumn[] = [];
  for (const item of subsequent) {
    const last = columns[columns.length - 1];
    const dur = getNoteBeats(item.note.duration, item.note.dotted);
    if (last && Math.abs(last.origBeat - item.origGlobalBeat) < 0.001) {
      last.items.push(item);
      last.maxDur = Math.max(last.maxDur, dur);
    } else {
      columns.push({
        origBeat: item.origGlobalBeat,
        newBeat: item.origGlobalBeat,
        items: [item],
        maxDur: dur,
      });
    }
  }

  if (columns.length > 0) {
    let minRequiredStart = roundBeat(insertGlobalBeat + contBeats);
    for (let i = 0; i < columns.length; i += 1) {
      const col = columns[i];
      if (col.origBeat < minRequiredStart - 0.001) {
        col.newBeat = roundBeat(minRequiredStart);
        col.items.forEach((it) => {
          it.newGlobalBeat = col.newBeat;
        });
        const nextCol = columns[i + 1];
        if (nextCol) {
          const origGap = roundBeat(nextCol.origBeat - col.origBeat);
          const stepForward =
            origGap <= col.maxDur + 0.001 ? Math.max(0.25, origGap) : col.maxDur;
          minRequiredStart = roundBeat(col.newBeat + stepForward);
        }
      } else {
        break;
      }
    }
  }

  // Add the new tied continuation note
  const continuationNote: NoteEvent = {
    id: createdNoteId,
    clef: source.clef,
    beat: 0, // computed from globalBeat below
    duration: contDuration,
    dotted: false,
    isRest: false,
    pitch: { ...source.pitch },
    accidental: source.accidental,
    articulation: 'none',
    tiedToNext: false,
  };

  sameClefNotes.push({
    note: continuationNote,
    origGlobalBeat: insertGlobalBeat,
    newGlobalBeat: insertGlobalBeat,
  });

  // Compute required measure count (auto-append if needed)
  let maxMeasureIndex = score.measures.length - 1;
  for (const item of sameClefNotes) {
    const mIdx = Math.floor((item.newGlobalBeat + 0.0001) / beatsPerMeasure);
    if (mIdx > maxMeasureIndex) {
      maxMeasureIndex = mIdx;
    }
  }

  const nextMeasures: MeasureData[] = [];
  for (let mIdx = 0; mIdx <= maxMeasureIndex; mIdx += 1) {
    const existing = score.measures[mIdx];
    nextMeasures.push({
      id: existing ? existing.id : createId('m'),
      dynamic: existing?.dynamic,
      pedal: existing?.pedal,
      annotation: existing?.annotation,
      notes: [...(otherClefNotesByMeasure[mIdx] ?? [])],
    });
  }

  for (const item of sameClefNotes) {
    const mIdx = Math.max(0, Math.floor((item.newGlobalBeat + 0.0001) / beatsPerMeasure));
    const localBeat = roundBeat(item.newGlobalBeat - mIdx * beatsPerMeasure);
    nextMeasures[mIdx].notes.push({
      ...item.note,
      beat: Math.max(0, Math.min(beatsPerMeasure - 0.125, localBeat)),
    });
  }

  nextMeasures.forEach((m) => {
    m.notes.sort((a, b) => a.beat - b.beat);
  });

  return {
    score: { ...score, measures: nextMeasures },
    tied: true,
    createdNoteId,
  };
}

export interface ResolvedPlaybackEvent {
  id: string;
  /** Individual tied notehead spans for visual playhead highlighting */
  memberSpans: Array<{ id: string; startBeat: number; endBeat: number }>;
  midi: number;
  startBeat: number;
  endBeat: number;
  gateBeats: number;
  velocity: number;
  sustain: boolean;
}

/**
 * Compiles a ScoreDocument into sounding playback events, merging tied note chains
 * into single sustained piano strikes (used by both Web Audio playback and MIDI export).
 */
export function resolveTiedPlaybackEvents(score: ScoreDocument): ResolvedPlaybackEvent[] {
  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const consumedIds = new Set<string>();
  const events: ResolvedPlaybackEvent[] = [];

  // Build set of non-final note IDs inside active slurs so they perform with smooth legato overlap
  const slurredLegatoIds = new Set<string>();
  (score.slurs ?? []).forEach((slur) => {
    const span = getSlurSpanNotes(score, slur);
    if (!span || span.length < 2) return;
    const endBeat = span[span.length - 1].globalBeat;
    span.forEach((entry) => {
      if (entry.globalBeat < endBeat - 0.001) {
        slurredLegatoIds.add(entry.note.id);
      }
    });
  });

  score.measures.forEach((measure, measureIdx) => {
    const mStart = measureIdx * beatsPerMeasure;
    const dyn = getActiveDynamicAtMeasure(score, measureIdx);
    const baseVel = DYNAMIC_VELOCITY[dyn];

    measure.notes.forEach((note) => {
      if (note.isRest || consumedIds.has(note.id)) return;

      const midi = resolveMidiNote(note.pitch, note.accidental, score.keySignature);
      const startBeat = roundBeat(mStart + note.beat);
      const firstNominal = getNoteBeats(note.duration, note.dotted);

      const memberSpans: Array<{ id: string; startBeat: number; endBeat: number }> = [
        { id: note.id, startBeat, endBeat: roundBeat(startBeat + firstNominal) },
      ];

      let currentNote = note;
      let currentEnd = roundBeat(startBeat + firstNominal);
      let sustain = Boolean(measure.pedal);
      const visited = new Set<string>([note.id]);

      // Walk the tie chain while tiedToNext points to a valid matching partner
      while (currentNote.tiedToNext) {
        const partner = findTiedPartnerNote(score, currentNote.id);
        if (!partner || visited.has(partner.note.id)) break;
        visited.add(partner.note.id);
        consumedIds.add(partner.note.id);

        const partnerStart = roundBeat(
          partner.measureIndex * beatsPerMeasure + partner.note.beat
        );
        const partnerNominal = getNoteBeats(partner.note.duration, partner.note.dotted);
        const partnerEnd = roundBeat(partnerStart + partnerNominal);

        memberSpans.push({
          id: partner.note.id,
          startBeat: partnerStart,
          endBeat: partnerEnd,
        });
        currentEnd = Math.max(currentEnd, partnerEnd);
        if (score.measures[partner.measureIndex]?.pedal) {
          sustain = true;
        }
        currentNote = partner.note;
      }

      const totalNominalBeats = Math.max(0.125, roundBeat(currentEnd - startBeat));
      const isSlurredLegato = slurredLegatoIds.has(currentNote.id);
      let gateBeats = totalNominalBeats * (isSlurredLegato ? 1.04 : 0.95);
      let vel = baseVel;

      // Attack velocity from the first note of the tie; release character from the final note
      if (note.articulation === 'accent') {
        vel = Math.min(1, baseVel * 1.18);
      }
      if (currentNote.articulation === 'staccato') {
        // Staccato under a slur performs as gentle portato (~72%); plain staccato is crisp (~45%)
        const releaseMul = isSlurredLegato ? 0.28 : 0.55;
        gateBeats = Math.max(
          0.2,
          totalNominalBeats - getNoteBeats(currentNote.duration, currentNote.dotted) * releaseMul
        );
      } else if (currentNote.articulation === 'tenuto') {
        gateBeats = totalNominalBeats * 1.03;
      } else if (currentNote.articulation === 'fermata') {
        gateBeats = totalNominalBeats * 1.45;
      }

      events.push({
        id: note.id,
        memberSpans,
        midi,
        startBeat,
        endBeat: currentEnd,
        gateBeats,
        velocity: vel,
        sustain,
      });
    });
  });

  return events.sort((a, b) => a.startBeat - b.startBeat);
}

// ---------- Phrase Slurs (Legato Phrasing) ----------

function pruneOrphanedSlurs(
  measures: MeasureData[],
  slurs?: ScoreSlur[]
): ScoreSlur[] | undefined {
  if (!slurs || slurs.length === 0) return slurs;
  const noteClefById = new Map<string, Clef>();
  measures.forEach((m) => {
    m.notes.forEach((n) => {
      if (!n.isRest) noteClefById.set(n.id, n.clef);
    });
  });

  return slurs.filter((slur) => {
    const startClef = noteClefById.get(slur.startNoteId);
    const endClef = noteClefById.get(slur.endNoteId);
    return (
      startClef !== undefined &&
      endClef !== undefined &&
      startClef === endClef &&
      slur.startNoteId !== slur.endNoteId
    );
  });
}

export interface ClefNoteLocation {
  measureIndex: number;
  note: NoteEvent;
  globalBeat: number;
}

export function getSortedClefNotes(
  score: ScoreDocument,
  clef: Clef
): ClefNoteLocation[] {
  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const items: ClefNoteLocation[] = [];
  score.measures.forEach((m, mIdx) => {
    m.notes.forEach((n) => {
      if (n.isRest || n.clef !== clef) return;
      items.push({
        measureIndex: mIdx,
        note: n,
        globalBeat: roundBeat(mIdx * beatsPerMeasure + n.beat),
      });
    });
  });
  return items.sort((a, b) => a.globalBeat - b.globalBeat);
}

/**
 * Resolves all notes in the same clef from a slur's startNoteId through endNoteId inclusive.
 */
export function getSlurSpanNotes(
  score: ScoreDocument,
  slur: ScoreSlur
): ClefNoteLocation[] | null {
  const startLoc = findNoteById(score, slur.startNoteId);
  const endLoc = findNoteById(score, slur.endNoteId);
  if (
    !startLoc ||
    !endLoc ||
    startLoc.note.isRest ||
    endLoc.note.isRest ||
    startLoc.note.clef !== endLoc.note.clef
  ) {
    return null;
  }

  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const startBeat = roundBeat(startLoc.measureIndex * beatsPerMeasure + startLoc.note.beat);
  const endBeat = roundBeat(endLoc.measureIndex * beatsPerMeasure + endLoc.note.beat);
  if (endBeat <= startBeat + 0.001) return null;

  const clefNotes = getSortedClefNotes(score, startLoc.note.clef);
  const span = clefNotes.filter(
    (item) =>
      item.globalBeat >= startBeat - 0.001 && item.globalBeat <= endBeat + 0.001
  );
  return span.length >= 2 ? span : null;
}

/** Finds the active phrase slur covering a given note (start, end, or interior). */
export function findSlurForNote(
  score: ScoreDocument,
  noteId: string
): ScoreSlur | null {
  const slurs = score.slurs ?? [];
  if (slurs.length === 0) return null;

  // Prefer exact start/end endpoint match first
  const direct = slurs.find(
    (s) => s.startNoteId === noteId || s.endNoteId === noteId
  );
  if (direct) return direct;

  for (const slur of slurs) {
    const span = getSlurSpanNotes(score, slur);
    if (span && span.some((item) => item.note.id === noteId)) {
      return slur;
    }
  }
  return null;
}

/** Creates a phrase slur connecting any two non-rest notes in the same clef (order-independent). */
export function createSlurBetweenNotes(
  score: ScoreDocument,
  noteIdA: string,
  noteIdB: string,
  placement: SlurPlacement = 'auto'
): { score: ScoreDocument; slurId: string | null } {
  if (noteIdA === noteIdB) return { score, slurId: null };
  const locA = findNoteById(score, noteIdA);
  const locB = findNoteById(score, noteIdB);
  if (
    !locA ||
    !locB ||
    locA.note.isRest ||
    locB.note.isRest ||
    locA.note.clef !== locB.note.clef
  ) {
    return { score, slurId: null };
  }

  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const beatA = roundBeat(locA.measureIndex * beatsPerMeasure + locA.note.beat);
  const beatB = roundBeat(locB.measureIndex * beatsPerMeasure + locB.note.beat);
  if (Math.abs(beatA - beatB) < 0.001) {
    return { score, slurId: null };
  }

  const [startNoteId, endNoteId] =
    beatA < beatB ? [noteIdA, noteIdB] : [noteIdB, noteIdA];

  const existing = score.slurs ?? [];
  // Replace any slur with the same start note to keep phrasing clean
  const filtered = existing.filter(
    (s) => !(s.startNoteId === startNoteId && s.clef === locA.note.clef)
  );
  const slurId = createId('slur');
  const nextSlur: ScoreSlur = {
    id: slurId,
    clef: locA.note.clef,
    startNoteId,
    endNoteId,
    placement,
  };

  return {
    score: { ...score, slurs: [...filtered, nextSlur] },
    slurId,
  };
}

/**
 * Toggles a slur on a selected note:
 * - If the note already belongs to a slur, removes that slur.
 * - Otherwise creates a slur from this note to the next note in the same clef
 *   (or from the previous note if this is the last note in the clef).
 */
export function toggleSlurOnNote(
  score: ScoreDocument,
  noteId: string
): { score: ScoreDocument; slurId: string | null; active: boolean } {
  const existing = findSlurForNote(score, noteId);
  if (existing) {
    return {
      score: removeSlurFromScore(score, existing.id),
      slurId: null,
      active: false,
    };
  }

  const loc = findNoteById(score, noteId);
  if (!loc || loc.note.isRest) {
    return { score, slurId: null, active: false };
  }

  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const selfBeat = roundBeat(loc.measureIndex * beatsPerMeasure + loc.note.beat);
  const clefNotes = getSortedClefNotes(score, loc.note.clef);

  const nextNote = clefNotes.find((item) => item.globalBeat > selfBeat + 0.001);
  if (nextNote) {
    const res = createSlurBetweenNotes(score, noteId, nextNote.note.id);
    return { score: res.score, slurId: res.slurId, active: Boolean(res.slurId) };
  }

  // Fallback when on the final note of the clef: slur from the previous note into this note
  const prevNotes = clefNotes.filter((item) => item.globalBeat < selfBeat - 0.001);
  const prevNote = prevNotes[prevNotes.length - 1];
  if (prevNote) {
    const res = createSlurBetweenNotes(score, prevNote.note.id, noteId);
    return { score: res.score, slurId: res.slurId, active: Boolean(res.slurId) };
  }

  return { score, slurId: null, active: false };
}

/**
 * Extends (+1) or shortens (-1) a slur's end note by one onset step in the same clef.
 */
export function extendSlurByNotes(
  score: ScoreDocument,
  slurId: string,
  stepDelta: number
): ScoreDocument {
  const slurs = score.slurs ?? [];
  const target = slurs.find((s) => s.id === slurId);
  if (!target) return score;

  const startLoc = findNoteById(score, target.startNoteId);
  const endLoc = findNoteById(score, target.endNoteId);
  if (!startLoc || !endLoc) return score;

  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const startBeat = roundBeat(startLoc.measureIndex * beatsPerMeasure + startLoc.note.beat);
  const endBeat = roundBeat(endLoc.measureIndex * beatsPerMeasure + endLoc.note.beat);

  const clefNotes = getSortedClefNotes(score, startLoc.note.clef);
  // Deduplicate by onset beat so chords step as a single rhythmic beat
  const onsetRepresentatives: ClefNoteLocation[] = [];
  for (const item of clefNotes) {
    const last = onsetRepresentatives[onsetRepresentatives.length - 1];
    if (!last || Math.abs(last.globalBeat - item.globalBeat) >= 0.001) {
      onsetRepresentatives.push(item);
    }
  }

  const startIdx = onsetRepresentatives.findIndex(
    (item) => Math.abs(item.globalBeat - startBeat) < 0.001
  );
  const endIdx = onsetRepresentatives.findIndex(
    (item) => Math.abs(item.globalBeat - endBeat) < 0.001
  );
  if (startIdx === -1 || endIdx === -1) return score;

  const nextEndIdx = Math.max(
    startIdx + 1,
    Math.min(onsetRepresentatives.length - 1, endIdx + stepDelta)
  );
  if (nextEndIdx === endIdx) return score;

  const nextEndNoteId = onsetRepresentatives[nextEndIdx].note.id;
  return {
    ...score,
    slurs: slurs.map((s) =>
      s.id === slurId ? { ...s, endNoteId: nextEndNoteId } : s
    ),
  };
}

export function setSlurPlacement(
  score: ScoreDocument,
  slurId: string,
  placement: SlurPlacement
): ScoreDocument {
  const slurs = score.slurs ?? [];
  if (!slurs.some((s) => s.id === slurId)) return score;
  return {
    ...score,
    slurs: slurs.map((s) => (s.id === slurId ? { ...s, placement } : s)),
  };
}

export function removeSlurFromScore(
  score: ScoreDocument,
  slurId: string
): ScoreDocument {
  const slurs = score.slurs ?? [];
  if (!slurs.some((s) => s.id === slurId)) return score;
  return {
    ...score,
    slurs: slurs.filter((s) => s.id !== slurId),
  };
}
