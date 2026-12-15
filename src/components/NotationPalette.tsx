import React from 'react';
import {
  Eraser,
  GripVertical,
  HelpCircle,
  MousePointer2,
  Music2,
  PauseCircle,
} from 'lucide-react';
import { DURATION_BEATS, DURATION_LABELS } from '../music/theory';
import type {
  Accidental,
  Articulation,
  DynamicLevel,
  EditorTool,
  GuideTopicId,
  NoteDuration,
  OctaveShift,
  PaletteDragPayload,
} from '../music/types';
import { PaletteNoteIcon, SlurIcon, TieIcon } from './NotationGlyphs';

const DURATIONS: NoteDuration[] = ['whole', 'half', 'quarter', 'eighth', 'sixteenth'];
const OCTAVE_SHIFTS: Array<{ shift: OctaveShift; label: string; title: string }> = [
  { shift: -2, label: '15mb', title: 'Two octaves lower (-2 octaves)' },
  { shift: -1, label: '8vb', title: 'One octave lower (-1 octave)' },
  { shift: 0, label: 'Loco', title: 'Standard written register' },
  { shift: 1, label: '8va', title: 'One octave higher (+1 octave)' },
  { shift: 2, label: '15ma', title: 'Two octaves higher (+2 octaves)' },
];
const ACCIDENTALS: Array<{ id: Accidental; symbol: string; label: string }> = [
  { id: 'none', symbol: 'Key', label: 'Key signature default' },
  { id: 'sharp', symbol: '♯', label: 'Sharp' },
  { id: 'flat', symbol: '♭', label: 'Flat' },
  { id: 'natural', symbol: '♮', label: 'Natural' },
];

const ARTICULATIONS: Array<{ id: Articulation; label: string }> = [
  { id: 'none', label: 'Plain' },
  { id: 'staccato', label: 'Staccato' },
  { id: 'tenuto', label: 'Tenuto' },
  { id: 'accent', label: 'Accent' },
  { id: 'fermata', label: 'Fermata' },
];

const DYNAMICS: DynamicLevel[] = ['pp', 'p', 'mp', 'mf', 'f', 'ff'];

interface NotationPaletteProps {
  activeTool: EditorTool;
  activeDuration: NoteDuration;
  activeDotted: boolean;
  activeAccidental: Accidental;
  activeArticulation: Articulation;
  activeOctaveShift: OctaveShift;
  hasSelectedNote?: boolean;
  selectedNoteDuration?: NoteDuration;
  selectedNoteDotted?: boolean;
  selectedNoteTied?: boolean;
  selectedNoteSlurred?: boolean;
  selectedNoteIsRest?: boolean;
  selectedMeasureIndex: number;
  selectedMeasureDynamic?: DynamicLevel;
  selectedMeasurePedal?: boolean;
  onSelectTool: (tool: EditorTool) => void;
  onSelectDuration: (duration: NoteDuration) => void;
  onToggleDotted: () => void;
  onToggleTie: () => void;
  onToggleSlur: () => void;
  onSelectAccidental: (accidental: Accidental) => void;
  onSelectArticulation: (articulation: Articulation) => void;
  onSelectOctaveShift: (shift: OctaveShift) => void;
  onSetMeasureDynamic: (dynamic: DynamicLevel | undefined) => void;
  onToggleMeasurePedal: () => void;
  onStartPaletteDrag: (payload: PaletteDragPayload) => void;
  onEndPaletteDrag: () => void;
  onOpenGuideTopic: (topic: GuideTopicId) => void;
}

export function NotationPalette({
  activeTool,
  activeDuration,
  activeDotted,
  activeAccidental,
  activeArticulation,
  activeOctaveShift,
  hasSelectedNote = false,
  selectedNoteDuration,
  selectedNoteDotted,
  selectedNoteTied = false,
  selectedNoteSlurred = false,
  selectedNoteIsRest = false,
  selectedMeasureIndex,
  selectedMeasureDynamic,
  selectedMeasurePedal,
  onSelectTool,
  onSelectDuration,
  onToggleDotted,
  onToggleTie,
  onToggleSlur,
  onSelectAccidental,
  onSelectArticulation,
  onSelectOctaveShift,
  onSetMeasureDynamic,
  onToggleMeasurePedal,
  onStartPaletteDrag,
  onEndPaletteDrag,
  onOpenGuideTopic,
}: NotationPaletteProps) {
  const isRestMode = activeTool === 'rest';

  const handleDragStart = (
    e: React.DragEvent<HTMLButtonElement>,
    duration: NoteDuration
  ) => {
    const payload: PaletteDragPayload = {
      kind: 'palette-note',
      duration,
      isRest: isRestMode,
      dotted: activeDotted,
      accidental: isRestMode ? 'none' : activeAccidental,
      articulation: isRestMode ? 'none' : activeArticulation,
      octaveShift: isRestMode ? 0 : activeOctaveShift,
    };
    e.dataTransfer.setData('application/x-partitura-note', JSON.stringify(payload));
    e.dataTransfer.effectAllowed = 'copy';
    onStartPaletteDrag(payload);
  };

  return (
    <aside
      className="no-print w-full lg:w-[236px] bg-[#FAFAFA] border-b lg:border-b-0 lg:border-r border-[#E4E4E7] flex flex-col shrink-0 overflow-y-auto"
      aria-label="Notation tools and draggable note palette"
    >
      {/* Section 1: Cursor Tool Mode */}
      <div className="p-4 border-b border-[#E4E4E7]">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-[12px] font-semibold text-[#18181B]">Input Mode</h2>
          <button
            type="button"
            onClick={() => onOpenGuideTopic('staff')}
            aria-label="Information about input modes and grand staff"
            title="Open Grand Staff Guide"
            className="text-[#71717A] hover:text-[#18181B] transition-colors p-0.5"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {[
            { id: 'note' as const, label: 'Note', keyHint: 'N', Icon: Music2 },
            { id: 'select' as const, label: 'Select', keyHint: 'V', Icon: MousePointer2 },
            { id: 'rest' as const, label: 'Rest', keyHint: 'R', Icon: PauseCircle },
            { id: 'erase' as const, label: 'Erase', keyHint: 'E', Icon: Eraser },
          ].map(({ id, label, keyHint, Icon }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTool(id)}
                aria-pressed={active}
                data-testid={`tool-${id}`}
                className={`h-9 px-2.5 rounded-md border text-[12px] font-medium flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5] hover:border-[#D4D4D8]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </span>
                <span
                  className={`font-mono text-[10px] ${
                    active ? 'text-[#A1A1AA]' : 'text-[#A1A1AA]'
                  }`}
                >
                  {keyHint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Draggable Note & Rest Values */}
      <div className="p-4 border-b border-[#E4E4E7]">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-[12px] font-semibold text-[#18181B]">
            {isRestMode ? 'Rest Values' : 'Note Values'}
          </h2>
          <button
            type="button"
            onClick={() => onOpenGuideTopic('rhythm')}
            aria-label="Information about note durations and rhythm"
            title="Open Rhythm Guide"
            className="text-[#71717A] hover:text-[#18181B] transition-colors p-0.5"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="text-[11px] text-[#71717A] mb-3">
          {hasSelectedNote
            ? 'Click to change selected note · shifts following notes'
            : 'Drag onto the staff or click to select'}
        </p>

        <div className="space-y-1.5">
          {DURATIONS.map((dur, idx) => {
            const effectiveDur =
              hasSelectedNote && selectedNoteDuration ? selectedNoteDuration : activeDuration;
            const effectiveDot =
              hasSelectedNote && selectedNoteDotted !== undefined
                ? selectedNoteDotted
                : activeDotted;
            const isSelected = effectiveDur === dur;
            const beats = DURATION_BEATS[dur] * (effectiveDot ? 1.5 : 1);
            return (
              <button
                key={dur}
                type="button"
                draggable
                onDragStart={(e) => handleDragStart(e, dur)}
                onDragEnd={onEndPaletteDrag}
                onClick={() => {
                  onSelectDuration(dur);
                  if (!hasSelectedNote && (activeTool === 'select' || activeTool === 'erase')) {
                    onSelectTool('note');
                  }
                }}
                aria-pressed={isSelected}
                data-testid={`palette-duration-${dur}`}
                className={`w-full h-10 px-2.5 rounded-md border flex items-center justify-between text-left transition-colors cursor-grab active:cursor-grabbing ${
                  isSelected
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#18181B] border-[#E4E4E7] hover:border-[#A1A1AA] hover:bg-[#F4F4F5]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <GripVertical
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-[#71717A]' : 'text-[#A1A1AA]'
                    }`}
                  />
                  <PaletteNoteIcon
                    duration={dur}
                    isRest={isRestMode}
                    className="w-5 h-7 shrink-0"
                  />
                  <span className="text-[12px] font-medium truncate">
                    {DURATION_LABELS[dur]}
                  </span>
                </div>
                <span
                  className={`font-mono text-[11px] tabular-nums shrink-0 ${
                    isSelected ? 'text-[#D4D4D8]' : 'text-[#71717A]'
                  }`}
                >
                  {beats}b · {idx + 1}
                </span>
              </button>
            );
          })}
        </div>

        {/* Augmentation Dot Toggle */}
        <button
          type="button"
          onClick={onToggleDotted}
          aria-pressed={
            hasSelectedNote && selectedNoteDotted !== undefined
              ? selectedNoteDotted
              : activeDotted
          }
          data-testid="toggle-dotted"
          className={`mt-2 w-full h-8 px-3 rounded-md border text-[12px] font-medium flex items-center justify-between transition-colors ${
            (hasSelectedNote && selectedNoteDotted !== undefined
              ? selectedNoteDotted
              : activeDotted)
              ? 'bg-[#27272A] text-white border-[#27272A]'
              : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
          }`}
        >
          <span>Dotted Rhythm (×1.5)</span>
          <span className="font-serif text-[18px] leading-none">·</span>
        </button>

        {/* Tie (T) & Phrase Slur (S) Controls */}
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onToggleTie}
            disabled={!hasSelectedNote || selectedNoteIsRest}
            aria-pressed={Boolean(hasSelectedNote && selectedNoteTied)}
            data-testid="palette-tie-btn"
            title={
              hasSelectedNote && !selectedNoteIsRest
                ? 'Tie selected note to next matching pitch (T)'
                : 'Select a note on the staff to introduce a tie (T)'
            }
            className={`h-8 px-2.5 rounded-md border text-[12px] font-medium flex items-center justify-between transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
              hasSelectedNote && selectedNoteTied
                ? 'bg-[#18181B] text-white border-[#18181B]'
                : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
            }`}
          >
            <span className="flex items-center gap-1">
              <TieIcon className="w-3.5 h-2.5 shrink-0" />
              <span>Tie</span>
            </span>
            <span className="font-mono text-[10px] opacity-75">T</span>
          </button>

          <button
            type="button"
            onClick={onToggleSlur}
            disabled={!hasSelectedNote || selectedNoteIsRest}
            aria-pressed={Boolean(hasSelectedNote && selectedNoteSlurred)}
            data-testid="palette-slur-btn"
            title={
              hasSelectedNote && !selectedNoteIsRest
                ? 'Add or remove phrase slur on selected note (S)'
                : 'Select a note on the staff to add a phrase slur (S)'
            }
            className={`h-8 px-2.5 rounded-md border text-[12px] font-medium flex items-center justify-between transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
              hasSelectedNote && selectedNoteSlurred
                ? 'bg-[#18181B] text-white border-[#18181B]'
                : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
            }`}
          >
            <span className="flex items-center gap-1">
              <SlurIcon className="w-3.5 h-2.5 shrink-0" />
              <span>Slur</span>
            </span>
            <span className="font-mono text-[10px] opacity-75">S</span>
          </button>
        </div>
      </div>

      {/* Section 2b: Octave Register Notation (88-Key Access) */}
      <div className="px-4 py-3 border-b border-[#E4E4E7]">
        <div className="flex items-center justify-between mb-1.5">
          <h2 className="text-[12px] font-semibold text-[#18181B]">
            Octave Register
          </h2>
          <span className="font-mono text-[10.5px] text-[#71717A] tabular-nums">
            {activeOctaveShift === 0
              ? 'Standard'
              : activeOctaveShift > 0
                ? `+${activeOctaveShift} oct`
                : `${activeOctaveShift} oct`}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {OCTAVE_SHIFTS.map((item) => {
            const active = activeOctaveShift === item.shift;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onSelectOctaveShift(item.shift)}
                aria-pressed={active}
                title={item.title}
                data-testid={`octave-shift-${item.label}`}
                className={`h-7 rounded border font-serif italic font-semibold text-[11.5px] transition-colors ${
                  active
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 3: Accidentals & Articulation */}
      <div className="p-4 border-b border-[#E4E4E7]">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-[12px] font-semibold text-[#18181B]">
            Accidentals & Touch
          </h2>
          <button
            type="button"
            onClick={() => onOpenGuideTopic('harmony')}
            aria-label="Information about accidentals and key signatures"
            title="Open Harmony & Key Guide"
            className="text-[#71717A] hover:text-[#18181B] transition-colors p-0.5"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 mb-3">
          {ACCIDENTALS.map((acc) => {
            const active = activeAccidental === acc.id;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => onSelectAccidental(acc.id)}
                aria-pressed={active}
                aria-label={acc.label}
                title={acc.label}
                className={`h-8 rounded border text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
                }`}
              >
                {acc.symbol}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-1">
          {ARTICULATIONS.map((art) => {
            const active = activeArticulation === art.id;
            return (
              <button
                key={art.id}
                type="button"
                onClick={() => onSelectArticulation(art.id)}
                aria-pressed={active}
                className={`h-8 px-2 rounded border text-[11px] font-medium transition-colors truncate ${
                  active
                    ? 'bg-[#27272A] text-white border-[#27272A]'
                    : 'bg-white text-[#52525B] border-[#E4E4E7] hover:text-[#18181B] hover:bg-[#F4F4F5]'
                }`}
              >
                {art.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 4: Active Measure Expression (Dynamics & Pedal) */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[12px] font-semibold text-[#18181B]">
            Measure {selectedMeasureIndex + 1} Expression
          </h2>
          <button
            type="button"
            onClick={() => onOpenGuideTopic('expression')}
            aria-label="Information about dynamics and sustain pedal"
            title="Open Expression Guide"
            className="text-[#71717A] hover:text-[#18181B] transition-colors p-0.5"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-6 gap-1 mb-2.5">
          {DYNAMICS.map((dyn) => {
            const active = selectedMeasureDynamic === dyn;
            return (
              <button
                key={dyn}
                type="button"
                onClick={() => onSetMeasureDynamic(active ? undefined : dyn)}
                aria-pressed={active}
                aria-label={`Set dynamic ${dyn} on measure ${selectedMeasureIndex + 1}`}
                className={`h-8 rounded border font-serif italic font-semibold text-[13px] transition-colors ${
                  active
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
                }`}
              >
                {dyn}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleMeasurePedal}
          aria-pressed={Boolean(selectedMeasurePedal)}
          className={`w-full h-9 px-3 rounded-md border text-[12px] font-medium flex items-center justify-between transition-colors ${
            selectedMeasurePedal
              ? 'bg-[#18181B] text-white border-[#18181B]'
              : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
          }`}
        >
          <span>Sustain Pedal (Ped.)</span>
          <span className="font-mono text-[11px]">
            {selectedMeasurePedal ? 'On' : 'Off'}
          </span>
        </button>
      </div>
    </aside>
  );
}
