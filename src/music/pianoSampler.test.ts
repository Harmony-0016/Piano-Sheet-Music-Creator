import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SALAMANDER_SAMPLES,
  computeAcousticVoiceParams,
  findNearestSample,
} from './pianoSampler.ts';

test('Salamander grand piano manifest covers all 88 keys within ±1 semitone', () => {
  const allMidis = SALAMANDER_SAMPLES.map((s) => s.midi);
  assert.equal(allMidis.length, 30);
  assert.equal(allMidis[0], 21); // A0
  assert.equal(allMidis[allMidis.length - 1], 108); // C8

  for (let midi = 21; midi <= 108; midi += 1) {
    const match = findNearestSample(midi, allMidis);
    assert.ok(match, `Expected sample match for MIDI ${midi}`);
    assert.ok(
      Math.abs(match.semitoneOffset) <= 1,
      `MIDI ${midi} shifted by ${match.semitoneOffset} semitones (expected <= 1)`
    );
    assert.ok(
      match.playbackRate > 0.94 && match.playbackRate < 1.06,
      `Playback rate ${match.playbackRate} out of natural acoustic bounds`
    );
  }
});

test('partial sample loading interpolates smoothly to the closest loaded sample', () => {
  const partial = [48, 60, 72]; // C3, C4, C5 only
  const matchG4 = findNearestSample(67, partial);
  assert.ok(matchG4);
  assert.equal(matchG4.sampleMidi, 72);
  assert.equal(matchG4.semitoneOffset, -5);

  const matchExact = findNearestSample(60, partial);
  assert.ok(matchExact);
  assert.equal(matchExact.sampleMidi, 60);
  assert.equal(matchExact.playbackRate, 1);

  assert.equal(findNearestSample(60, []), null);
});

test('acoustic voice parameters scale brightness with velocity and leave high treble undamped', () => {
  const softMiddleC = computeAcousticVoiceParams(60, 0.25, 0.6, false);
  const loudMiddleC = computeAcousticVoiceParams(60, 0.95, 0.6, false);
  assert.ok(loudMiddleC.filterHz > softMiddleC.filterHz * 2.5);
  assert.ok(loudMiddleC.gain > softMiddleC.gain * 2);

  const pedaledMiddleC = computeAcousticVoiceParams(60, 0.7, 0.6, true);
  assert.ok(pedaledMiddleC.releaseSec > softMiddleC.releaseSec * 4);

  const highTreble = computeAcousticVoiceParams(96, 0.7, 0.5, false);
  assert.equal(highTreble.isUndampedTreble, true);
  assert.ok(highTreble.releaseSec > 1.3);
  assert.ok(highTreble.pan > 0);

  const lowBass = computeAcousticVoiceParams(28, 0.7, 0.5, false);
  assert.equal(lowBass.isUndampedTreble, false);
  assert.ok(lowBass.pan < 0);
});
