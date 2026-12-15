import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PianoNoteTracker,
  decomposeDurationIntoSegments,
  detectPolyphonicPitchesFromSpectrum,
  identifyChordLabel,
  transcribeRecordedNotesToScore,
  type RecordedNoteEvent,
} from './pianoTranscriber.ts';
import { createBlankGrandStaff } from './templates.ts';
import { midiToFrequency } from './theory.ts';

/**
 * Helper to synthesize a realistic multi-harmonic piano magnitude spectrum for testing.
 */
function buildSyntheticPianoSpectrum(
  midis: number[],
  sampleRate = 44100,
  fftSize = 8192
): Float32Array {
  const bins = new Float32Array(fftSize / 2);
  const binHz = sampleRate / fftSize;
  const harmonicAmps = [0.65, 0.36, 0.22, 0.14, 0.08, 0.05];
  const B = 0.00012;

  for (const midi of midis) {
    const f0 = midiToFrequency(midi);
    harmonicAmps.forEach((amp, idx) => {
      const h = idx + 1;
      const fh = h * f0 * Math.sqrt(1 + B * h * h);
      const bin = Math.round(fh / binHz);
      if (bin >= 1 && bin < bins.length - 1) {
        bins[bin] += amp;
        bins[bin - 1] += amp * 0.28;
        bins[bin + 1] += amp * 0.28;
      }
    });
  }
  return bins;
}

test('polyphonic spectrum detector accurately identifies single notes, chords, and true octaves', () => {
  // 1. Single note C4 (MIDI 60) must NOT hallucinate an octave ghost at C5 (MIDI 72)
  const singleC4 = buildSyntheticPianoSpectrum([60]);
  const resSingle = detectPolyphonicPitchesFromSpectrum(singleC4, {
    sampleRate: 44100,
    fftSize: 8192,
    sensitivity: 0.6,
  });
  assert.deepEqual(
    resSingle.map((r) => r.midi),
    [60]
  );

  // 2. C Major triad (C4 + E4 + G4 = MIDI 60, 64, 67)
  const cMajor = buildSyntheticPianoSpectrum([60, 64, 67]);
  const resChord = detectPolyphonicPitchesFromSpectrum(cMajor, {
    sampleRate: 44100,
    fftSize: 8192,
    sensitivity: 0.65,
  });
  assert.deepEqual(
    resChord.map((r) => r.midi),
    [60, 64, 67]
  );
  assert.equal(identifyChordLabel(resChord.map((r) => r.midi)), 'C Major');

  // 3. Genuine octave (C4 + C5 = MIDI 60, 72) has independent odd harmonics at 3*f(C5)
  const octaveC = buildSyntheticPianoSpectrum([60, 72]);
  const resOctave = detectPolyphonicPitchesFromSpectrum(octaveC, {
    sampleRate: 44100,
    fftSize: 8192,
    sensitivity: 0.65,
  });
  assert.deepEqual(
    resOctave.map((r) => r.midi),
    [60, 72]
  );
  assert.equal(identifyChordLabel([60, 72]), 'C Octave');

  // 4. Two-handed wide voicing spanning bass & treble octaves (C3, G3, E4, C5)
  const wideChord = buildSyntheticPianoSpectrum([48, 55, 64, 72]);
  const resWide = detectPolyphonicPitchesFromSpectrum(wideChord, {
    sampleRate: 44100,
    fftSize: 8192,
    sensitivity: 0.65,
  });
  assert.deepEqual(
    resWide.map((r) => r.midi),
    [48, 55, 64, 72]
  );
});

test('PianoNoteTracker debounces noise, tracks sustained holds, and detects repeated strikes', () => {
  const tracker = new PianoNoteTracker({
    confirmFrames: 2,
    releaseFrames: 2,
    minDurationSec: 0.08,
  });

  // Single-frame glitch is ignored
  tracker.processFrame(0.0, [{ midi: 60, score: 0.2, fundamentalEnergy: 0.2 }]);
  tracker.processFrame(0.04, []);
  assert.equal(tracker.getCompletedEvents().length, 0);

  // Sustained C4 from 0.10s to 0.42s, then sharp re-strike at 0.46s
  tracker.processFrame(0.10, [{ midi: 60, score: 0.35, fundamentalEnergy: 0.35 }]);
  tracker.processFrame(0.14, [{ midi: 60, score: 0.32, fundamentalEnergy: 0.32 }]);
  tracker.processFrame(0.30, [{ midi: 60, score: 0.14, fundamentalEnergy: 0.14 }]);
  tracker.processFrame(0.46, [{ midi: 60, score: 0.42, fundamentalEnergy: 0.42 }]); // re-attack!
  tracker.processFrame(0.62, [{ midi: 60, score: 0.25, fundamentalEnergy: 0.25 }]);
  const events = tracker.flush(0.66);

  assert.equal(events.length, 2);
  assert.equal(events[0].midi, 60);
  assert.equal(events[1].midi, 60);
  assert.ok(events[1].startSec > events[0].startSec);
});

test('transcribeRecordedNotesToScore recognizes chords, octaves, cross-barline ties, and legato slurs', () => {
  const base = createBlankGrandStaff();
  base.tempo = 120; // 0.5 sec per beat

  // Verify compound duration decomposition (2.5 beats = half + eighth)
  const segs = decomposeDurationIntoSegments(2.5);
  assert.deepEqual(
    segs.map((s) => `${s.duration}${s.dotted ? '.' : ''}`),
    ['half', 'eighth']
  );

  // Recorded sequence at 120 BPM (0.5s/beat, 4/4 = 2.0s/bar):
  // - Beat 0: Left-hand bass C2 (MIDI 36) + right-hand legato melody E4 -> G4 -> C5 (overlapping slightly -> slur!)
  // - Beat 3: Right-hand A4 held for 2.0 beats (1.0s) crossing the barline into Measure 2 -> automatic TIE!
  // - Measure 2 Beat 1: Simultaneous C Major triad (C4 + E4 + G4) within 25ms -> chord!
  const recorded: RecordedNoteEvent[] = [
    { midi: 36, startSec: 0.5, endSec: 2.0, velocity: 0.72, peakEnergy: 0.3 }, // C2 bass (3 beats)
    { midi: 64, startSec: 0.5, endSec: 1.02, velocity: 0.75, peakEnergy: 0.3 }, // E4 beat 0 -> overlaps G4
    { midi: 67, startSec: 1.0, endSec: 1.52, velocity: 0.78, peakEnergy: 0.3 }, // G4 beat 1 -> overlaps C5
    { midi: 72, startSec: 1.5, endSec: 1.92, velocity: 0.8, peakEnergy: 0.32 }, // C5 beat 2 (gap before A4)
    { midi: 69, startSec: 2.0, endSec: 3.0, velocity: 0.76, peakEnergy: 0.3 }, // A4 beat 3 -> crosses barline!
    // Simultaneous C Major triad in Measure 2 Beat 1 (t = 3.0s -> beat 5)
    { midi: 60, startSec: 3.0, endSec: 3.9, velocity: 0.74, peakEnergy: 0.3 },
    { midi: 64, startSec: 3.015, endSec: 3.9, velocity: 0.74, peakEnergy: 0.3 },
    { midi: 67, startSec: 3.025, endSec: 3.9, velocity: 0.74, peakEnergy: 0.3 },
  ];

  const result = transcribeRecordedNotesToScore(base, recorded, {
    quantizeGrid: 'eighth',
    mode: 'replace',
  });

  // 1. Cross-barline tie created for A4 held from M1 B4 into M2 B1
  assert.ok(result.summary.tieCount >= 1, 'Expected automatic cross-barline tie');
  const m1TiedA4 = result.score.measures[0].notes.find(
    (n) => n.clef === 'treble' && n.pitch.letter === 'A' && n.tiedToNext
  );
  assert.ok(m1TiedA4, 'Expected tied A4 in Measure 1');

  // 2. Legato phrase slur detected across E4 -> G4 -> C5
  assert.ok(result.summary.slurCount >= 1, 'Expected automatic legato phrase slur');
  assert.ok((result.score.slurs ?? []).length >= 1);

  // 3. Chords aligned cleanly on the same quantized beat
  assert.ok(result.summary.chordCount >= 2, 'Expected simultaneous chords recognized');
  const m2ChordNotes = result.score.measures[1].notes.filter(
    (n) => n.clef === 'treble' && n.beat === 1
  );
  assert.equal(m2ChordNotes.length, 3, 'Expected all 3 notes of C Major triad aligned on M2 Beat 2');

  // 4. Bass octave (C2) routed to bass clef and treble melody to treble clef
  assert.ok(
    result.score.measures[0].notes.some((n) => n.clef === 'bass' && n.pitch.octave === 2),
    'Expected C2 routed to bass clef'
  );
  assert.equal(result.summary.lowestMidi, 36);
  assert.equal(result.summary.highestMidi, 72);
});
