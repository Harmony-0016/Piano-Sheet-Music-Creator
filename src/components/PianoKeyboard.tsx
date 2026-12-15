import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';
import { PIANO_MAX_MIDI, PIANO_MIN_MIDI } from '../music/theory';
import type { GuideTopicId } from '../music/types';

interface PianoKeyDef {
  midi: number;
  label: string;
  isBlack: boolean;
  whiteIndex: number; // 0..51 across all 88 piano keys (52 white, 36 black)
}

const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const BLACK_SEMITONES = new Set([1, 3, 6, 8, 10]);

interface PianoKeyboardProps {
  activeMidiNotes: number[];
  stepInputEnabled: boolean;
  selectedMeasureIndex: number;
  onToggleStepInput: () => void;
  onPressKey: (midi: number) => void;
  onHide: () => void;
  onOpenGuide: (topic: GuideTopicId) => void;
}

export function PianoKeyboard({
  activeMidiNotes,
  stepInputEnabled,
  selectedMeasureIndex,
  onToggleStepInput,
  onPressKey,
  onHide,
  onOpenGuide,
}: PianoKeyboardProps) {
  const [pressedMidi, setPressedMidi] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'all88' | 'zoomed'>('all88');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const { whiteKeys, blackKeys } = useMemo(() => {
    const whites: PianoKeyDef[] = [];
    const blacks: PianoKeyDef[] = [];
    let wIndex = 0;

    // Full 88-key concert grand range: A0 (21) through C8 (108)
    for (let midi = PIANO_MIN_MIDI; midi <= PIANO_MAX_MIDI; midi += 1) {
      const semi = midi % 12;
      const octave = Math.floor(midi / 12) - 1;
      const isBlack = BLACK_SEMITONES.has(semi);
      const label = `${NOTE_NAMES[semi]}${octave}`;
      if (isBlack) {
        blacks.push({ midi, label, isBlack: true, whiteIndex: wIndex - 1 });
      } else {
        whites.push({ midi, label, isBlack: false, whiteIndex: wIndex });
        wIndex += 1;
      }
    }
    return { whiteKeys: whites, blackKeys: blacks };
  }, []);

  const activeSet = useMemo(() => new Set(activeMidiNotes), [activeMidiNotes]);
  const whiteKeyWidthPct = 100 / whiteKeys.length; // 52 white keys

  const triggerKey = (midi: number) => {
    setPressedMidi(midi);
    onPressKey(midi);
    window.setTimeout(() => {
      setPressedMidi((prev) => (prev === midi ? null : prev));
    }, 180);
  };

  const jumpToRegister = (fraction: number) => {
    setViewMode('zoomed');
    window.requestAnimationFrame(() => {
      const el = scrollContainerRef.current;
      if (!el) return;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      el.scrollTo({ left: maxScroll * fraction, behavior: 'smooth' });
    });
  };

  return (
    <section
      className="no-print bg-[#F4F4F5] border-t border-[#D4D4D8] shrink-0"
      aria-label="Full 88-key interactive grand piano keyboard"
    >
      {/* Keyboard utility strip */}
      <div className="h-9 px-3 sm:px-4 border-b border-[#E4E4E7] flex items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-[#18181B] whitespace-nowrap">
            88-Key Grand Piano
          </span>
          <span className="hidden md:inline text-[#A1A1AA]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#71717A] hidden md:inline whitespace-nowrap truncate">
            A0–C8 ·{' '}
            {stepInputEnabled
              ? `Inserting into Measure ${selectedMeasureIndex + 1}`
              : 'Audition mode'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* View Mode & Octave Jump */}
          <div className="hidden sm:flex items-center bg-[#E4E4E7] p-0.5 rounded text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode('all88')}
              aria-pressed={viewMode === 'all88'}
              data-testid="keyboard-mode-all88"
              className={`h-6 px-2 rounded-[3px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'all88'
                  ? 'bg-white text-[#111214] shadow-xs'
                  : 'text-[#52525B] hover:text-[#111214]'
              }`}
            >
              All 88
            </button>
            <button
              type="button"
              onClick={() => jumpToRegister(0)}
              className={`h-6 px-1.5 rounded-[3px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'zoomed'
                  ? 'text-[#27272A] hover:bg-white/70'
                  : 'text-[#52525B] hover:text-[#111214]'
              }`}
              title="Zoom to low octaves (A0–B2)"
            >
              Low
            </button>
            <button
              type="button"
              onClick={() => jumpToRegister(0.46)}
              className={`h-6 px-1.5 rounded-[3px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'zoomed'
                  ? 'text-[#27272A] hover:bg-white/70'
                  : 'text-[#52525B] hover:text-[#111214]'
              }`}
              title="Zoom to middle octaves (C3–B5)"
            >
              Mid
            </button>
            <button
              type="button"
              onClick={() => jumpToRegister(1)}
              className={`h-6 px-1.5 rounded-[3px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'zoomed'
                  ? 'text-[#27272A] hover:bg-white/70'
                  : 'text-[#52525B] hover:text-[#111214]'
              }`}
              title="Zoom to high octaves (C6–C8)"
            >
              High
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleStepInput}
            aria-pressed={stepInputEnabled}
            data-testid="step-input-toggle"
            className={`h-6 px-2.5 rounded border text-[11px] font-medium transition-colors whitespace-nowrap ${
              stepInputEnabled
                ? 'bg-[#18181B] text-white border-[#18181B]'
                : 'bg-white text-[#52525B] border-[#D4D4D8] hover:text-[#18181B]'
            }`}
          >
            {stepInputEnabled ? 'Step Input: On' : 'Insert to Score'}
          </button>

          <button
            type="button"
            onClick={() => onOpenGuide('staff')}
            aria-label="Keyboard and octave notation reference"
            className="text-[#71717A] hover:text-[#18181B] p-1"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onHide}
            aria-label="Collapse piano keyboard"
            className="h-6 w-6 rounded flex items-center justify-center text-[#52525B] hover:bg-[#E4E4E7] hover:text-[#18181B]"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Full 88-Key Monochrome Ivory & Ebony Keyboard Bed */}
      <div ref={scrollContainerRef} className="px-3 py-2 overflow-x-auto">
        <div
          className={`relative h-[92px] mx-auto select-none border border-[#A1A1AA] bg-[#18181B] rounded-b-[4px] overflow-hidden ${
            viewMode === 'all88' ? 'w-full min-w-[780px]' : 'w-[1720px]'
          }`}
          data-testid="piano-keyboard-88"
        >
          {/* 52 White Keys (A0 – C8) */}
          <div className="flex h-full w-full">
            {whiteKeys.map((k) => {
              const isActive = activeSet.has(k.midi) || pressedMidi === k.midi;
              const isC = k.midi % 12 === 0;
              const isMiddleC = k.midi === 60;
              const isLowestA = k.midi === 21;
              return (
                <button
                  key={k.midi}
                  type="button"
                  onPointerDown={() => triggerKey(k.midi)}
                  aria-label={`Piano key ${k.label}`}
                  title={isMiddleC ? 'C4 (Middle C)' : k.label}
                  data-testid={`piano-key-${k.midi}`}
                  style={{ width: `${whiteKeyWidthPct}%` }}
                  className={`relative h-full border-r last:border-r-0 border-[#D4D4D8] flex flex-col justify-end items-center pb-1 transition-colors ${
                    isActive
                      ? 'bg-[#D4D4D8] text-[#111214]'
                      : 'bg-white hover:bg-[#F4F4F5] text-[#71717A]'
                  }`}
                >
                  {(isC || isLowestA) && (
                    <span
                      className={`font-mono text-[8.5px] leading-none tracking-tighter ${
                        isMiddleC
                          ? 'font-bold text-[#111214] underline underline-offset-2'
                          : 'font-medium text-[#71717A]'
                      }`}
                    >
                      {k.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 36 Black Keys (A♯0 – A♯7) */}
          {blackKeys.map((k) => {
            const isActive = activeSet.has(k.midi) || pressedMidi === k.midi;
            const leftPct = (k.whiteIndex + 0.66) * whiteKeyWidthPct;
            const widthPct = whiteKeyWidthPct * 0.66;
            return (
              <button
                key={k.midi}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  triggerKey(k.midi);
                }}
                aria-label={`Piano key ${k.label}`}
                title={k.label}
                data-testid={`piano-key-${k.midi}`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className={`absolute top-0 h-[58%] rounded-b-[2px] border border-[#09090B] z-10 transition-colors ${
                  isActive
                    ? 'bg-[#52525B]'
                    : 'bg-[#18181B] hover:bg-[#27272A]'
                }`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
