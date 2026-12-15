import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  applyOctaveShiftToPitch,
  DURATION_LABELS,
  formatPitchLabel,
  getBeatsPerMeasure,
  getDisplayPitchAndOttava,
  getLedgerLineSteps,
  getTempoMarking,
  KEY_SIGNATURES,
  octaveShiftToOttava,
  resolveMidiNote,
  shouldStemPointUp,
  snapBeatToGrid,
  staffStepToPitch,
} from '../music/theory';
import type {
  Accidental,
  Articulation,
  Clef,
  EditorTool,
  NoteDuration,
  NoteEvent,
  OctaveShift,
  OttavaMark,
  PaletteDragPayload,
  Pitch,
  ScoreDocument,
  ScoreSection,
} from '../music/types';
import {
  findSlurForNote,
  findTiedPartnerNote,
  getSlurSpanNotes,
} from '../music/scoreOperations';
import {
  AccidentalGlyph,
  ArticulationGlyph,
  BassClefGlyph,
  buildSlurArcPath,
  buildTieArcPath,
  GrandStaffBrace,
  RestGlyph,
  SlurIcon,
  TieIcon,
  TrebleClefGlyph,
} from './NotationGlyphs';

const PAGE_WIDTH = 920;
const PAGE_MARGIN_X = 44;
const USABLE_WIDTH = PAGE_WIDTH - PAGE_MARGIN_X * 2;
const MEASURES_PER_SYSTEM = 4;

const LINE_SPACING = 9;
const HALF_STEP = LINE_SPACING / 2; // 4.5px per diatonic step
const SYSTEM_HEIGHT = 216;
const TREBLE_TOP_Y = 50;
const TREBLE_BOTTOM_Y = TREBLE_TOP_Y + LINE_SPACING * 4; // 86
const BASS_TOP_Y = 136;
const BASS_BOTTOM_Y = BASS_TOP_Y + LINE_SPACING * 4; // 172

interface StaffTarget {
  systemIndex: number;
  measureIndex: number;
  clef: Clef;
  beat: number;
  staffStep: number;
  pitch: Pitch;
  ottava: OttavaMark;
  x: number;
  y: number;
}

interface GrandStaffCanvasProps {
  score: ScoreDocument;
  activeTool: EditorTool;
  activeDuration: NoteDuration;
  activeDotted: boolean;
  activeAccidental: Accidental;
  activeArticulation: Articulation;
  activeOctaveShift: OctaveShift;
  selectedNoteId: string | null;
  selectedMeasureIndex: number;
  isPlaying: boolean;
  playheadBeat: number;
  activeNoteIds: string[];
  paletteDragPayload: PaletteDragPayload | null;
  slurPickSourceId: string | null;
  onSelectNote: (noteId: string | null, measureIndex?: number) => void;
  onSelectMeasure: (measureIndex: number) => void;
  onPlaceNote: (
    measureIndex: number,
    noteInput: Omit<NoteEvent, 'id'>
  ) => void;
  onMoveNote: (
    noteId: string,
    measureIndex: number,
    clef: Clef,
    beat: number,
    pitch: Pitch
  ) => void;
  onChangeNoteDuration: (
    noteId: string,
    duration: NoteDuration,
    dotted?: boolean
  ) => void;
  onToggleTie: (noteId: string) => void;
  onToggleSlur: (noteId: string) => void;
  onExtendSlur: (slurId: string, delta: number) => void;
  onCompleteSlurPick: (targetNoteId: string) => void;
  onCancelSlurPick: () => void;
  onDeleteNote: (noteId: string) => void;
  onPreviewPitch: (midi: number) => void;
  onSelectSection: (section: ScoreSection) => void;
  onAddMeasure: () => void;
  onEditTitleClick: () => void;
}

export function GrandStaffCanvas({
  score,
  activeTool,
  activeDuration,
  activeDotted,
  activeAccidental,
  activeArticulation,
  activeOctaveShift,
  selectedNoteId,
  selectedMeasureIndex,
  isPlaying,
  playheadBeat,
  activeNoteIds,
  paletteDragPayload,
  slurPickSourceId,
  onSelectNote,
  onSelectMeasure,
  onPlaceNote,
  onMoveNote,
  onChangeNoteDuration,
  onToggleTie,
  onToggleSlur,
  onExtendSlur,
  onCompleteSlurPick,
  onCancelSlurPick,
  onDeleteNote,
  onPreviewPitch,
  onSelectSection,
  onAddMeasure,
  onEditTitleClick,
}: GrandStaffCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverTarget, setHoverTarget] = useState<StaffTarget | null>(null);
  const [draggedNote, setDraggedNote] = useState<{
    note: NoteEvent;
    originMeasureIndex: number;
    target: StaffTarget;
  } | null>(null);
  const lastPreviewMidiRef = useRef<number | null>(null);
  const suppressNextClickRef = useRef(false);

  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const keyDef = KEY_SIGNATURES[score.keySignature];
  const systemCount = Math.max(1, Math.ceil(score.measures.length / MEASURES_PER_SYSTEM));
  const totalSvgHeight = systemCount * SYSTEM_HEIGHT + 28;

  const activeNoteSet = useMemo(() => new Set(activeNoteIds), [activeNoteIds]);

  const getSystemLayout = useCallback(
    (systemIndex: number) => {
      const startMeasure = systemIndex * MEASURES_PER_SYSTEM;
      const countInSystem = Math.min(
        MEASURES_PER_SYSTEM,
        score.measures.length - startMeasure
      );
      const braceOffset = 14;
      const clefWidth = 36;
      const keyWidth = keyDef.count > 0 ? keyDef.count * 10 + 8 : 4;
      const timeWidth = systemIndex === 0 ? 28 : 0;
      const headerWidth = braceOffset + clefWidth + keyWidth + timeWidth;
      const measuresAreaWidth = USABLE_WIDTH - headerWidth;
      const measureWidth = measuresAreaWidth / MEASURES_PER_SYSTEM;
      return {
        startMeasure,
        countInSystem,
        headerWidth,
        clefX: PAGE_MARGIN_X + braceOffset + 2,
        keyX: PAGE_MARGIN_X + braceOffset + clefWidth + 2,
        timeX: PAGE_MARGIN_X + braceOffset + clefWidth + keyWidth + 10,
        measuresStartX: PAGE_MARGIN_X + headerWidth,
        measureWidth,
        systemRightX: PAGE_MARGIN_X + headerWidth + measureWidth * countInSystem,
      };
    },
    [keyDef.count, score.measures.length]
  );

  const stepToY = useCallback((systemIndex: number, clef: Clef, step: number) => {
    const baseY =
      systemIndex * SYSTEM_HEIGHT + (clef === 'treble' ? TREBLE_BOTTOM_Y : BASS_BOTTOM_Y);
    return baseY - step * HALF_STEP;
  }, []);

  const beatToX = useCallback(
    (measureIndex: number, beat: number) => {
      const systemIndex = Math.floor(measureIndex / MEASURES_PER_SYSTEM);
      const localIndex = measureIndex % MEASURES_PER_SYSTEM;
      const layout = getSystemLayout(systemIndex);
      const padLeft = 18;
      const padRight = 14;
      const innerWidth = Math.max(40, layout.measureWidth - padLeft - padRight);
      const ratio = Math.max(0, Math.min(0.98, beat / beatsPerMeasure));
      return layout.measuresStartX + localIndex * layout.measureWidth + padLeft + ratio * innerWidth;
    },
    [beatsPerMeasure, getSystemLayout]
  );

  const clientPointToStaffTarget = useCallback(
    (
      clientX: number,
      clientY: number,
      snapStep = 0.5,
      octaveShiftOverride: OctaveShift = 0
    ): StaffTarget | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;

      const svgX = ((clientX - rect.left) / rect.width) * PAGE_WIDTH;
      const svgY = ((clientY - rect.top) / rect.height) * totalSvgHeight;

      const systemIndex = Math.floor(svgY / SYSTEM_HEIGHT);
      if (systemIndex < 0 || systemIndex >= systemCount) return null;

      const layout = getSystemLayout(systemIndex);
      if (svgX < layout.measuresStartX - 6 || svgX > layout.systemRightX + 6) return null;

      const localMeasureFloat = (svgX - layout.measuresStartX) / layout.measureWidth;
      const localMeasureIndex = Math.max(
        0,
        Math.min(layout.countInSystem - 1, Math.floor(localMeasureFloat))
      );
      const measureIndex = layout.startMeasure + localMeasureIndex;
      if (measureIndex < 0 || measureIndex >= score.measures.length) return null;

      const measureLeftX = layout.measuresStartX + localMeasureIndex * layout.measureWidth;
      const padLeft = 18;
      const padRight = 14;
      const innerWidth = Math.max(40, layout.measureWidth - padLeft - padRight);
      const rawBeat = ((svgX - (measureLeftX + padLeft)) / innerWidth) * beatsPerMeasure;
      const beat = snapBeatToGrid(rawBeat, beatsPerMeasure, snapStep);

      const localY = svgY - systemIndex * SYSTEM_HEIGHT;
      const splitY = (TREBLE_BOTTOM_Y + BASS_TOP_Y) / 2;
      const clef: Clef = localY <= splitY ? 'treble' : 'bass';
      const bottomY = clef === 'treble' ? TREBLE_BOTTOM_Y : BASS_BOTTOM_Y;
      const rawStep = Math.round((bottomY - localY) / HALF_STEP);
      const staffStep = Math.max(-4, Math.min(12, rawStep));
      const basePitch = staffStepToPitch(staffStep, clef);
      const soundingPitch = applyOctaveShiftToPitch(basePitch, octaveShiftOverride);
      const display = getDisplayPitchAndOttava(soundingPitch, clef);

      return {
        systemIndex,
        measureIndex,
        clef,
        beat,
        staffStep: display.writtenStep,
        pitch: soundingPitch,
        ottava: display.ottava,
        x: beatToX(measureIndex, beat),
        y: stepToY(systemIndex, clef, display.writtenStep),
      };
    },
    [
      beatsPerMeasure,
      beatToX,
      getSystemLayout,
      score.measures.length,
      stepToY,
      systemCount,
      totalSvgHeight,
    ]
  );

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const snap = activeDuration === 'sixteenth' ? 0.25 : 0.5;
    if (draggedNote) {
      const existingDisplay = getDisplayPitchAndOttava(
        draggedNote.note.pitch,
        draggedNote.note.clef
      );
      const target = clientPointToStaffTarget(
        e.clientX,
        e.clientY,
        0.25,
        existingDisplay.octaveOffset
      );
      if (target) {
        setDraggedNote((prev) => (prev ? { ...prev, target } : null));
        if (!draggedNote.note.isRest) {
          const midi = resolveMidiNote(
            target.pitch,
            draggedNote.note.accidental,
            score.keySignature
          );
          if (midi !== lastPreviewMidiRef.current) {
            lastPreviewMidiRef.current = midi;
            onPreviewPitch(midi);
          }
        }
      }
      return;
    }

    if (activeTool === 'note' || activeTool === 'rest') {
      const shift = activeTool === 'rest' ? 0 : activeOctaveShift;
      const target = clientPointToStaffTarget(e.clientX, e.clientY, snap, shift);
      setHoverTarget(target);
    } else if (hoverTarget) {
      setHoverTarget(null);
    }
  };

  const handleSvgPointerUp = () => {
    if (draggedNote) {
      const { note, originMeasureIndex, target } = draggedNote;
      const didMove =
        target.measureIndex !== originMeasureIndex ||
        target.clef !== note.clef ||
        Math.abs(target.beat - note.beat) > 0.001 ||
        target.pitch.letter !== note.pitch.letter ||
        target.pitch.octave !== note.pitch.octave;
      if (didMove) {
        onMoveNote(note.id, target.measureIndex, target.clef, target.beat, target.pitch);
      }
      onSelectNote(note.id, target.measureIndex);
      setDraggedNote(null);
      lastPreviewMidiRef.current = null;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);
    }
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (draggedNote) return;
    const snap = activeDuration === 'sixteenth' ? 0.25 : 0.5;
    const shift = activeTool === 'note' ? activeOctaveShift : 0;
    const target = clientPointToStaffTarget(e.clientX, e.clientY, snap, shift);
    if (!target) return;

    if (activeTool === 'note' || activeTool === 'rest') {
      const isRest = activeTool === 'rest';
      onPlaceNote(target.measureIndex, {
        clef: target.clef,
        beat: target.beat,
        duration: activeDuration,
        dotted: activeDotted,
        isRest,
        pitch: target.pitch,
        accidental: isRest ? 'none' : activeAccidental,
        articulation: isRest ? 'none' : activeArticulation,
      });
      if (!isRest) {
        const midi = resolveMidiNote(target.pitch, activeAccidental, score.keySignature);
        onPreviewPitch(midi);
      }
    } else if (activeTool === 'select') {
      onSelectMeasure(target.measureIndex);
      onSelectNote(null, target.measureIndex);
    }
  };

  // HTML5 Drag & Drop handlers from Notation Palette
  const handleDragOver = (e: React.DragEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    const snap =
      paletteDragPayload?.duration === 'sixteenth' ? 0.25 : 0.5;
    const shift = paletteDragPayload?.isRest
      ? 0
      : (paletteDragPayload?.octaveShift ?? activeOctaveShift);
    const target = clientPointToStaffTarget(e.clientX, e.clientY, snap, shift);
    setHoverTarget(target);
  };

  const handleDragLeave = () => {
    setHoverTarget(null);
  };

  const handleDrop = (e: React.DragEvent<SVGSVGElement>) => {
    e.preventDefault();
    let payload: PaletteDragPayload | null = paletteDragPayload;
    if (!payload) {
      const raw = e.dataTransfer.getData('application/x-partitura-note');
      if (raw) {
        try {
          payload = JSON.parse(raw) as PaletteDragPayload;
        } catch {
          payload = null;
        }
      }
    }
    const snap = payload?.duration === 'sixteenth' ? 0.25 : 0.5;
    const isRest = payload?.isRest ?? activeTool === 'rest';
    const shift = isRest ? 0 : (payload?.octaveShift ?? activeOctaveShift);
    const target = clientPointToStaffTarget(e.clientX, e.clientY, snap, shift);
    setHoverTarget(null);
    if (!target) return;

    const duration = payload?.duration ?? activeDuration;
    const dotted = payload?.dotted ?? activeDotted;
    const accidental = isRest ? 'none' : (payload?.accidental ?? activeAccidental);
    const articulation = isRest ? 'none' : (payload?.articulation ?? activeArticulation);

    onPlaceNote(target.measureIndex, {
      clef: target.clef,
      beat: target.beat,
      duration,
      dotted,
      isRest,
      pitch: target.pitch,
      accidental,
      articulation,
    });
    if (!isRest) {
      const midi = resolveMidiNote(target.pitch, accidental, score.keySignature);
      onPreviewPitch(midi);
    }
  };

  const handleNotePointerDown = (
    e: React.PointerEvent<SVGGElement>,
    note: NoteEvent,
    measureIndex: number
  ) => {
    e.stopPropagation();
    suppressNextClickRef.current = true;

    // If composer is picking a slur end note, link directly on click
    if (slurPickSourceId && !note.isRest) {
      if (note.id === slurPickSourceId) {
        onCancelSlurPick();
      } else {
        onCompleteSlurPick(note.id);
      }
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);
      return;
    }

    if (activeTool === 'erase') {
      onDeleteNote(note.id);
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);
      return;
    }

    onSelectNote(note.id, measureIndex);
    if (!note.isRest) {
      const midi = resolveMidiNote(note.pitch, note.accidental, score.keySignature);
      onPreviewPitch(midi);
      lastPreviewMidiRef.current = midi;
    }

    const systemIndex = Math.floor(measureIndex / MEASURES_PER_SYSTEM);
    const display = getDisplayPitchAndOttava(note.pitch, note.clef);
    setDraggedNote({
      note,
      originMeasureIndex: measureIndex,
      target: {
        systemIndex,
        measureIndex,
        clef: note.clef,
        beat: note.beat,
        staffStep: display.writtenStep,
        pitch: note.pitch,
        ottava: display.ottava,
        x: beatToX(measureIndex, note.beat),
        y: stepToY(systemIndex, note.clef, display.writtenStep),
      },
    });
  };

  // Compute playhead coordinates
  const playheadCoords = useMemo(() => {
    if (!isPlaying && playheadBeat <= 0.001) return null;
    const mIdx = Math.min(
      score.measures.length - 1,
      Math.max(0, Math.floor(playheadBeat / beatsPerMeasure))
    );
    const beatInM = Math.max(0, playheadBeat - mIdx * beatsPerMeasure);
    const sysIdx = Math.floor(mIdx / MEASURES_PER_SYSTEM);
    return {
      x: beatToX(mIdx, beatInM),
      topY: sysIdx * SYSTEM_HEIGHT + TREBLE_TOP_Y - 18,
      bottomY: sysIdx * SYSTEM_HEIGHT + BASS_BOTTOM_Y + 20,
    };
  }, [beatsPerMeasure, beatToX, isPlaying, playheadBeat, score.measures.length]);

  const totalNotesCount = useMemo(
    () => score.measures.reduce((acc, m) => acc + m.notes.length, 0),
    [score.measures]
  );

  const sectionsByStartMeasure = useMemo(() => {
    const map = new Map<number, ScoreSection>();
    score.sections.forEach((sec) => map.set(sec.startMeasure, sec));
    return map;
  }, [score.sections]);

  const selectedNoteEntry = useMemo(() => {
    if (!selectedNoteId) return null;
    for (let mIdx = 0; mIdx < score.measures.length; mIdx += 1) {
      const found = score.measures[mIdx].notes.find((n) => n.id === selectedNoteId);
      if (found) return { measureIndex: mIdx, note: found };
    }
    return null;
  }, [score.measures, selectedNoteId]);

  const selectedNoteSlur = useMemo(
    () => (selectedNoteId ? findSlurForNote(score, selectedNoteId) : null),
    [score, selectedNoteId]
  );

  return (
    <div className="flex-1 overflow-auto bg-[#EBECEF] px-3 py-4 sm:px-6 sm:py-5">
      {/* Contextual Selected Note Duration, Tie & Slur Bar */}
      {selectedNoteEntry && (
        <div
          className="no-print mx-auto max-w-[920px] mb-2.5 px-3.5 py-2 bg-[#FAFAFA] border border-[#D4D4D8] flex flex-wrap items-center justify-between gap-2 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
          data-testid="selected-note-quickbar"
        >
          <div className="flex items-center gap-2 text-[12px] text-[#18181B] min-w-0">
            <span className="font-semibold whitespace-nowrap">
              {selectedNoteEntry.note.isRest
                ? `${DURATION_LABELS[selectedNoteEntry.note.duration]} Rest`
                : formatPitchLabel(
                    selectedNoteEntry.note.pitch,
                    selectedNoteEntry.note.accidental,
                    score.keySignature
                  )}
            </span>
            <span className="text-[#71717A] font-mono text-[11px] tabular-nums whitespace-nowrap">
              M{selectedNoteEntry.measureIndex + 1} B
              {Number((selectedNoteEntry.note.beat + 1).toFixed(2))}
            </span>
            {slurPickSourceId ? (
              <span className="text-[#18181B] font-medium text-[11.5px]">
                · Click another note in the same hand to complete slur
              </span>
            ) : (
              <span className="hidden xl:inline text-[#71717A] text-[11px]">
                · Auto-shifts following notes
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {slurPickSourceId ? (
              <button
                type="button"
                onClick={onCancelSlurPick}
                className="h-7 px-2.5 rounded border border-[#18181B] bg-[#18181B] text-white text-[11.5px] font-medium hover:bg-[#27272A] transition-colors"
              >
                Cancel Slur Pick
              </button>
            ) : (
              <>
                {(
                  [
                    { id: 'whole', label: 'Whole' },
                    { id: 'half', label: 'Half' },
                    { id: 'quarter', label: 'Quarter' },
                    { id: 'eighth', label: 'Eighth' },
                    { id: 'sixteenth', label: '16th' },
                  ] as Array<{ id: NoteDuration; label: string }>
                ).map((opt) => {
                  const active = selectedNoteEntry.note.duration === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChangeNoteDuration(selectedNoteEntry.note.id, opt.id)
                      }
                      aria-pressed={active}
                      data-testid={`quick-dur-${opt.id}`}
                      className={`h-7 px-2 rounded border text-[11.5px] font-medium transition-colors ${
                        active
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#27272A] border-[#D4D4D8] hover:bg-[#F4F4F5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() =>
                    onChangeNoteDuration(
                      selectedNoteEntry.note.id,
                      selectedNoteEntry.note.duration,
                      !selectedNoteEntry.note.dotted
                    )
                  }
                  aria-pressed={Boolean(selectedNoteEntry.note.dotted)}
                  data-testid="quick-dur-dotted"
                  className={`h-7 px-2 rounded border text-[11.5px] font-medium transition-colors ${
                    selectedNoteEntry.note.dotted
                      ? 'bg-[#18181B] text-white border-[#18181B]'
                      : 'bg-white text-[#27272A] border-[#D4D4D8] hover:bg-[#F4F4F5]'
                  }`}
                >
                  Dot
                </button>

                {!selectedNoteEntry.note.isRest && (
                  <>
                    <button
                      type="button"
                      onClick={() => onToggleTie(selectedNoteEntry.note.id)}
                      aria-pressed={Boolean(selectedNoteEntry.note.tiedToNext)}
                      data-testid="quick-tie-btn"
                      title="Tie to next note of same pitch (T)"
                      className={`h-7 px-2 rounded border text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors ${
                        selectedNoteEntry.note.tiedToNext
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#27272A] border-[#D4D4D8] hover:bg-[#F4F4F5]'
                      }`}
                    >
                      <TieIcon className="w-3.5 h-2.5" />
                      <span>Tie</span>
                    </button>

                    <div className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => onToggleSlur(selectedNoteEntry.note.id)}
                        aria-pressed={Boolean(selectedNoteSlur)}
                        data-testid="quick-slur-btn"
                        title="Add or remove phrase slur (S)"
                        className={`h-7 px-2 border text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors ${
                          selectedNoteSlur
                            ? 'rounded-l bg-[#18181B] text-white border-[#18181B]'
                            : 'rounded bg-white text-[#27272A] border-[#D4D4D8] hover:bg-[#F4F4F5]'
                        }`}
                      >
                        <SlurIcon className="w-3.5 h-2.5" />
                        <span>Slur</span>
                      </button>
                      {selectedNoteSlur && (
                        <button
                          type="button"
                          onClick={() => onExtendSlur(selectedNoteSlur.id, 1)}
                          data-testid="quick-slur-extend"
                          aria-label="Extend slur to next note"
                          title="Extend slur by one note (Shift+S)"
                          className="h-7 px-1.5 rounded-r border-y border-r border-[#18181B] bg-[#27272A] hover:bg-[#3F3F46] text-white text-[12px] font-semibold leading-none transition-colors"
                        >
                          +
                        </button>
                      )}
                    </div>
                  </>
                )}

                <div className="w-px h-4 bg-[#D4D4D8] mx-0.5" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => onDeleteNote(selectedNoteEntry.note.id)}
                  aria-label="Delete selected note"
                  title="Delete note"
                  className="h-7 w-7 rounded border border-[#D4D4D8] bg-white hover:bg-[#18181B] hover:text-white hover:border-[#18181B] text-[#52525B] flex items-center justify-center transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectNote(null)}
                  aria-label="Deselect note"
                  title="Deselect (Esc)"
                  className="h-7 w-7 rounded border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[#52525B] hover:text-[#18181B] flex items-center justify-center transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div
        className={`print-sheet mx-auto max-w-[920px] bg-white border transition-colors shadow-[0_1px_3px_rgba(0,0,0,0.06)] ${
          paletteDragPayload
            ? 'border-[#18181B] ring-1 ring-[#18181B]/20'
            : 'border-[#D4D4D8]'
        }`}
        data-testid="sheet-music-page"
      >
        {/* Engraved Score Title Block */}
        <div className="px-5 sm:px-11 pt-5 sm:pt-6 pb-2.5 border-b border-[#F1F1F3]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 text-center">
              <button
                type="button"
                onClick={onEditTitleClick}
                className="group inline-flex flex-col items-center text-center focus-visible:outline-2"
                title="Edit score title and metadata in Score Setup"
              >
                <h1 className="font-serif text-[26px] sm:text-[30px] leading-tight font-semibold tracking-tight text-[#111214] group-hover:text-[#3F3F46] transition-colors">
                  {score.title}
                </h1>
                {score.subtitle && (
                  <p className="font-serif italic text-[14px] sm:text-[15px] text-[#52525B] mt-0.5">
                    {score.subtitle}
                  </p>
                )}
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-3 text-[13px] text-[#52525B]">
            <div className="font-serif italic font-semibold text-[#18181B] text-[14px] sm:text-[15px] whitespace-nowrap">
              {getTempoMarking(score.tempo)}{' '}
              <span className="not-italic font-mono text-[11.5px] font-normal text-[#52525B] tabular-nums">
                (♩ = {score.tempo})
              </span>
            </div>
            <div className="font-serif text-[14px] sm:text-[15px] text-[#27272A] truncate">
              {score.composer}
            </div>
          </div>
        </div>

        {/* Empty Score Guidance Strip (only when 0 notes exist) */}
        {totalNotesCount === 0 && (
          <div className="no-print mx-5 sm:mx-11 mt-3 px-4 py-2.5 bg-[#F8F8F9] border border-[#E4E4E7] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#52525B]">
            <span>
              Drag any note or rest from the left palette onto the grand staff, or click directly on a line or space to begin composing.
            </span>
            <span className="font-mono text-[11px] text-[#71717A] shrink-0">
              {keyDef.label} · {score.timeSignature.numerator}/{score.timeSignature.denominator}
            </span>
          </div>
        )}

        {/* Interactive SVG Grand Staff */}
        <div className="px-0 py-2 select-none overflow-x-auto">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${PAGE_WIDTH} ${totalSvgHeight}`}
            className={`w-full min-w-[640px] sm:min-w-0 h-auto block ${
              activeTool === 'note' || activeTool === 'rest'
                ? 'cursor-crosshair'
                : activeTool === 'erase'
                  ? 'cursor-not-allowed'
                  : 'cursor-default'
            }`}
            role="application"
            aria-label="Interactive Piano Grand Staff Sheet Music"
            data-testid="grand-staff-svg"
            data-note-count={totalNotesCount}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerLeave={() => {
              setHoverTarget(null);
              if (draggedNote) handleSvgPointerUp();
            }}
            onClick={handleSvgClick}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {/* Render each Grand Staff System */}
            {Array.from({ length: systemCount }).map((_, systemIndex) => {
              const layout = getSystemLayout(systemIndex);
              const yOffset = systemIndex * SYSTEM_HEIGHT;
              const trebleTop = yOffset + TREBLE_TOP_Y;
              const trebleBottom = yOffset + TREBLE_BOTTOM_Y;
              const bassTop = yOffset + BASS_TOP_Y;
              const bassBottom = yOffset + BASS_BOTTOM_Y;
              const leftX = PAGE_MARGIN_X + 14;

              return (
                <g key={`sys-${systemIndex}`}>
                  {/* System measure number */}
                  <text
                    x={leftX - 2}
                    y={trebleTop - 10}
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#71717A"
                    textAnchor="end"
                  >
                    {layout.startMeasure + 1}
                  </text>

                  {/* Curly Grand Staff Brace & Connecting Left Barline */}
                  <GrandStaffBrace x={PAGE_MARGIN_X + 4} topY={trebleTop} bottomY={bassBottom} />
                  <line
                    x1={leftX}
                    y1={trebleTop}
                    x2={leftX}
                    y2={bassBottom}
                    stroke="#18181B"
                    strokeWidth="1.4"
                  />

                  {/* Selected measure subtle wash */}
                  {Array.from({ length: layout.countInSystem }).map((__, localIdx) => {
                    const mIdx = layout.startMeasure + localIdx;
                    const mLeft = layout.measuresStartX + localIdx * layout.measureWidth;
                    const isSelectedM = mIdx === selectedMeasureIndex;
                    return (
                      <g key={`m-bg-${mIdx}`}>
                        {isSelectedM && (
                          <rect
                            x={mLeft}
                            y={trebleTop - 16}
                            width={layout.measureWidth}
                            height={bassBottom - trebleTop + 34}
                            fill="#F4F4F5"
                            opacity={0.78}
                            className="no-print"
                          />
                        )}
                        {/* Subtle beat grid ticks when placing or dragging notes */}
                        {(activeTool === 'note' ||
                          activeTool === 'rest' ||
                          paletteDragPayload !== null ||
                          draggedNote !== null) &&
                          Array.from({ length: Math.floor(beatsPerMeasure) }).map(
                            (___, beatTick) => {
                              const bx = beatToX(mIdx, beatTick);
                              return (
                                <line
                                  key={`grid-${mIdx}-${beatTick}`}
                                  x1={bx}
                                  y1={trebleTop}
                                  x2={bx}
                                  y2={bassBottom}
                                  stroke="#E4E4E7"
                                  strokeWidth="0.75"
                                  strokeDasharray="2 3"
                                  className="no-print"
                                />
                              );
                            }
                          )}
                      </g>
                    );
                  })}

                  {/* Five Treble Staff Lines */}
                  {[0, 1, 2, 3, 4].map((lineIdx) => (
                    <line
                      key={`tline-${lineIdx}`}
                      x1={leftX}
                      y1={trebleTop + lineIdx * LINE_SPACING}
                      x2={layout.systemRightX}
                      y2={trebleTop + lineIdx * LINE_SPACING}
                      stroke="#27272A"
                      strokeWidth="0.85"
                    />
                  ))}

                  {/* Five Bass Staff Lines */}
                  {[0, 1, 2, 3, 4].map((lineIdx) => (
                    <line
                      key={`bline-${lineIdx}`}
                      x1={leftX}
                      y1={bassTop + lineIdx * LINE_SPACING}
                      x2={layout.systemRightX}
                      y2={bassTop + lineIdx * LINE_SPACING}
                      stroke="#27272A"
                      strokeWidth="0.85"
                    />
                  ))}

                  {/* Clefs + Left-side Octave Register Cue when shifted */}
                  <TrebleClefGlyph x={layout.clefX} topY={trebleTop} />
                  <BassClefGlyph x={layout.clefX} topY={bassTop} />
                  {activeOctaveShift > 0 && (
                    <text
                      x={layout.clefX + 13}
                      y={trebleTop - 13}
                      fontSize="10.5"
                      fontFamily="Cormorant Garamond, Georgia, serif"
                      fontStyle="italic"
                      fontWeight="700"
                      fill="#18181B"
                      textAnchor="middle"
                      className="no-print"
                    >
                      {octaveShiftToOttava(activeOctaveShift)}
                    </text>
                  )}
                  {activeOctaveShift < 0 && (
                    <text
                      x={layout.clefX + 13}
                      y={bassBottom + 15}
                      fontSize="10.5"
                      fontFamily="Cormorant Garamond, Georgia, serif"
                      fontStyle="italic"
                      fontWeight="700"
                      fill="#18181B"
                      textAnchor="middle"
                      className="no-print"
                    >
                      {octaveShiftToOttava(activeOctaveShift)}
                    </text>
                  )}

                  {/* Key Signature Accidentals */}
                  {keyDef.type !== 'none' && (
                    <g>
                      {keyDef.trebleSteps.map((step, i) => (
                        <AccidentalGlyph
                          key={`ks-t-${i}`}
                          accidental={keyDef.type === 'sharp' ? 'sharp' : 'flat'}
                          x={layout.keyX + i * 10}
                          y={stepToY(systemIndex, 'treble', step)}
                          scale={0.95}
                        />
                      ))}
                      {keyDef.bassSteps.map((step, i) => (
                        <AccidentalGlyph
                          key={`ks-b-${i}`}
                          accidental={keyDef.type === 'sharp' ? 'sharp' : 'flat'}
                          x={layout.keyX + i * 10}
                          y={stepToY(systemIndex, 'bass', step)}
                          scale={0.95}
                        />
                      ))}
                    </g>
                  )}

                  {/* Time Signature (first system only) */}
                  {systemIndex === 0 && (
                    <g fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fill="#18181B">
                      <text x={layout.timeX} y={trebleTop + 16} fontSize="22" textAnchor="middle">
                        {score.timeSignature.numerator}
                      </text>
                      <text x={layout.timeX} y={trebleTop + 34} fontSize="22" textAnchor="middle">
                        {score.timeSignature.denominator}
                      </text>
                      <text x={layout.timeX} y={bassTop + 16} fontSize="22" textAnchor="middle">
                        {score.timeSignature.numerator}
                      </text>
                      <text x={layout.timeX} y={bassTop + 34} fontSize="22" textAnchor="middle">
                        {score.timeSignature.denominator}
                      </text>
                    </g>
                  )}

                  {/* Measure Barlines, Section Rehearsal Marks, Dynamics, Pedal, and Notes */}
                  {Array.from({ length: layout.countInSystem }).map((__, localIdx) => {
                    const measureIndex = layout.startMeasure + localIdx;
                    const measure = score.measures[measureIndex];
                    const measureLeftX = layout.measuresStartX + localIdx * layout.measureWidth;
                    const measureRightX = measureLeftX + layout.measureWidth;
                    const isFinalMeasure = measureIndex === score.measures.length - 1;
                    const sectionStartingHere = sectionsByStartMeasure.get(measureIndex + 1);

                    return (
                      <g key={measure.id}>
                        {/* Section Rehearsal Box + Title */}
                        {sectionStartingHere && (
                          <g
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectSection(sectionStartingHere);
                            }}
                          >
                            <rect
                              x={measureLeftX + 2}
                              y={yOffset + 12}
                              width={19}
                              height={19}
                              fill="#FFFFFF"
                              stroke="#18181B"
                              strokeWidth="1.2"
                            />
                            <text
                              x={measureLeftX + 11.5}
                              y={yOffset + 25.5}
                              fontSize="12"
                              fontFamily="Plus Jakarta Sans, sans-serif"
                              fontWeight="700"
                              fill="#18181B"
                              textAnchor="middle"
                            >
                              {sectionStartingHere.rehearsalMark}
                            </text>
                            <text
                              x={measureLeftX + 27}
                              y={yOffset + 25}
                              fontSize="12.5"
                              fontFamily="Cormorant Garamond, Georgia, serif"
                              fontStyle="italic"
                              fontWeight="600"
                              fill="#3F3F46"
                            >
                              {sectionStartingHere.name}
                            </text>
                          </g>
                        )}

                        {/* Measure Barline (Double final barline on last measure) */}
                        {isFinalMeasure ? (
                          <g>
                            <line
                              x1={measureRightX - 5}
                              y1={trebleTop}
                              x2={measureRightX - 5}
                              y2={bassBottom}
                              stroke="#18181B"
                              strokeWidth="1"
                            />
                            <line
                              x1={measureRightX - 1.2}
                              y1={trebleTop}
                              x2={measureRightX - 1.2}
                              y2={bassBottom}
                              stroke="#18181B"
                              strokeWidth="3.2"
                            />
                          </g>
                        ) : (
                          <line
                            x1={measureRightX}
                            y1={trebleTop}
                            x2={measureRightX}
                            y2={bassBottom}
                            stroke="#27272A"
                            strokeWidth="1"
                          />
                        )}

                        {/* Measure Dynamic Marking between Treble and Bass */}
                        {measure.dynamic && (
                          <text
                            x={measureLeftX + 18}
                            y={(trebleBottom + bassTop) / 2 + 4}
                            fontSize="14.5"
                            fontFamily="Cormorant Garamond, Georgia, serif"
                            fontStyle="italic"
                            fontWeight="700"
                            fill="#18181B"
                            textAnchor="middle"
                          >
                            {measure.dynamic}
                          </text>
                        )}

                        {/* Sustain Pedal Marking below Bass Staff */}
                        {measure.pedal && (
                          <g fill="#52525B">
                            <text
                              x={measureLeftX + 14}
                              y={bassBottom + 28}
                              fontSize="12"
                              fontFamily="Cormorant Garamond, Georgia, serif"
                              fontStyle="italic"
                              fontWeight="600"
                            >
                              Ped.
                            </text>
                            <line
                              x1={measureLeftX + 36}
                              y1={bassBottom + 25}
                              x2={measureRightX - 16}
                              y2={bassBottom + 25}
                              stroke="#A1A1AA"
                              strokeWidth="0.9"
                              strokeDasharray="3 3"
                            />
                            <text
                              x={measureRightX - 10}
                              y={bassBottom + 29}
                              fontSize="12"
                              fontFamily="Georgia, serif"
                              textAnchor="middle"
                            >
                              *
                            </text>
                          </g>
                        )}

                        {/* Automatic Ottava Brackets (8va / 15ma above Treble, 8vb / 15mb below Bass) */}
                        {(() => {
                          const spans: Array<{
                            key: string;
                            clef: Clef;
                            mark: OttavaMark;
                            minX: number;
                            maxX: number;
                          }> = [];

                          (['treble', 'bass'] as Clef[]).forEach((clef) => {
                            const byMark = new Map<OttavaMark, number[]>();
                            measure.notes.forEach((n) => {
                              if (n.isRest || n.clef !== clef) return;
                              const { ottava } = getDisplayPitchAndOttava(n.pitch, n.clef);
                              if (ottava === 'loco') return;
                              const list = byMark.get(ottava) ?? [];
                              list.push(beatToX(measureIndex, n.beat));
                              byMark.set(ottava, list);
                            });
                            byMark.forEach((xs, mark) => {
                              spans.push({
                                key: `${measure.id}-${clef}-${mark}`,
                                clef,
                                mark,
                                minX: Math.min(...xs),
                                maxX: Math.max(...xs),
                              });
                            });
                          });

                          return spans.map((sp) => {
                            const isHigh = sp.mark === '8va' || sp.mark === '15ma';
                            const bracketY =
                              sp.clef === 'treble'
                                ? trebleTop - (sp.mark === '15ma' ? 28 : 20)
                                : bassBottom + (sp.mark === '15mb' ? 19 : 14);
                            const startX = sp.minX - 6;
                            const endX = Math.max(sp.maxX + 12, startX + 34);
                            return (
                              <g
                                key={sp.key}
                                data-testid={`ottava-${sp.mark}`}
                                aria-label={`Octave notation ${sp.mark}`}
                              >
                                <text
                                  x={startX}
                                  y={bracketY + (isHigh ? 2 : 4)}
                                  fontSize="11"
                                  fontFamily="Cormorant Garamond, Georgia, serif"
                                  fontStyle="italic"
                                  fontWeight="700"
                                  fill="#18181B"
                                >
                                  {sp.mark}
                                </text>
                                <line
                                  x1={startX + (sp.mark.length > 3 ? 24 : 18)}
                                  y1={bracketY}
                                  x2={endX}
                                  y2={bracketY}
                                  stroke="#52525B"
                                  strokeWidth="0.9"
                                  strokeDasharray="2.5 2.5"
                                />
                                <line
                                  x1={endX}
                                  y1={bracketY}
                                  x2={endX}
                                  y2={isHigh ? bracketY + 4.5 : bracketY - 4.5}
                                  stroke="#52525B"
                                  strokeWidth="0.9"
                                />
                              </g>
                            );
                          });
                        })()}

                        {/* Notes & Rests inside this Measure */}
                        {measure.notes.map((note) => {
                          const isBeingDragged = draggedNote?.note.id === note.id;
                          const isSelected = selectedNoteId === note.id;
                          const isSounding = activeNoteSet.has(note.id);
                          const nx = beatToX(measureIndex, note.beat);
                          const color = isSounding
                            ? '#111214'
                            : isSelected
                              ? '#18181B'
                              : '#1C1D20';

                          if (note.isRest) {
                            const midY =
                              yOffset +
                              (note.clef === 'treble'
                                ? TREBLE_TOP_Y + LINE_SPACING * 2
                                : BASS_TOP_Y + LINE_SPACING * 2);
                            return (
                              <g
                                key={note.id}
                                opacity={isBeingDragged ? 0.25 : 1}
                                className="cursor-pointer"
                                data-testid={`note-${note.id}`}
                                data-duration={note.duration}
                                data-dotted={note.dotted ? 'true' : 'false'}
                                data-measure={measureIndex}
                                data-beat={note.beat}
                                onClick={(e) => e.stopPropagation()}
                                onPointerDown={(e) =>
                                  handleNotePointerDown(e, note, measureIndex)
                                }
                              >
                                {isSelected && (
                                  <rect
                                    x={nx - 11}
                                    y={midY - 16}
                                    width={22}
                                    height={32}
                                    rx={3}
                                    fill="#E4E4E7"
                                    stroke="#3F3F46"
                                    strokeWidth="1"
                                  />
                                )}
                                <RestGlyph
                                  duration={note.duration}
                                  x={nx}
                                  midY={midY}
                                  color={color}
                                />
                                {note.dotted && (
                                  <circle cx={nx + 9} cy={midY - 2} r={1.8} fill={color} />
                                )}
                              </g>
                            );
                          }

                          const display = getDisplayPitchAndOttava(note.pitch, note.clef);
                          const step = display.writtenStep;
                          const ny = stepToY(systemIndex, note.clef, step);
                          const ledgerSteps = getLedgerLineSteps(step);
                          const stemUp = shouldStemPointUp(note);
                          const hollow =
                            note.duration === 'whole' || note.duration === 'half';
                          const hasStem = note.duration !== 'whole';
                          const stemX = stemUp ? nx + 5.1 : nx - 5.1;
                          const stemEndY = stemUp ? ny - 30 : ny + 30;

                          return (
                            <g
                              key={note.id}
                              opacity={isBeingDragged ? 0.22 : 1}
                              className="cursor-grab active:cursor-grabbing"
                              data-testid={`note-${note.id}`}
                              data-duration={note.duration}
                              data-dotted={note.dotted ? 'true' : 'false'}
                              data-tied={note.tiedToNext ? 'true' : 'false'}
                              data-measure={measureIndex}
                              data-beat={note.beat}
                              onClick={(e) => e.stopPropagation()}
                              onPointerDown={(e) =>
                                handleNotePointerDown(e, note, measureIndex)
                              }
                            >
                              {/* Invisible generous hit area for easy dragging */}
                              <circle cx={nx} cy={ny} r={11} fill="transparent" />

                              {/* Selection or Active Playback Highlight Ring */}
                              {(isSelected || isSounding) && (
                                <circle
                                  cx={nx}
                                  cy={ny}
                                  r={isSounding ? 10 : 9.5}
                                  fill={isSounding ? '#18181B' : '#E4E4E7'}
                                  fillOpacity={isSounding ? 0.14 : 0.9}
                                  stroke="#18181B"
                                  strokeWidth={isSounding ? 1.5 : 1.1}
                                  strokeDasharray={isSelected && !isSounding ? '2 2' : undefined}
                                />
                              )}

                              {/* Ledger Lines */}
                              {ledgerSteps.map((lStep) => {
                                const ly = stepToY(systemIndex, note.clef, lStep);
                                return (
                                  <line
                                    key={`led-${note.id}-${lStep}`}
                                    x1={nx - 9.5}
                                    y1={ly}
                                    x2={nx + 9.5}
                                    y2={ly}
                                    stroke="#27272A"
                                    strokeWidth="0.95"
                                  />
                                );
                              })}

                              {/* Accidental */}
                              {note.accidental !== 'none' && (
                                <AccidentalGlyph
                                  accidental={note.accidental}
                                  x={nx - 12.5}
                                  y={ny}
                                  color={color}
                                />
                              )}

                              {/* Engraved Notehead */}
                              <ellipse
                                cx={nx}
                                cy={ny}
                                rx={5.4}
                                ry={3.8}
                                transform={`rotate(-18 ${nx} ${ny})`}
                                fill={hollow ? '#FFFFFF' : color}
                                stroke={color}
                                strokeWidth={hollow ? 1.7 : 0.8}
                              />

                              {/* Augmentation Dot */}
                              {note.dotted && (
                                <circle
                                  cx={nx + 9.5}
                                  cy={step % 2 === 0 ? ny - 3 : ny}
                                  r={1.8}
                                  fill={color}
                                />
                              )}

                              {/* Stem */}
                              {hasStem && (
                                <line
                                  x1={stemX}
                                  y1={stemUp ? ny - 1 : ny + 1}
                                  x2={stemX}
                                  y2={stemEndY}
                                  stroke={color}
                                  strokeWidth="1.25"
                                />
                              )}

                              {/* Flags for Eighth and Sixteenth Notes */}
                              {(note.duration === 'eighth' ||
                                note.duration === 'sixteenth') && (
                                <g
                                  fill="none"
                                  stroke={color}
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                >
                                  <path
                                    d={
                                      stemUp
                                        ? `M ${stemX} ${stemEndY} C ${stemX + 6.5} ${stemEndY + 3.5}, ${stemX + 7.5} ${stemEndY + 10}, ${stemX + 3.5} ${stemEndY + 14.5}`
                                        : `M ${stemX} ${stemEndY} C ${stemX + 6.5} ${stemEndY - 3.5}, ${stemX + 7.5} ${stemEndY - 10}, ${stemX + 3.5} ${stemEndY - 14.5}`
                                    }
                                  />
                                  {note.duration === 'sixteenth' && (
                                    <path
                                      d={
                                        stemUp
                                          ? `M ${stemX} ${stemEndY + 5.5} C ${stemX + 6.5} ${stemEndY + 9}, ${stemX + 7.5} ${stemEndY + 15.5}, ${stemX + 3.5} ${stemEndY + 20}`
                                          : `M ${stemX} ${stemEndY - 5.5} C ${stemX + 6.5} ${stemEndY - 9}, ${stemX + 7.5} ${stemEndY - 15.5}, ${stemX + 3.5} ${stemEndY - 20}`
                                      }
                                    />
                                  )}
                                </g>
                              )}

                              {/* Articulation */}
                              <ArticulationGlyph
                                articulation={note.articulation}
                                x={nx}
                                y={ny}
                                stemUp={stemUp}
                                color={color}
                              />
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Engraved Musical Ties (same-measure, cross-barline, and split across system breaks) */}
            <g className="pointer-events-none" aria-label="Musical ties">
              {score.measures.flatMap((measure, mIdx) =>
                measure.notes
                  .filter((n) => !n.isRest && n.tiedToNext)
                  .map((note) => {
                    const sys1 = Math.floor(mIdx / MEASURES_PER_SYSTEM);
                    const disp1 = getDisplayPitchAndOttava(note.pitch, note.clef);
                    const x1 = beatToX(mIdx, note.beat);
                    const y1 = stepToY(sys1, note.clef, disp1.writtenStep);
                    const stemUp = shouldStemPointUp(note);
                    // Standard music engraving: ties curve opposite the stem (below when stem up, above when stem down)
                    const curveDown = stemUp;
                    const yOff = curveDown ? 5.2 : -5.2;
                    const isSelectedTie = selectedNoteId === note.id;
                    const tieColor = isSelectedTie ? '#111214' : '#18181B';

                    const partner = findTiedPartnerNote(score, note.id);
                    if (!partner) {
                      // Open / laissez vibrer tie stub if continuation was deleted or moved away
                      const dOpen = buildTieArcPath(
                        x1 + 5.5,
                        y1 + yOff,
                        x1 + 26,
                        y1 + yOff,
                        curveDown
                      );
                      return (
                        <g key={`tie-${note.id}`} data-testid={`tie-arc-${note.id}`}>
                          <path d={dOpen} fill={tieColor} opacity={0.75} />
                        </g>
                      );
                    }

                    const sys2 = Math.floor(partner.measureIndex / MEASURES_PER_SYSTEM);
                    const disp2 = getDisplayPitchAndOttava(
                      partner.note.pitch,
                      partner.note.clef
                    );
                    const x2 = beatToX(partner.measureIndex, partner.note.beat);
                    const y2 = stepToY(sys2, partner.note.clef, disp2.writtenStep);

                    if (sys1 === sys2) {
                      const startX = x1 + (note.dotted ? 11.5 : 5.6);
                      const endX = x2 - (partner.note.accidental !== 'none' ? 14.5 : 5.6);
                      const d = buildTieArcPath(
                        startX,
                        y1 + yOff,
                        Math.max(startX + 12, endX),
                        y2 + yOff,
                        curveDown
                      );
                      return (
                        <g key={`tie-${note.id}`} data-testid={`tie-arc-${note.id}`}>
                          <path d={d} fill={tieColor} />
                        </g>
                      );
                    }

                    // Cross-system tie: outgoing arc to right barline + incoming arc on next system
                    const layout1 = getSystemLayout(sys1);
                    const layout2 = getSystemLayout(sys2);
                    const outStartX = x1 + (note.dotted ? 11.5 : 5.6);
                    const outEndX = Math.max(outStartX + 16, layout1.systemRightX - 2);
                    const inEndX = x2 - (partner.note.accidental !== 'none' ? 14.5 : 5.6);
                    const inStartX = Math.min(inEndX - 16, layout2.measuresStartX - 6);

                    return (
                      <g
                        key={`tie-${note.id}`}
                        data-testid={`tie-arc-${note.id}`}
                        data-cross-system="true"
                      >
                        <path
                          d={buildTieArcPath(
                            outStartX,
                            y1 + yOff,
                            outEndX,
                            y1 + yOff,
                            curveDown
                          )}
                          fill={tieColor}
                        />
                        <path
                          d={buildTieArcPath(
                            inStartX,
                            y2 + yOff,
                            inEndX,
                            y2 + yOff,
                            curveDown
                          )}
                          fill={tieColor}
                        />
                      </g>
                    );
                  })
              )}
            </g>

            {/* Engraved Phrase Slurs (sweeping legato arcs across multi-note phrases & system breaks) */}
            <g className="pointer-events-none" aria-label="Phrase slurs">
              {(score.slurs ?? []).map((slur) => {
                const span = getSlurSpanNotes(score, slur);
                if (!span || span.length < 2) return null;

                const first = span[0];
                const last = span[span.length - 1];

                // Determine musical curve side: explicit override or standard stem-aware engraving
                const allStemsUp = span.every((item) => shouldStemPointUp(item.note));
                const curveAbove =
                  slur.placement === 'above'
                    ? true
                    : slur.placement === 'below'
                      ? false
                      : !allStemsUp;

                const isHighlighted = selectedNoteSlur?.id === slur.id;
                const slurColor = isHighlighted ? '#111214' : '#18181B';

                const anchorYFor = (
                  sysIdx: number,
                  note: NoteEvent
                ): number => {
                  const disp = getDisplayPitchAndOttava(note.pitch, note.clef);
                  const ny = stepToY(sysIdx, note.clef, disp.writtenStep);
                  const stemUp = shouldStemPointUp(note);
                  const hasStem = note.duration !== 'whole';
                  if (curveAbove) {
                    return hasStem && stemUp ? ny - 33 : ny - 10.5;
                  }
                  return hasStem && !stemUp ? ny + 33 : ny + 10.5;
                };

                const sysStart = Math.floor(first.measureIndex / MEASURES_PER_SYSTEM);
                const sysEnd = Math.floor(last.measureIndex / MEASURES_PER_SYSTEM);

                if (sysStart === sysEnd) {
                  const x1 = beatToX(first.measureIndex, first.note.beat) + 1;
                  const y1 = anchorYFor(sysStart, first.note);
                  const x2 = beatToX(last.measureIndex, last.note.beat) - 1;
                  const y2 = anchorYFor(sysStart, last.note);

                  let apexY: number | undefined;
                  if (span.length > 2) {
                    const innerYs = span
                      .slice(1, -1)
                      .map((item) => anchorYFor(sysStart, item.note));
                    apexY = curveAbove ? Math.min(...innerYs) : Math.max(...innerYs);
                  }

                  const d = buildSlurArcPath(x1, y1, Math.max(x1 + 16, x2), y2, curveAbove, apexY);
                  return (
                    <g
                      key={slur.id}
                      data-testid={`slur-arc-${slur.id}`}
                      data-start-note={slur.startNoteId}
                      data-end-note={slur.endNoteId}
                      data-span-count={span.length}
                      data-placement={curveAbove ? 'above' : 'below'}
                    >
                      <path d={d} fill={slurColor} />
                    </g>
                  );
                }

                // Multi-system phrase slur: split gracefully at system boundaries
                const segments: React.ReactNode[] = [];
                for (let sIdx = sysStart; sIdx <= sysEnd; sIdx += 1) {
                  const layout = getSystemLayout(sIdx);
                  const inSys = span.filter(
                    (item) => Math.floor(item.measureIndex / MEASURES_PER_SYSTEM) === sIdx
                  );
                  const ys = inSys.map((item) => anchorYFor(sIdx, item.note));
                  const fallbackY = anchorYFor(sIdx, sIdx === sysStart ? first.note : last.note);
                  const segApex =
                    ys.length > 0
                      ? curveAbove
                        ? Math.min(...ys)
                        : Math.max(...ys)
                      : fallbackY;

                  if (sIdx === sysStart) {
                    const x1 = beatToX(first.measureIndex, first.note.beat) + 1;
                    const y1 = anchorYFor(sIdx, first.note);
                    const x2 = Math.max(x1 + 18, layout.systemRightX - 2);
                    const y2 = ys.length > 1 ? ys[ys.length - 1] : y1;
                    segments.push(
                      <path
                        key={`${slur.id}-s-${sIdx}`}
                        d={buildSlurArcPath(x1, y1, x2, y2, curveAbove, segApex)}
                        fill={slurColor}
                      />
                    );
                  } else if (sIdx === sysEnd) {
                    const x2 = beatToX(last.measureIndex, last.note.beat) - 1;
                    const y2 = anchorYFor(sIdx, last.note);
                    const x1 = Math.min(x2 - 18, layout.measuresStartX - 6);
                    const y1 = ys.length > 1 ? ys[0] : y2;
                    segments.push(
                      <path
                        key={`${slur.id}-s-${sIdx}`}
                        d={buildSlurArcPath(x1, y1, x2, y2, curveAbove, segApex)}
                        fill={slurColor}
                      />
                    );
                  } else {
                    const x1 = layout.measuresStartX - 6;
                    const x2 = layout.systemRightX - 2;
                    segments.push(
                      <path
                        key={`${slur.id}-s-${sIdx}`}
                        d={buildSlurArcPath(x1, segApex, x2, segApex, curveAbove, segApex)}
                        fill={slurColor}
                      />
                    );
                  }
                }

                return (
                  <g
                    key={slur.id}
                    data-testid={`slur-arc-${slur.id}`}
                    data-start-note={slur.startNoteId}
                    data-end-note={slur.endNoteId}
                    data-span-count={span.length}
                    data-placement={curveAbove ? 'above' : 'below'}
                    data-cross-system="true"
                  >
                    {segments}
                  </g>
                );
              })}
            </g>

            {/* Ghost Preview while Hovering, Dragging from Palette, or Drag-Moving an Existing Note */}
            {(() => {
              const ghost = draggedNote?.target ?? hoverTarget;
              if (!ghost) return null;
              const isRestPreview = draggedNote
                ? Boolean(draggedNote.note.isRest)
                : paletteDragPayload
                  ? paletteDragPayload.isRest
                  : activeTool === 'rest';
              const dur = draggedNote
                ? draggedNote.note.duration
                : paletteDragPayload
                  ? paletteDragPayload.duration
                  : activeDuration;
              const acc = draggedNote
                ? draggedNote.note.accidental
                : paletteDragPayload
                  ? paletteDragPayload.accidental
                  : activeAccidental;
              const ledgerSteps = isRestPreview ? [] : getLedgerLineSteps(ghost.staffStep);
              const ottavaTag =
                !isRestPreview && ghost.ottava !== 'loco' ? ` ${ghost.ottava}` : '';
              const label = isRestPreview
                ? `Rest · M${ghost.measureIndex + 1} B${ghost.beat + 1}`
                : `${formatPitchLabel(ghost.pitch, acc, score.keySignature)}${ottavaTag} · M${ghost.measureIndex + 1} B${ghost.beat + 1}`;
              const badgeWidth = Math.max(76, label.length * 6.2 + 12);

              return (
                <g style={{ pointerEvents: 'none' }} className="no-print">
                  {ledgerSteps.map((lStep) => (
                    <line
                      key={`ghost-led-${lStep}`}
                      x1={ghost.x - 10}
                      y1={stepToY(ghost.systemIndex, ghost.clef, lStep)}
                      x2={ghost.x + 10}
                      y2={stepToY(ghost.systemIndex, ghost.clef, lStep)}
                      stroke="#52525B"
                      strokeWidth="1"
                    />
                  ))}
                  {isRestPreview ? (
                    <RestGlyph
                      duration={dur}
                      x={ghost.x}
                      midY={
                        ghost.systemIndex * SYSTEM_HEIGHT +
                        (ghost.clef === 'treble'
                          ? TREBLE_TOP_Y + LINE_SPACING * 2
                          : BASS_TOP_Y + LINE_SPACING * 2)
                      }
                      color="#52525B"
                    />
                  ) : (
                    <>
                      <ellipse
                        cx={ghost.x}
                        cy={ghost.y}
                        rx={5.6}
                        ry={4}
                        transform={`rotate(-18 ${ghost.x} ${ghost.y})`}
                        fill={dur === 'whole' || dur === 'half' ? '#FFFFFF' : '#27272A'}
                        fillOpacity={0.6}
                        stroke="#18181B"
                        strokeWidth="1.5"
                      />
                      {dur !== 'whole' && (
                        <line
                          x1={ghost.staffStep < 4 ? ghost.x + 5.2 : ghost.x - 5.2}
                          y1={ghost.y}
                          x2={ghost.staffStep < 4 ? ghost.x + 5.2 : ghost.x - 5.2}
                          y2={ghost.staffStep < 4 ? ghost.y - 28 : ghost.y + 28}
                          stroke="#27272A"
                          strokeOpacity={0.6}
                          strokeWidth="1.2"
                        />
                      )}
                    </>
                  )}
                  {/* Crisp monochrome pitch, ottava & beat callout */}
                  <rect
                    x={ghost.x - badgeWidth / 2}
                    y={ghost.y - 32}
                    width={badgeWidth}
                    height={18}
                    rx={3}
                    fill="#18181B"
                  />
                  <text
                    x={ghost.x}
                    y={ghost.y - 20}
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#FFFFFF"
                    textAnchor="middle"
                  >
                    {label}
                  </text>
                </g>
              );
            })()}

            {/* Live Playback Needle */}
            {playheadCoords && (
              <g style={{ pointerEvents: 'none' }} className="no-print" data-testid="playhead">
                <line
                  x1={playheadCoords.x}
                  y1={playheadCoords.topY}
                  x2={playheadCoords.x}
                  y2={playheadCoords.bottomY}
                  stroke="#18181B"
                  strokeWidth="1.75"
                />
                <polygon
                  points={`${playheadCoords.x - 4.5},${playheadCoords.topY - 5} ${playheadCoords.x + 4.5},${playheadCoords.topY - 5} ${playheadCoords.x},${playheadCoords.topY + 1}`}
                  fill="#18181B"
                />
              </g>
            )}
          </svg>
        </div>

        {/* Clean Engraved Page Footer with Add Measure action */}
        <div className="no-print px-5 sm:px-11 py-3 border-t border-[#F1F1F3] flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#71717A]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="whitespace-nowrap">{score.measures.length} Measures</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{keyDef.label}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums whitespace-nowrap">
              {score.timeSignature.numerator}/{score.timeSignature.denominator}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{totalNotesCount} Symbols</span>
          </div>
          <button
            type="button"
            onClick={onAddMeasure}
            className="px-3 py-1.5 text-[12px] font-medium text-[#27272A] bg-[#F4F4F5] hover:bg-[#E4E4E7] border border-[#D4D4D8] rounded transition-colors whitespace-nowrap shrink-0"
          >
            + Add Measure
          </button>
        </div>
      </div>
    </div>
  );
}
