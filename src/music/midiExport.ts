import { getBeatsPerMeasure } from './theory';
import { resolveTiedPlaybackEvents } from './scoreOperations';
import type { ScoreDocument } from './types';

function writeVarLen(value: number): number[] {
  let v = Math.max(0, Math.round(value));
  const bytes: number[] = [v & 0x7f];
  while ((v >>= 7) > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
  }
  return bytes;
}

function uint32BE(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function uint16BE(n: number): number[] {
  return [(n >>> 8) & 0xff, n & 0xff];
}

interface ScheduledMidiEvent {
  tick: number;
  bytes: number[];
  priority: number; // 0 = noteOff / meta, 1 = noteOn
}

/**
 * Generates a valid Standard MIDI File (SMF Format 0, Acoustic Grand Piano Program 0)
 * from any ScoreDocument.
 */
export function encodeScoreToMidi(score: ScoreDocument): Uint8Array {
  const ticksPerQuarter = 480;
  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const microsecondsPerQuarter = Math.round(60_000_000 / Math.max(40, Math.min(240, score.tempo)));

  const events: ScheduledMidiEvent[] = [];

  // Track Name meta event
  const titleBytes = Array.from(new TextEncoder().encode(score.title || 'Partitura Score'));
  events.push({
    tick: 0,
    priority: 0,
    bytes: [0xff, 0x03, ...writeVarLen(titleBytes.length), ...titleBytes],
  });

  // Tempo meta event
  events.push({
    tick: 0,
    priority: 0,
    bytes: [
      0xff,
      0x51,
      0x03,
      (microsecondsPerQuarter >>> 16) & 0xff,
      (microsecondsPerQuarter >>> 8) & 0xff,
      microsecondsPerQuarter & 0xff,
    ],
  });

  // Time signature meta event
  const denomPow = Math.round(Math.log2(score.timeSignature.denominator));
  events.push({
    tick: 0,
    priority: 0,
    bytes: [0xff, 0x58, 0x04, score.timeSignature.numerator, denomPow, 24, 8],
  });

  // Program change: Channel 0 -> Acoustic Grand Piano (0)
  events.push({
    tick: 0,
    priority: 0,
    bytes: [0xc0, 0x00],
  });

  score.measures.forEach((measure, measureIdx) => {
    const measureStartBeat = measureIdx * beatsPerMeasure;
    if (measure.pedal) {
      const startTick = Math.round(measureStartBeat * ticksPerQuarter);
      const endTick = Math.round((measureStartBeat + beatsPerMeasure - 0.05) * ticksPerQuarter);
      events.push({ tick: startTick, priority: 0, bytes: [0xb0, 64, 127] });
      events.push({ tick: endTick, priority: 0, bytes: [0xb0, 64, 0] });
    }
  });

  const resolvedNotes = resolveTiedPlaybackEvents(score);
  resolvedNotes.forEach((evt) => {
    if (evt.midi < 0 || evt.midi > 127) return;
    const vel = Math.max(20, Math.min(127, Math.round(evt.velocity * 120)));
    const startTick = Math.round(evt.startBeat * ticksPerQuarter);
    const endTick = Math.max(
      startTick + 30,
      Math.round((evt.startBeat + evt.gateBeats) * ticksPerQuarter)
    );

    events.push({
      tick: startTick,
      priority: 1,
      bytes: [0x90, evt.midi, vel],
    });
    events.push({
      tick: endTick,
      priority: 0,
      bytes: [0x80, evt.midi, 0],
    });
  });

  events.sort((a, b) => (a.tick !== b.tick ? a.tick - b.tick : a.priority - b.priority));

  const trackData: number[] = [];
  let prevTick = 0;
  for (const evt of events) {
    const delta = Math.max(0, evt.tick - prevTick);
    trackData.push(...writeVarLen(delta), ...evt.bytes);
    prevTick = evt.tick;
  }
  // End of track
  trackData.push(0x00, 0xff, 0x2f, 0x00);

  const headerChunk = [
    0x4d, 0x54, 0x68, 0x64, // "MThd"
    ...uint32BE(6),
    ...uint16BE(0), // Format 0
    ...uint16BE(1), // 1 track
    ...uint16BE(ticksPerQuarter),
  ];

  const trackChunk = [
    0x4d, 0x54, 0x72, 0x6b, // "MTrk"
    ...uint32BE(trackData.length),
    ...trackData,
  ];

  return new Uint8Array([...headerChunk, ...trackChunk]);
}
