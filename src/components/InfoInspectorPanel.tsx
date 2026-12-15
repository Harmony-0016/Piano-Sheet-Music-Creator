import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Layers,
  Play,
  Plus,
  Settings2,
  SlidersHorizontal,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  DURATION_LABELS,
  DYNAMIC_DESCRIPTIONS,
  formatPitchLabel,
  getDiatonicChordsForKey,
  getDisplayPitchAndOttava,
  getTempoMarking,
  KEY_SIGNATURES,
  TIME_SIGNATURES,
} from '../music/theory';
import {
  findSlurForNote,
  findTiedPartnerNote,
  getSlurSpanNotes,
} from '../music/scoreOperations';
import { SCORE_TEMPLATES } from '../music/templates';
import { SlurIcon, TieIcon } from './NotationGlyphs';
import type {
  Accidental,
  Articulation,
  DynamicLevel,
  GuideTopicId,
  InfoTabId,
  KeySignatureId,
  NoteDuration,
  NoteEvent,
  ScoreDocument,
  ScoreSection,
  SlurPlacement,
  TimeSignature,
} from '../music/types';

interface InfoInspectorPanelProps {
  score: ScoreDocument;
  activeTab: InfoTabId;
  activeGuideTopic: GuideTopicId;
  selectedNote: { measureIndex: number; note: NoteEvent } | null;
  selectedMeasureIndex: number;
  selectedSectionId: string | null;
  slurPickActive: boolean;
  onChangeTab: (tab: InfoTabId) => void;
  onChangeGuideTopic: (topic: GuideTopicId) => void;
  onUpdateNote: (noteId: string, patch: Partial<Omit<NoteEvent, 'id'>>) => void;
  onChangeNoteDuration: (
    noteId: string,
    duration: NoteDuration,
    dotted?: boolean
  ) => void;
  onToggleTie: (noteId: string) => void;
  onToggleSlur: (noteId: string) => void;
  onExtendSlur: (slurId: string, delta: number) => void;
  onSetSlurPlacement: (slurId: string, placement: SlurPlacement) => void;
  onRemoveSlur: (slurId: string) => void;
  onStartSlurPick: (noteId: string) => void;
  onCancelSlurPick: () => void;
  onTransposeNote: (noteId: string, delta: number) => void;
  onDeleteNote: (noteId: string) => void;
  onUpdateMeasure: (
    measureIndex: number,
    patch: { dynamic?: DynamicLevel; pedal?: boolean }
  ) => void;
  onClearMeasure: (measureIndex: number) => void;
  onRemoveMeasure: (measureIndex: number) => void;
  onAddMeasureAfter: (measureIndex: number) => void;
  onAddSection: (section: Omit<ScoreSection, 'id'>) => void;
  onUpdateSection: (sectionId: string, patch: Partial<Omit<ScoreSection, 'id'>>) => void;
  onRemoveSection: (sectionId: string) => void;
  onPlaySection: (section: ScoreSection) => void;
  onSelectSectionId: (sectionId: string | null) => void;
  onUpdateScoreMeta: (
    patch: Partial<
      Pick<
        ScoreDocument,
        'title' | 'subtitle' | 'composer' | 'tempo' | 'keySignature' | 'timeSignature'
      >
    >
  ) => void;
  onLoadTemplate: (templateId: string) => void;
  onAuditionChord: (midiNotes: number[]) => void;
}

const TABS: Array<{ id: InfoTabId; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'properties', label: 'Inspector', Icon: SlidersHorizontal },
  { id: 'sections', label: 'Sections', Icon: Layers },
  { id: 'guide', label: 'Guide', Icon: BookOpen },
  { id: 'score', label: 'Score', Icon: Settings2 },
];

const GUIDE_TOPICS: Array<{ id: GuideTopicId; label: string }> = [
  { id: 'staff', label: 'Staff' },
  { id: 'rhythm', label: 'Rhythm' },
  { id: 'harmony', label: 'Harmony' },
  { id: 'expression', label: 'Dynamics' },
];

export function InfoInspectorPanel({
  score,
  activeTab,
  activeGuideTopic,
  selectedNote,
  selectedMeasureIndex,
  selectedSectionId,
  slurPickActive,
  onChangeTab,
  onChangeGuideTopic,
  onUpdateNote,
  onChangeNoteDuration,
  onToggleTie,
  onToggleSlur,
  onExtendSlur,
  onSetSlurPlacement,
  onRemoveSlur,
  onStartSlurPick,
  onCancelSlurPick,
  onTransposeNote,
  onDeleteNote,
  onUpdateMeasure,
  onClearMeasure,
  onRemoveMeasure,
  onAddMeasureAfter,
  onAddSection,
  onUpdateSection,
  onRemoveSection,
  onPlaySection,
  onSelectSectionId,
  onUpdateScoreMeta,
  onLoadTemplate,
  onAuditionChord,
}: InfoInspectorPanelProps) {
  const [newSecMark, setNewSecMark] = useState('C');
  const [newSecName, setNewSecName] = useState('');
  const [newSecStart, setNewSecStart] = useState(1);
  const [newSecEnd, setNewSecEnd] = useState(Math.min(4, score.measures.length));
  const [newSecChar, setNewSecChar] = useState('');
  const [sectionFormError, setSectionFormError] = useState('');

  const keyDef = KEY_SIGNATURES[score.keySignature];
  const diatonicChords = getDiatonicChordsForKey(score.keySignature);
  const currentMeasure = score.measures[selectedMeasureIndex];

  const handleCreateSection = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newSecName.trim();
    if (!trimmedName) {
      setSectionFormError('Enter a section title (e.g., Bridge or Coda).');
      return;
    }
    setSectionFormError('');
    onAddSection({
      rehearsalMark: (newSecMark.trim() || 'C').slice(0, 3).toUpperCase(),
      name: trimmedName,
      startMeasure: newSecStart,
      endMeasure: Math.max(newSecStart, newSecEnd),
      character: newSecChar.trim() || 'Balanced phrasing',
      notes: 'Custom composition section.',
    });
    setNewSecName('');
    setNewSecChar('');
    const nextCharCode = Math.min(90, 65 + score.sections.length + 1);
    setNewSecMark(String.fromCharCode(nextCharCode));
  };

  return (
    <aside
      className="no-print w-full lg:w-[320px] bg-[#FAFAFA] border-t lg:border-t-0 lg:border-l border-[#E4E4E7] flex flex-col shrink-0 overflow-hidden"
      aria-label="Section information and inspector tabs"
    >
      {/* Top Information Tabs Bar */}
      <div
        role="tablist"
        aria-label="Studio information sections"
        className="grid grid-cols-4 border-b border-[#E4E4E7] bg-[#F4F4F5] shrink-0"
      >
        {TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`info-tab-${id}`}
              onClick={() => onChangeTab(id)}
              className={`h-11 px-1.5 flex items-center justify-center gap-1 text-[11.5px] font-medium border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#FAFAFA] text-[#111214] border-[#18181B]'
                  : 'text-[#52525B] border-transparent hover:text-[#18181B] hover:bg-[#EFEFF1]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Tab Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* TAB 1: INSPECTOR / PROPERTIES */}
        {activeTab === 'properties' && (
          <div className="space-y-5">
            {selectedNote ? (
              <>
                <div className="flex items-start justify-between pb-3 border-b border-[#E4E4E7]">
                  <div>
                    <h3 className="text-[14px] font-semibold text-[#111214]">
                      {selectedNote.note.isRest
                        ? `${DURATION_LABELS[selectedNote.note.duration]} Rest`
                        : `Note ${formatPitchLabel(
                            selectedNote.note.pitch,
                            selectedNote.note.accidental,
                            score.keySignature
                          )}`}
                    </h3>
                    <p className="text-[12px] text-[#71717A] mt-0.5 tabular-nums">
                      Measure {selectedNote.measureIndex + 1} · Beat{' '}
                      {selectedNote.note.beat + 1} ·{' '}
                      {selectedNote.note.clef === 'treble' ? 'Right Hand' : 'Left Hand'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(selectedNote.note.id)}
                    aria-label="Delete selected note"
                    data-testid="delete-selected-note-btn"
                    className="h-8 px-2.5 rounded border border-[#D4D4D8] bg-white hover:bg-[#18181B] hover:text-white hover:border-[#18181B] text-[#52525B] text-[12px] flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                {/* Pitch & Octave Adjustment across all 88 keys (A0–C8) */}
                {!selectedNote.note.isRest && (() => {
                  const displayInfo = getDisplayPitchAndOttava(
                    selectedNote.note.pitch,
                    selectedNote.note.clef
                  );
                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-medium text-[#27272A]">
                          Pitch & Octave (A0–C8)
                        </span>
                        {displayInfo.ottava !== 'loco' && (
                          <span className="font-serif italic font-semibold text-[#18181B]">
                            {displayInfo.ottava}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onTransposeNote(selectedNote.note.id, 1)}
                          data-testid="pitch-up-btn"
                          className="h-8 px-2.5 rounded-md border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[12px] font-medium text-[#18181B] flex items-center justify-center gap-1"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                          <span>Step Up</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onTransposeNote(selectedNote.note.id, -1)}
                          data-testid="pitch-down-btn"
                          className="h-8 px-2.5 rounded-md border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[12px] font-medium text-[#18181B] flex items-center justify-center gap-1"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                          <span>Step Down</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onTransposeNote(selectedNote.note.id, 7)}
                          data-testid="octave-up-btn"
                          className="h-8 px-2.5 rounded-md border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[12px] font-medium text-[#18181B]"
                        >
                          +1 Octave (8va)
                        </button>
                        <button
                          type="button"
                          onClick={() => onTransposeNote(selectedNote.note.id, -7)}
                          data-testid="octave-down-btn"
                          className="h-8 px-2.5 rounded-md border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[12px] font-medium text-[#18181B]"
                        >
                          −1 Octave (8vb)
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Duration (auto-shifts following notes in the same hand) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[#27272A]">Duration</span>
                    <span className="text-[11px] text-[#71717A]">
                      Shifts following notes
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['whole', 'half', 'quarter', 'eighth', 'sixteenth'] as NoteDuration[]).map(
                      (dur) => (
                        <button
                          key={dur}
                          type="button"
                          data-testid={`inspector-dur-${dur}`}
                          onClick={() =>
                            onChangeNoteDuration(selectedNote.note.id, dur)
                          }
                          className={`h-8 rounded border text-[12px] font-medium transition-colors ${
                            selectedNote.note.duration === dur
                              ? 'bg-[#18181B] text-white border-[#18181B]'
                              : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
                          }`}
                        >
                          {DURATION_LABELS[dur]}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      data-testid="inspector-dur-dotted"
                      onClick={() =>
                        onChangeNoteDuration(
                          selectedNote.note.id,
                          selectedNote.note.duration,
                          !selectedNote.note.dotted
                        )
                      }
                      className={`h-8 rounded border text-[12px] font-medium transition-colors ${
                        selectedNote.note.dotted
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
                      }`}
                    >
                      Dotted
                    </button>
                  </div>
                </div>

                {/* Musical Tie */}
                {!selectedNote.note.isRest && (() => {
                  const partner = findTiedPartnerNote(score, selectedNote.note.id);
                  const isTied = Boolean(selectedNote.note.tiedToNext);
                  const partnerLabel = partner
                    ? `M${partner.measureIndex + 1} B${Number((partner.note.beat + 1).toFixed(2))}`
                    : null;
                  return (
                    <div className="flex items-center justify-between gap-2 py-2.5 border-y border-[#E4E4E7]">
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-[#27272A]">
                          Tie to Next Note
                        </div>
                        <div className="text-[11px] text-[#71717A] truncate">
                          {isTied
                            ? partnerLabel
                              ? `Sustains into ${partnerLabel}`
                              : 'Open tie (no matching pitch)'
                            : partnerLabel
                              ? `Links to matching note at ${partnerLabel}`
                              : 'Inserts tied continuation'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleTie(selectedNote.note.id)}
                        aria-pressed={isTied}
                        data-testid="inspector-tie-btn"
                        className={`h-8 px-3 rounded border text-[12px] font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                          isTied
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-white text-[#27272A] border-[#D4D4D8] hover:bg-[#F4F4F5]'
                        }`}
                      >
                        <TieIcon className="w-3.5 h-2.5" />
                        <span>{isTied ? 'Tied' : 'Tie'}</span>
                      </button>
                    </div>
                  );
                })()}

                {/* Phrase Slur (Legato Phrasing) */}
                {!selectedNote.note.isRest && (() => {
                  const activeSlur = findSlurForNote(score, selectedNote.note.id);
                  const slurSpan = activeSlur ? getSlurSpanNotes(score, activeSlur) : null;
                  const firstLoc = slurSpan?.[0];
                  const lastLoc = slurSpan?.[slurSpan.length - 1];
                  const spanSummary =
                    firstLoc && lastLoc && slurSpan
                      ? `M${firstLoc.measureIndex + 1} B${Number((firstLoc.note.beat + 1).toFixed(2))} → M${lastLoc.measureIndex + 1} B${Number((lastLoc.note.beat + 1).toFixed(2))} · ${slurSpan.length} notes`
                      : 'Smooth legato phrase arc';
                  const currentPlacement = activeSlur?.placement ?? 'auto';
                  const nextFlipPlacement: SlurPlacement =
                    currentPlacement === 'above' ? 'below' : 'above';

                  return (
                    <div className="space-y-2 pb-2.5 border-b border-[#E4E4E7]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[12px] font-medium text-[#27272A]">
                            Phrase Slur
                          </div>
                          <div className="text-[11px] text-[#71717A] truncate tabular-nums">
                            {slurPickActive
                              ? 'Click end note on staff…'
                              : spanSummary}
                          </div>
                        </div>

                        {!activeSlur ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                slurPickActive
                                  ? onCancelSlurPick()
                                  : onStartSlurPick(selectedNote.note.id)
                              }
                              data-testid="inspector-slur-pick-btn"
                              className={`h-8 px-2 rounded border text-[11.5px] font-medium transition-colors ${
                                slurPickActive
                                  ? 'bg-[#18181B] text-white border-[#18181B]'
                                  : 'bg-white text-[#52525B] border-[#D4D4D8] hover:text-[#18181B] hover:bg-[#F4F4F5]'
                              }`}
                            >
                              {slurPickActive ? 'Cancel' : 'Pick End'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleSlur(selectedNote.note.id)}
                              data-testid="inspector-slur-btn"
                              className="h-8 px-2.5 rounded border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[#27272A] text-[12px] font-medium inline-flex items-center gap-1 transition-colors"
                            >
                              <SlurIcon className="w-3.5 h-2.5" />
                              <span>Slur</span>
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRemoveSlur(activeSlur.id)}
                            data-testid="inspector-slur-remove"
                            className="h-7 px-2 rounded border border-[#D4D4D8] bg-white hover:bg-[#18181B] hover:text-white hover:border-[#18181B] text-[#52525B] text-[11px] font-medium shrink-0 transition-colors"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      {activeSlur && (
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => onExtendSlur(activeSlur.id, -1)}
                            disabled={!slurSpan || slurSpan.length <= 2}
                            data-testid="inspector-slur-shorten"
                            className="h-7 rounded border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[11.5px] font-medium text-[#27272A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            Shorten −1
                          </button>
                          <button
                            type="button"
                            onClick={() => onExtendSlur(activeSlur.id, 1)}
                            data-testid="inspector-slur-extend"
                            className="h-7 rounded border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[11.5px] font-medium text-[#18181B] transition-colors"
                          >
                            Extend +1
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSetSlurPlacement(activeSlur.id, nextFlipPlacement)
                            }
                            data-testid="inspector-slur-flip"
                            className="h-7 rounded border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[11.5px] font-medium text-[#27272A] transition-colors"
                          >
                            {currentPlacement === 'above'
                              ? 'Arc Below'
                              : currentPlacement === 'below'
                                ? 'Arc Above'
                                : 'Flip Arc'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Accidental & Articulation */}
                {!selectedNote.note.isRest && (
                  <>
                    <div className="space-y-2">
                      <div className="text-[12px] font-medium text-[#27272A]">
                        Accidental
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(
                          [
                            { id: 'none', label: 'Key' },
                            { id: 'sharp', label: '♯' },
                            { id: 'flat', label: '♭' },
                            { id: 'natural', label: '♮' },
                          ] as Array<{ id: Accidental; label: string }>
                        ).map((acc) => (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() =>
                              onUpdateNote(selectedNote.note.id, {
                                accidental: acc.id,
                              })
                            }
                            data-testid={`inspector-acc-${acc.id}`}
                            className={`h-8 rounded border text-[13px] font-medium transition-colors ${
                              selectedNote.note.accidental === acc.id
                                ? 'bg-[#18181B] text-white border-[#18181B]'
                                : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
                            }`}
                          >
                            {acc.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-[12px] font-medium text-[#27272A]">
                        Articulation
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'none', label: 'Plain' },
                            { id: 'staccato', label: 'Staccato' },
                            { id: 'tenuto', label: 'Tenuto' },
                            { id: 'accent', label: 'Accent' },
                            { id: 'fermata', label: 'Fermata' },
                          ] as Array<{ id: Articulation; label: string }>
                        ).map((art) => (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() =>
                              onUpdateNote(selectedNote.note.id, {
                                articulation: art.id,
                              })
                            }
                            className={`h-8 rounded border text-[11px] font-medium transition-colors ${
                              selectedNote.note.articulation === art.id
                                ? 'bg-[#18181B] text-white border-[#18181B]'
                                : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
                            }`}
                          >
                            {art.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="space-y-4">
                <div className="pb-3 border-b border-[#E4E4E7]">
                  <h3 className="text-[14px] font-semibold text-[#111214]">
                    Measure {selectedMeasureIndex + 1}
                  </h3>
                  <p className="text-[12px] text-[#71717A] mt-0.5 tabular-nums">
                    {currentMeasure?.notes.length ?? 0} notation symbols ·{' '}
                    {score.timeSignature.numerator}/{score.timeSignature.denominator} time
                  </p>
                </div>

                <p className="text-[12px] leading-relaxed text-[#52525B]">
                  Select any note on the sheet music to edit its pitch, accidental, or
                  articulation, or drag a note vertically to repitch it directly.
                </p>

                {currentMeasure && (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-medium text-[#27272A]">
                        Measure Dynamic
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {(['pp', 'p', 'mp', 'mf', 'f', 'ff'] as DynamicLevel[]).map((d) => {
                          const active = currentMeasure.dynamic === d;
                          return (
                            <button
                              key={d}
                              type="button"
                              onClick={() =>
                                onUpdateMeasure(selectedMeasureIndex, {
                                  dynamic: active ? undefined : d,
                                })
                              }
                              className={`h-8 rounded border font-serif italic font-semibold text-[13px] ${
                                active
                                  ? 'bg-[#18181B] text-white border-[#18181B]'
                                  : 'bg-white text-[#27272A] border-[#E4E4E7] hover:bg-[#F4F4F5]'
                              }`}
                            >
                              {d}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between py-2 border-y border-[#E4E4E7]">
                      <span className="text-[12px] font-medium text-[#27272A]">
                        Damper Sustain Pedal
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMeasure(selectedMeasureIndex, {
                            pedal: !currentMeasure.pedal,
                          })
                        }
                        className={`px-3 py-1 rounded text-[12px] font-medium border ${
                          currentMeasure.pedal
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-white text-[#52525B] border-[#D4D4D8]'
                        }`}
                      >
                        {currentMeasure.pedal ? 'Engaged' : 'Off'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onAddMeasureAfter(selectedMeasureIndex)}
                        className="h-9 px-2.5 rounded-md border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[12px] font-medium text-[#18181B]"
                      >
                        Insert Bar After
                      </button>
                      <button
                        type="button"
                        onClick={() => onClearMeasure(selectedMeasureIndex)}
                        className="h-9 px-2.5 rounded-md border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[12px] font-medium text-[#52525B]"
                      >
                        Clear Bar
                      </button>
                    </div>

                    {score.measures.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveMeasure(selectedMeasureIndex)}
                        className="w-full h-8 rounded-md border border-[#E4E4E7] text-[12px] text-[#71717A] hover:text-[#18181B] hover:border-[#A1A1AA] transition-colors"
                      >
                        Delete Measure {selectedMeasureIndex + 1}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MUSICAL SECTIONS */}
        {activeTab === 'sections' && (
          <div className="space-y-4">
            <div className="pb-3 border-b border-[#E4E4E7]">
              <h3 className="text-[14px] font-semibold text-[#111214]">
                Form & Sections
              </h3>
              <p className="text-[12px] text-[#71717A] mt-0.5">
                Organize your composition into rehearsal sections with performance notes and isolated playback.
              </p>
            </div>

            {score.sections.length === 0 ? (
              <div className="p-4 border border-[#E4E4E7] bg-white text-[12px] text-[#52525B]">
                No sections defined yet. Add a rehearsal section below to structure your score.
              </div>
            ) : (
              <div className="space-y-3">
                {score.sections.map((sec) => {
                  const isFocused = selectedSectionId === sec.id;
                  const noteCount = score.measures
                    .slice(sec.startMeasure - 1, sec.endMeasure)
                    .reduce(
                      (sum, m) => sum + m.notes.filter((n) => !n.isRest).length,
                      0
                    );
                  return (
                    <div
                      key={sec.id}
                      className={`p-3.5 rounded-md border transition-colors ${
                        isFocused
                          ? 'bg-white border-[#18181B]'
                          : 'bg-white border-[#E4E4E7] hover:border-[#A1A1AA]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectSectionId(sec.id)}
                          className="flex items-center gap-2 text-left min-w-0"
                        >
                          <span className="w-6 h-6 border border-[#18181B] flex items-center justify-center text-[11px] font-bold text-[#18181B] shrink-0">
                            {sec.rehearsalMark}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-[#111214] truncate">
                              {sec.name}
                            </div>
                            <div className="text-[11px] text-[#71717A] tabular-nums">
                              Bars {sec.startMeasure}–{sec.endMeasure} · {noteCount} notes
                            </div>
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPlaySection(sec)}
                            aria-label={`Play section ${sec.name}`}
                            title="Play this section"
                            className="h-7 px-2 rounded border border-[#D4D4D8] bg-[#F4F4F5] hover:bg-[#18181B] hover:text-white hover:border-[#18181B] text-[#18181B] text-[11px] font-medium flex items-center gap-1 transition-colors"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Play</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveSection(sec.id)}
                            aria-label={`Remove section ${sec.name}`}
                            className="h-7 w-7 rounded flex items-center justify-center text-[#71717A] hover:text-[#18181B] hover:bg-[#F4F4F5]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 space-y-1.5">
                        <div className="text-[11px] font-serif italic text-[#3F3F46]">
                          {sec.character}
                        </div>
                        <textarea
                          value={sec.notes}
                          onChange={(e) =>
                            onUpdateSection(sec.id, { notes: e.target.value })
                          }
                          rows={2}
                          aria-label={`Performance notes for ${sec.name}`}
                          className="w-full text-[11.5px] leading-relaxed text-[#52525B] bg-[#FAFAFA] border border-[#E4E4E7] rounded px-2 py-1.5 resize-none focus:bg-white focus:border-[#71717A]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add Section Form */}
            <form
              onSubmit={handleCreateSection}
              className="pt-4 border-t border-[#E4E4E7] space-y-2.5"
            >
              <div className="text-[12px] font-semibold text-[#18181B]">
                Add Section Marker
              </div>
              <div className="grid grid-cols-4 gap-2">
                <label className="col-span-1 block">
                  <span className="text-[11px] text-[#71717A] block mb-1">Mark</span>
                  <input
                    type="text"
                    maxLength={3}
                    value={newSecMark}
                    onChange={(e) => setNewSecMark(e.target.value)}
                    className="w-full h-8 px-2 text-[12px] font-mono bg-white border border-[#D4D4D8] rounded"
                  />
                </label>
                <label className="col-span-3 block">
                  <span className="text-[11px] text-[#71717A] block mb-1">Title</span>
                  <input
                    type="text"
                    placeholder="e.g., Development, Coda"
                    value={newSecName}
                    onChange={(e) => {
                      setNewSecName(e.target.value);
                      if (sectionFormError) setSectionFormError('');
                    }}
                    className="w-full h-8 px-2.5 text-[12px] bg-white border border-[#D4D4D8] rounded"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-[#71717A] block mb-1">
                    Start Bar
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={score.measures.length}
                    value={newSecStart}
                    onChange={(e) => setNewSecStart(Number(e.target.value) || 1)}
                    className="w-full h-8 px-2 text-[12px] font-mono bg-white border border-[#D4D4D8] rounded tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-[#71717A] block mb-1">
                    End Bar
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={score.measures.length}
                    value={newSecEnd}
                    onChange={(e) => setNewSecEnd(Number(e.target.value) || 1)}
                    className="w-full h-8 px-2 text-[12px] font-mono bg-white border border-[#D4D4D8] rounded tabular-nums"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-[11px] text-[#71717A] block mb-1">
                  Expression / Character
                </span>
                <input
                  type="text"
                  placeholder="e.g., Quietly flowing, legato"
                  value={newSecChar}
                  onChange={(e) => setNewSecChar(e.target.value)}
                  className="w-full h-8 px-2.5 text-[12px] bg-white border border-[#D4D4D8] rounded"
                />
              </label>
              {sectionFormError && (
                <p className="text-[11.5px] text-[#18181B] font-medium">
                  {sectionFormError}
                </p>
              )}
              <button
                type="submit"
                className="w-full h-9 rounded-md bg-[#18181B] hover:bg-[#27272A] text-white text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Section</span>
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: ESSENTIAL NOTATION GUIDE (INFORMATION SUB-TABS) */}
        {activeTab === 'guide' && (
          <div className="space-y-4">
            <div className="pb-2 border-b border-[#E4E4E7]">
              <h3 className="text-[14px] font-semibold text-[#111214]">
                Piano Notation Essentials
              </h3>
              <p className="text-[12px] text-[#71717A] mt-0.5">
                Reference guide for each section of your composition workflow.
              </p>
            </div>

            {/* Sub-tabs for Guide Topics */}
            <div
              role="tablist"
              aria-label="Notation guide topics"
              className="grid grid-cols-4 gap-1 p-1 bg-[#EFEFF1] rounded-md"
            >
              {GUIDE_TOPICS.map((topic) => {
                const active = activeGuideTopic === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`guide-subtab-${topic.id}`}
                    onClick={() => onChangeGuideTopic(topic.id)}
                    className={`h-7 rounded text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-white text-[#111214] shadow-xs'
                        : 'text-[#52525B] hover:text-[#111214]'
                    }`}
                  >
                    {topic.label}
                  </button>
                );
              })}
            </div>

            {activeGuideTopic === 'staff' && (
              <div className="space-y-4 text-[12px] leading-relaxed text-[#3F3F46]">
                <div className="space-y-1.5">
                  <h4 className="font-semibold text-[#111214]">
                    Treble & Bass Grand Staff
                  </h4>
                  <p>
                    Piano music joins two five-line staves with a curly brace. The upper{' '}
                    <strong className="text-[#18181B]">Treble Staff (G clef)</strong>{' '}
                    typically carries the right-hand melody, while the lower{' '}
                    <strong className="text-[#18181B]">Bass Staff (F clef)</strong>{' '}
                    anchors left-hand harmony.
                  </p>
                </div>

                <div className="border border-[#E4E4E7] bg-white divide-y divide-[#F1F1F3]">
                  <div className="p-2.5 flex justify-between">
                    <span className="font-medium text-[#18181B]">Treble Lines</span>
                    <span className="font-mono text-[#52525B]">E4 · G4 · B4 · D5 · F5</span>
                  </div>
                  <div className="p-2.5 flex justify-between">
                    <span className="font-medium text-[#18181B]">Treble Spaces</span>
                    <span className="font-mono text-[#52525B]">F4 · A4 · C5 · E5</span>
                  </div>
                  <div className="p-2.5 flex justify-between">
                    <span className="font-medium text-[#18181B]">Middle C</span>
                    <span className="font-mono text-[#52525B]">C4 (Ledger Line)</span>
                  </div>
                  <div className="p-2.5 flex justify-between">
                    <span className="font-medium text-[#18181B]">Bass Lines</span>
                    <span className="font-mono text-[#52525B]">G2 · B2 · D3 · F3 · A3</span>
                  </div>
                  <div className="p-2.5 flex justify-between">
                    <span className="font-medium text-[#18181B]">Bass Spaces</span>
                    <span className="font-mono text-[#52525B]">A2 · C3 · E3 · G3</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h4 className="font-semibold text-[#111214]">
                    88-Key Octave Markings (8va / 15ma / 8vb / 15mb)
                  </h4>
                  <p>
                    Extreme high and low piano keys (from <span className="font-mono">A0</span> to{' '}
                    <span className="font-mono">C8</span>) are automatically engraved with standard
                    ottava markings so the staff stays readable. You can also choose an{' '}
                    <strong className="text-[#18181B]">Octave Register</strong> on the left
                    palette before placing notes.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <h4 className="font-semibold text-[#111214]">Studio Shortcuts</h4>
                  <ul className="space-y-1 text-[#52525B]">
                    <li>
                      <span className="font-mono text-[#18181B]">Drag & Drop</span> — Drag any
                      note from the left palette onto a staff line or drag an existing note
                      up/down to repitch.
                    </li>
                    <li>
                      <span className="font-mono text-[#18181B]">Space</span> — Play / Pause
                      grand piano playback.
                    </li>
                    <li>
                      <span className="font-mono text-[#18181B]">Ctrl+S</span> — Save current
                      sketch to your library.
                    </li>
                    <li>
                      <span className="font-mono text-[#18181B]">1–5 / .</span> — Choose
                      Whole through Sixteenth or Dotted values.
                    </li>
                    <li>
                      <span className="font-mono text-[#18181B]">T / S</span> — Introduce a
                      tie (<span className="font-mono">T</span>) or phrase slur (
                      <span className="font-mono">S</span>, <span className="font-mono">Shift+S</span> to extend).
                    </li>
                    <li>
                      <span className="font-mono text-[#18181B]">↑ / ↓ / Del</span> — Nudge
                      selected note pitch or remove it.
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {activeGuideTopic === 'rhythm' && (
              <div className="space-y-4 text-[12px] leading-relaxed text-[#3F3F46]">
                <div className="space-y-1.5">
                  <h4 className="font-semibold text-[#111214]">
                    Note Durations, Ties & Slurs
                  </h4>
                  <p>
                    Each note value halves the previous duration. Selecting any placed note
                    and picking a new duration automatically shifts subsequent notes. Press{' '}
                    <strong className="text-[#18181B]">Tie (T)</strong> to sustain a pitch
                    without re-striking, or{' '}
                    <strong className="text-[#18181B]">Slur (S)</strong> to group different
                    pitches into a smooth legato phrase.
                  </p>
                </div>

                <div className="border border-[#E4E4E7] bg-white divide-y divide-[#F1F1F3] tabular-nums">
                  {[
                    { name: 'Whole Note', beats: '4 beats', dotted: '6 beats' },
                    { name: 'Half Note', beats: '2 beats', dotted: '3 beats' },
                    { name: 'Quarter Note', beats: '1 beat', dotted: '1.5 beats' },
                    { name: 'Eighth Note', beats: '0.5 beats', dotted: '0.75 beats' },
                    { name: 'Sixteenth Note', beats: '0.25 beats', dotted: '0.375 beats' },
                  ].map((row) => (
                    <div key={row.name} className="p-2.5 flex items-center justify-between">
                      <span className="font-medium text-[#18181B]">{row.name}</span>
                      <span className="font-mono text-[11px] text-[#52525B]">
                        {row.beats} / {row.dotted}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <h4 className="font-semibold text-[#111214]">Common Time Signatures</h4>
                  <p>
                    <strong className="text-[#18181B]">4/4</strong> (Common Time) groups
                    four quarter beats per bar.{' '}
                    <strong className="text-[#18181B]">3/4</strong> gives a waltz pulse,{' '}
                    <strong className="text-[#18181B]">2/4</strong> gives a crisp march, and{' '}
                    <strong className="text-[#18181B]">6/8</strong> creates flowing compound
                    triplets.
                  </p>
                </div>
              </div>
            )}

            {activeGuideTopic === 'harmony' && (
              <div className="space-y-4 text-[12px] leading-relaxed text-[#3F3F46]">
                <div className="space-y-1.5">
                  <h4 className="font-semibold text-[#111214]">
                    Active Key: {keyDef.label} ({keyDef.relativeMinor})
                  </h4>
                  <p>
                    Scale tones:{' '}
                    <span className="font-mono text-[#18181B]">
                      {keyDef.scaleDegrees.join(' · ')}
                    </span>
                  </p>
                  <p className="text-[#52525B]">
                    Notes placed with the default Key accidental automatically follow{' '}
                    {keyDef.label}. Click any chord below to audition it on the piano.
                  </p>
                </div>

                <div className="border border-[#E4E4E7] bg-white divide-y divide-[#F1F1F3]">
                  {diatonicChords.map((chord) => (
                    <div
                      key={chord.roman}
                      className="px-3 py-2 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-serif font-semibold text-[13px] w-7 text-[#52525B]">
                          {chord.roman}
                        </span>
                        <div>
                          <span className="font-medium text-[#111214]">{chord.name}</span>
                          <span className="text-[#71717A] ml-1.5 text-[11px]">
                            {chord.quality}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAuditionChord(chord.midiNotes)}
                        aria-label={`Audition ${chord.name} chord`}
                        className="h-7 px-2.5 rounded border border-[#D4D4D8] bg-[#FAFAFA] hover:bg-[#18181B] hover:text-white hover:border-[#18181B] text-[11px] font-medium text-[#27272A] flex items-center gap-1 transition-colors"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>Hear</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeGuideTopic === 'expression' && (
              <div className="space-y-4 text-[12px] leading-relaxed text-[#3F3F46]">
                <div className="space-y-1.5">
                  <h4 className="font-semibold text-[#111214]">Dynamics Markings</h4>
                  <p>
                    Dynamics placed on a measure govern playback loudness and piano
                    brightness until a new dynamic marking appears.
                  </p>
                </div>

                <div className="border border-[#E4E4E7] bg-white divide-y divide-[#F1F1F3]">
                  {(Object.keys(DYNAMIC_DESCRIPTIONS) as DynamicLevel[]).map((dyn) => (
                    <div key={dyn} className="p-2.5 flex items-baseline gap-3">
                      <span className="font-serif italic font-bold text-[15px] w-7 text-[#111214]">
                        {dyn}
                      </span>
                      <div>
                        <div className="font-medium text-[#18181B]">
                          {DYNAMIC_DESCRIPTIONS[dyn].name}
                        </div>
                        <div className="text-[11px] text-[#71717A]">
                          {DYNAMIC_DESCRIPTIONS[dyn].meaning}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <h4 className="font-semibold text-[#111214]">
                    Articulations & Pedal
                  </h4>
                  <p className="text-[#52525B]">
                    <strong className="text-[#18181B]">Staccato</strong> shortens each note
                    to a crisp detaché touch. <strong className="text-[#18181B]">Accent</strong>{' '}
                    emphasizes attack velocity.{' '}
                    <strong className="text-[#18181B]">Ped.</strong> lifts the dampers so
                    harmonies ring smoothly across the measure.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SCORE SETUP & TEMPLATES */}
        {activeTab === 'score' && (
          <div className="space-y-5">
            <div className="pb-3 border-b border-[#E4E4E7]">
              <h3 className="text-[14px] font-semibold text-[#111214]">
                Score Engraving Setup
              </h3>
              <p className="text-[12px] text-[#71717A] mt-0.5">
                Configure title page metadata, key, meter, and starter templates.
              </p>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-[11px] font-medium text-[#52525B] block mb-1">
                  Composition Title
                </span>
                <input
                  type="text"
                  value={score.title}
                  onChange={(e) => onUpdateScoreMeta({ title: e.target.value })}
                  data-testid="score-title-input"
                  className="w-full h-9 px-2.5 text-[13px] bg-white border border-[#D4D4D8] rounded-md text-[#111214]"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#52525B] block mb-1">
                  Subtitle / Opus
                </span>
                <input
                  type="text"
                  value={score.subtitle}
                  onChange={(e) => onUpdateScoreMeta({ subtitle: e.target.value })}
                  className="w-full h-9 px-2.5 text-[13px] bg-white border border-[#D4D4D8] rounded-md text-[#111214]"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#52525B] block mb-1">
                  Composer
                </span>
                <input
                  type="text"
                  value={score.composer}
                  onChange={(e) => onUpdateScoreMeta({ composer: e.target.value })}
                  className="w-full h-9 px-2.5 text-[13px] bg-white border border-[#D4D4D8] rounded-md text-[#111214]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-[11px] font-medium text-[#52525B] block mb-1">
                    Key Signature
                  </span>
                  <select
                    value={score.keySignature}
                    onChange={(e) =>
                      onUpdateScoreMeta({
                        keySignature: e.target.value as KeySignatureId,
                      })
                    }
                    data-testid="key-signature-select"
                    className="w-full h-9 px-2 text-[12px] bg-white border border-[#D4D4D8] rounded-md text-[#111214]"
                  >
                    {(Object.keys(KEY_SIGNATURES) as KeySignatureId[]).map((k) => (
                      <option key={k} value={k}>
                        {KEY_SIGNATURES[k].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] font-medium text-[#52525B] block mb-1">
                    Time Signature
                  </span>
                  <select
                    value={`${score.timeSignature.numerator}/${score.timeSignature.denominator}`}
                    onChange={(e) => {
                      const [num, den] = e.target.value.split('/').map(Number);
                      const ts: TimeSignature = {
                        numerator: num,
                        denominator: den === 8 ? 8 : 4,
                      };
                      onUpdateScoreMeta({ timeSignature: ts });
                    }}
                    data-testid="time-signature-select"
                    className="w-full h-9 px-2 text-[12px] bg-white border border-[#D4D4D8] rounded-md text-[#111214]"
                  >
                    {TIME_SIGNATURES.map((ts) => (
                      <option
                        key={`${ts.numerator}/${ts.denominator}`}
                        value={`${ts.numerator}/${ts.denominator}`}
                      >
                        {ts.numerator}/{ts.denominator}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-medium text-[#52525B]">Tempo</span>
                  <span className="font-mono text-[#18181B] tabular-nums">
                    {getTempoMarking(score.tempo)} · {score.tempo} BPM
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={220}
                  value={score.tempo}
                  onChange={(e) =>
                    onUpdateScoreMeta({ tempo: Number(e.target.value) })
                  }
                  className="w-full accent-[#18181B] cursor-pointer"
                />
              </label>
            </div>

            {/* Starter Templates */}
            <div className="pt-4 border-t border-[#E4E4E7] space-y-2.5">
              <h4 className="text-[12px] font-semibold text-[#18181B]">
                Score Templates
              </h4>
              <div className="space-y-2">
                {SCORE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onLoadTemplate(tpl.id)}
                    data-testid={`template-${tpl.id}`}
                    className="w-full p-3 rounded-md border border-[#E4E4E7] bg-white hover:border-[#18181B] text-left transition-colors"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-[#111214]">
                        {tpl.name}
                      </span>
                      <span className="text-[11px] font-mono text-[#71717A] shrink-0">
                        {tpl.keyLabel} · {tpl.timeLabel}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#71717A] mt-1 leading-snug">
                      {tpl.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
