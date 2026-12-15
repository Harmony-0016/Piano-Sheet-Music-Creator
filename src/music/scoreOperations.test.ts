import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMeasureToScore,
  addNoteToMeasure,
  addSectionToScore,
  changeNoteDurationWithShift,
  countTotalNotes,
  createSlurBetweenNotes,
  deleteNoteFromScore,
  extendSlurByNotes,
  findNoteById,
  findSlurForNote,
  findTiedPartnerNote,
  getActiveDynamicAtMeasure,
  getSlurSpanNotes,
  moveNoteInScore,
  removeMeasureFromScore,
  resolveTiedPlaybackEvents,
  setSlurPlacement,
  toggleSlurOnNote,
  toggleTieOnNote,
  transposeNoteDiatonic,
  updateMeasureMeta,
  updateNoteInScore,
} from './scoreOperations';
import { createBlankGrandStaff, createPreludeInCMajor } from './templates';

test('adding, editing, transposing, moving, and deleting notes updates score immutably', () => {
  const initial = createBlankGrandStaff();
  assert.equal(countTotalNotes(initial), 0);

  const { score: s1, noteId } = addNoteToMeasure(initial, 0, {
    clef: 'treble',
    beat: 1,
    duration: 'quarter',
    pitch: { letter: 'G', octave: 4 },
    accidental: 'none',
    articulation: 'none',
  });
  assert.equal(countTotalNotes(s1), 1);
  assert.equal(countTotalNotes(initial), 0); // original untouched

  const s2 = updateNoteInScore(s1, noteId, { accidental: 'sharp', dotted: true });
  const located = findNoteById(s2, noteId);
  assert.equal(located?.note.accidental, 'sharp');
  assert.equal(located?.note.dotted, true);

  // Transpose up one diatonic step: G4 -> A4
  const s3 = transposeNoteDiatonic(s2, noteId, 1);
  assert.deepEqual(findNoteById(s3, noteId)?.note.pitch, { letter: 'A', octave: 4 });

  // Move note to measure 2, bass clef, beat 2, pitch C3
  const s4 = moveNoteInScore(s3, noteId, 1, 'bass', 2, { letter: 'C', octave: 3 });
  const moved = findNoteById(s4, noteId);
  assert.equal(moved?.measureIndex, 1);
  assert.equal(moved?.note.clef, 'bass');
  assert.equal(moved?.note.beat, 2);
  assert.deepEqual(moved?.note.pitch, { letter: 'C', octave: 3 });

  const s5 = deleteNoteFromScore(s4, noteId);
  assert.equal(countTotalNotes(s5), 0);
});

test('changing a placed note duration shifts following notes forward and backward across barlines', () => {
  // Build a 1-measure 4/4 score with 4 quarter notes in treble (beats 0, 1, 2, 3) + 1 bass note at beat 0
  let score = createBlankGrandStaff();
  score = { ...score, measures: [score.measures[0]] };

  const n0 = addNoteToMeasure(score, 0, {
    clef: 'treble',
    beat: 0,
    duration: 'quarter',
    pitch: { letter: 'C', octave: 5 },
    accidental: 'none',
    articulation: 'none',
  });
  score = n0.score;
  const n1 = addNoteToMeasure(score, 0, {
    clef: 'treble',
    beat: 1,
    duration: 'quarter',
    pitch: { letter: 'D', octave: 5 },
    accidental: 'none',
    articulation: 'none',
  });
  score = n1.score;
  const n2 = addNoteToMeasure(score, 0, {
    clef: 'treble',
    beat: 2,
    duration: 'quarter',
    pitch: { letter: 'E', octave: 5 },
    accidental: 'none',
    articulation: 'none',
  });
  score = n2.score;
  const n3 = addNoteToMeasure(score, 0, {
    clef: 'treble',
    beat: 3,
    duration: 'quarter',
    pitch: { letter: 'F', octave: 5 },
    accidental: 'none',
    articulation: 'none',
  });
  score = n3.score;
  const bassNote = addNoteToMeasure(score, 0, {
    clef: 'bass',
    beat: 1,
    duration: 'quarter',
    pitch: { letter: 'C', octave: 3 },
    accidental: 'none',
    articulation: 'none',
  });
  score = bassNote.score;

  // 1. Expand beat 0 quarter -> half (+1 beat): n1->beat 2, n2->beat 3, n3->Measure 2 beat 0 (auto-created!)
  const expanded = changeNoteDurationWithShift(score, n0.noteId, 'half', false);
  assert.equal(expanded.measures.length, 2);
  assert.equal(findNoteById(expanded, n0.noteId)?.note.duration, 'half');
  assert.equal(findNoteById(expanded, n0.noteId)?.note.beat, 0);
  assert.equal(findNoteById(expanded, n1.noteId)?.measureIndex, 0);
  assert.equal(findNoteById(expanded, n1.noteId)?.note.beat, 2);
  assert.equal(findNoteById(expanded, n2.noteId)?.measureIndex, 0);
  assert.equal(findNoteById(expanded, n2.noteId)?.note.beat, 3);
  assert.equal(findNoteById(expanded, n3.noteId)?.measureIndex, 1);
  assert.equal(findNoteById(expanded, n3.noteId)?.note.beat, 0);
  // Bass clef note untouched
  assert.equal(findNoteById(expanded, bassNote.noteId)?.measureIndex, 0);
  assert.equal(findNoteById(expanded, bassNote.noteId)?.note.beat, 1);

  // 2. Shorten beat 0 half -> eighth (-1.5 beats): n1->0.5, n2->1.5, n3->2.5 (pulled back into M1!)
  const shortened = changeNoteDurationWithShift(expanded, n0.noteId, 'eighth', false);
  assert.equal(findNoteById(shortened, n0.noteId)?.note.duration, 'eighth');
  assert.equal(findNoteById(shortened, n1.noteId)?.measureIndex, 0);
  assert.equal(findNoteById(shortened, n1.noteId)?.note.beat, 0.5);
  assert.equal(findNoteById(shortened, n2.noteId)?.measureIndex, 0);
  assert.equal(findNoteById(shortened, n2.noteId)?.note.beat, 1.5);
  assert.equal(findNoteById(shortened, n3.noteId)?.measureIndex, 0);
  assert.equal(findNoteById(shortened, n3.noteId)?.note.beat, 2.5);
});

test('measures, dynamics inheritance, and musical sections stay consistent', () => {
  let score = createPreludeInCMajor();
  const initialLen = score.measures.length;
  assert.equal(getActiveDynamicAtMeasure(score, 0), 'mp');
  assert.equal(getActiveDynamicAtMeasure(score, 3), 'mp'); // inherits from m1
  assert.equal(getActiveDynamicAtMeasure(score, 4), 'mf'); // m5 sets mf

  score = addMeasureToScore(score);
  assert.equal(score.measures.length, initialLen + 1);

  score = updateMeasureMeta(score, initialLen, { dynamic: 'ff', pedal: true });
  assert.equal(getActiveDynamicAtMeasure(score, initialLen), 'ff');

  score = addSectionToScore(score, {
    rehearsalMark: 'C',
    name: 'Coda',
    startMeasure: 8,
    endMeasure: 9,
    character: 'Quiet closing echo',
    notes: 'Hold final tonic softly.',
  });
  assert.equal(score.sections.length, 3);
  assert.equal(score.sections[2].name, 'Coda');

  // Removing the last measure clamps section endMeasure cleanly
  score = removeMeasureFromScore(score, initialLen);
  assert.equal(score.measures.length, initialLen);
  assert.equal(score.sections[2].endMeasure, initialLen);
});

test('musical ties link existing same-pitch notes, insert continuations across barlines, and merge playback', () => {
  let score = createBlankGrandStaff();
  score = { ...score, measures: [score.measures[0]] };

  // Place E4 on Beat 4 (beat index 3) of Measure 1
  const first = addNoteToMeasure(score, 0, {
    clef: 'treble',
    beat: 3,
    duration: 'quarter',
    pitch: { letter: 'E', octave: 4 },
    accidental: 'none',
    articulation: 'none',
  });
  score = first.score;

  // 1. Toggle tie on last beat of Measure 1 -> auto-appends Measure 2 and places tied E4 on M2 Beat 1
  const t1 = toggleTieOnNote(score, first.noteId);
  assert.equal(t1.tied, true);
  assert.ok(t1.createdNoteId);
  assert.equal(t1.score.measures.length, 2);
  assert.equal(findNoteById(t1.score, first.noteId)?.note.tiedToNext, true);
  const contLoc = findNoteById(t1.score, t1.createdNoteId);
  assert.equal(contLoc?.measureIndex, 1);
  assert.equal(contLoc?.note.beat, 0);
  assert.deepEqual(contLoc?.note.pitch, { letter: 'E', octave: 4 });

  // Partner lookup finds the cross-barline continuation
  const partner = findTiedPartnerNote(t1.score, first.noteId);
  assert.equal(partner?.note.id, t1.createdNoteId);

  // Playback compilation merges both quarter notes into a single 2-beat strike with 2 member spans
  const events = resolveTiedPlaybackEvents(t1.score);
  assert.equal(events.length, 1);
  assert.equal(events[0].startBeat, 3);
  assert.equal(events[0].endBeat, 5);
  assert.equal(events[0].memberSpans.length, 2);

  // 2. Untie non-destructively: both notes stay, now 2 separate playback strikes
  const t2 = toggleTieOnNote(t1.score, first.noteId);
  assert.equal(t2.tied, false);
  assert.equal(countTotalNotes(t2.score), 2);
  assert.equal(resolveTiedPlaybackEvents(t2.score).length, 2);

  // 3. Re-tie when matching partner already exists: links without creating a 3rd note
  const t3 = toggleTieOnNote(t2.score, first.noteId);
  assert.equal(t3.tied, true);
  assert.equal(t3.createdNoteId, undefined);
  assert.equal(countTotalNotes(t3.score), 2);
  assert.equal(resolveTiedPlaybackEvents(t3.score).length, 1);
});

test('phrase slurs span multi-note phrases across barlines, apply legato playback, and prune cleanly on delete', () => {
  const score = createPreludeInCMajor();

  // 1. Toggle slur on first treble note (p1_t1) -> links p1_t1 to p1_t2
  const s1 = toggleSlurOnNote(score, 'p1_t1');
  assert.equal(s1.active, true);
  assert.ok(s1.slurId);
  const slur1 = findSlurForNote(s1.score, 'p1_t1');
  assert.equal(slur1?.startNoteId, 'p1_t1');
  assert.equal(slur1?.endNoteId, 'p1_t2');

  // 2. Extend slur by +2 notes -> spans p1_t1 through p1_t4 (4 notes)
  const s2 = extendSlurByNotes(extendSlurByNotes(s1.score, s1.slurId, 1), s1.slurId, 1);
  const slur2 = findSlurForNote(s2, 'p1_t3'); // interior note resolves same slur
  assert.equal(slur2?.endNoteId, 'p1_t4');
  const span = getSlurSpanNotes(s2, slur2!);
  assert.equal(span?.length, 4);

  // Playback applies legato gate (> 1.0 beat) to interior/start notes (p1_t1..p1_t3) and normal lift to phrase end (p1_t4)
  const events = resolveTiedPlaybackEvents(s2);
  const ev1 = events.find((e) => e.id === 'p1_t1');
  const ev4 = events.find((e) => e.id === 'p1_t4');
  assert.ok(ev1 && ev1.gateBeats > 1.0, 'slurred start note should play legato (> 1.0 beat)');
  assert.ok(ev4 && ev4.gateBeats < 1.0, 'slur final note should lift gently (< 1.0 beat)');

  // 3. Placement override & custom cross-barline slur (order-independent)
  const s3 = setSlurPlacement(s2, s1.slurId, 'above');
  assert.equal(findSlurForNote(s3, 'p1_t1')?.placement, 'above');

  const custom = createSlurBetweenNotes(score, 'p2_t1', 'p1_t4');
  assert.ok(custom.slurId);
  const crossSlur = findSlurForNote(custom.score, 'p1_t4');
  assert.equal(crossSlur?.startNoteId, 'p1_t4');
  assert.equal(crossSlur?.endNoteId, 'p2_t1');

  // 4. Deleting an endpoint note prunes orphaned slur cleanly
  const pruned = deleteNoteFromScore(custom.score, 'p2_t1');
  assert.equal(pruned.slurs?.length ?? 0, 0);
});
