import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOctaveShiftToPitch,
  formatPitchLabel,
  getBeatsPerMeasure,
  getDiatonicChordsForKey,
  getDisplayPitchAndOttava,
  getLedgerLineSteps,
  getNoteBeats,
  getTempoMarking,
  midiToPitchAndAccidental,
  PIANO_MAX_MIDI,
  PIANO_MIN_MIDI,
  pitchToStaffStep,
  resolveMidiNote,
  snapBeatToGrid,
  staffStepToPitch,
} from './theory';
import { encodeScoreToMidi } from './midiExport';
import { createPreludeInCMajor } from './templates';

test('treble and bass clef staff step geometry matches standard music engraving', () => {
  // Bottom line of Treble clef is E4 (step 0), middle line is B4 (step 4), top line is F5 (step 8)
  assert.equal(pitchToStaffStep({ letter: 'E', octave: 4 }, 'treble'), 0);
  assert.equal(pitchToStaffStep({ letter: 'B', octave: 4 }, 'treble'), 4);
  assert.equal(pitchToStaffStep({ letter: 'F', octave: 5 }, 'treble'), 8);
  // Middle C4 sits on the first ledger line below the treble staff (step -2)
  assert.equal(pitchToStaffStep({ letter: 'C', octave: 4 }, 'treble'), -2);
  assert.deepEqual(getLedgerLineSteps(-2), [-2]);
  assert.deepEqual(getLedgerLineSteps(12), [10, 12]);
  assert.deepEqual(getLedgerLineSteps(4), []);

  // Bottom line of Bass clef is G2 (step 0), middle line is D3 (step 4), top line is A3 (step 8)
  assert.equal(pitchToStaffStep({ letter: 'G', octave: 2 }, 'bass'), 0);
  assert.equal(pitchToStaffStep({ letter: 'D', octave: 3 }, 'bass'), 4);
  assert.equal(pitchToStaffStep({ letter: 'A', octave: 3 }, 'bass'), 8);
  // Middle C4 sits on the first ledger line above the bass staff (step 10)
  assert.equal(pitchToStaffStep({ letter: 'C', octave: 4 }, 'bass'), 10);
  assert.deepEqual(staffStepToPitch(10, 'bass'), { letter: 'C', octave: 4 });
});

test('full 88-key piano bounds (A0 to C8) map automatically to legible ottava notations', () => {
  // A0 = MIDI 21, C8 = MIDI 108
  assert.equal(resolveMidiNote({ letter: 'A', octave: 0 }, 'none', 'C'), PIANO_MIN_MIDI);
  assert.equal(resolveMidiNote({ letter: 'C', octave: 8 }, 'none', 'C'), PIANO_MAX_MIDI);

  // Normal range stays loco
  assert.equal(getDisplayPitchAndOttava({ letter: 'C', octave: 4 }, 'treble').ottava, 'loco');
  assert.equal(getDisplayPitchAndOttava({ letter: 'C', octave: 6 }, 'treble').ottava, 'loco');

  // Extreme high treble maps to 8va and 15ma cleanly
  const highG6 = getDisplayPitchAndOttava({ letter: 'G', octave: 6 }, 'treble');
  assert.equal(highG6.ottava, '8va');
  assert.deepEqual(highG6.writtenPitch, { letter: 'G', octave: 5 });

  const topC8 = getDisplayPitchAndOttava({ letter: 'C', octave: 8 }, 'treble');
  assert.equal(topC8.ottava, '15ma');
  assert.deepEqual(topC8.writtenPitch, { letter: 'C', octave: 6 });

  // Extreme low bass maps to 8vb and 15mb cleanly
  const lowC2 = getDisplayPitchAndOttava({ letter: 'C', octave: 2 }, 'bass');
  assert.equal(lowC2.ottava, '8vb');
  assert.deepEqual(lowC2.writtenPitch, { letter: 'C', octave: 3 });

  const bottomA0 = getDisplayPitchAndOttava({ letter: 'A', octave: 0 }, 'bass');
  assert.equal(bottomA0.ottava, '15mb');
  assert.deepEqual(bottomA0.writtenPitch, { letter: 'A', octave: 2 });

  // Octave shift clamping keeps pitches within A0–C8
  assert.deepEqual(applyOctaveShiftToPitch({ letter: 'G', octave: 7 }, 2), {
    letter: 'C',
    octave: 8,
  });
  assert.deepEqual(applyOctaveShiftToPitch({ letter: 'C', octave: 1 }, -2), {
    letter: 'A',
    octave: 0,
  });
});

test('key signature and explicit accidentals resolve accurate MIDI note numbers', () => {
  // Middle C4 = MIDI 60
  assert.equal(resolveMidiNote({ letter: 'C', octave: 4 }, 'none', 'C'), 60);
  // In G major, F5 without accidental is F#5 (78)
  assert.equal(resolveMidiNote({ letter: 'F', octave: 5 }, 'none', 'G'), 78);
  // Natural accidental cancels G major F# back to F5 (77)
  assert.equal(resolveMidiNote({ letter: 'F', octave: 5 }, 'natural', 'G'), 77);
  // In F major, B4 without accidental is Bb4 (70)
  assert.equal(resolveMidiNote({ letter: 'B', octave: 4 }, 'none', 'F'), 70);
  // Explicit sharp on C5 in F major is C#5 (73)
  assert.equal(resolveMidiNote({ letter: 'C', octave: 5 }, 'sharp', 'F'), 73);
});

test('MIDI to staff pitch conversion chooses appropriate clef and key-aware accidentals', () => {
  const c4 = midiToPitchAndAccidental(60, 'C');
  assert.equal(c4.clef, 'treble');
  assert.deepEqual(c4.pitch, { letter: 'C', octave: 4 });
  assert.equal(c4.accidental, 'none');

  // Extreme low A0 (21) -> bass clef A0; extreme high C8 (108) -> treble clef C8
  const a0 = midiToPitchAndAccidental(21, 'C');
  assert.equal(a0.clef, 'bass');
  assert.deepEqual(a0.pitch, { letter: 'A', octave: 0 });

  const c8 = midiToPitchAndAccidental(108, 'C');
  assert.equal(c8.clef, 'treble');
  assert.deepEqual(c8.pitch, { letter: 'C', octave: 8 });

  // F#4 (66) in G major needs no explicit accidental because F# is in the key signature
  const fSharpInG = midiToPitchAndAccidental(66, 'G');
  assert.deepEqual(fSharpInG.pitch, { letter: 'F', octave: 4 });
  assert.equal(fSharpInG.accidental, 'none');

  // F natural (65) in G major requires an explicit natural sign
  const fNatInG = midiToPitchAndAccidental(65, 'G');
  assert.deepEqual(fNatInG.pitch, { letter: 'F', octave: 4 });
  assert.equal(fNatInG.accidental, 'natural');
});

test('rhythm, time signature, tempo markings, and diatonic chords compute cleanly', () => {
  assert.equal(getBeatsPerMeasure({ numerator: 4, denominator: 4 }), 4);
  assert.equal(getBeatsPerMeasure({ numerator: 3, denominator: 4 }), 3);
  assert.equal(getBeatsPerMeasure({ numerator: 6, denominator: 8 }), 3);
  assert.equal(getNoteBeats('half', true), 3);
  assert.equal(getNoteBeats('eighth', false), 0.5);
  assert.equal(snapBeatToGrid(1.42, 4, 0.5), 1.5);
  assert.equal(getTempoMarking(92), 'Moderato');
  assert.equal(formatPitchLabel({ letter: 'F', octave: 5 }, 'none', 'G'), 'F♯5');

  const chordsInC = getDiatonicChordsForKey('C');
  assert.equal(chordsInC.length, 7);
  assert.equal(chordsInC[0].name, 'C');
  assert.deepEqual(chordsInC[0].midiNotes, [60, 64, 67]);
  assert.equal(chordsInC[4].roman, 'V');
});

test('MIDI exporter generates valid SMF header and track chunks', () => {
  const score = createPreludeInCMajor();
  const bytes = encodeScoreToMidi(score);
  // Header starts with ASCII "MThd"
  const header = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  assert.equal(header, 'MThd');
  // Track chunk starts at offset 14 with ASCII "MTrk"
  const track = String.fromCharCode(bytes[14], bytes[15], bytes[16], bytes[17]);
  assert.equal(track, 'MTrk');
  assert.ok(bytes.length > 80);
});
