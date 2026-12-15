import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExportModal } from './components/ExportModal';
import { GrandStaffCanvas } from './components/GrandStaffCanvas';
import { InfoInspectorPanel } from './components/InfoInspectorPanel';
import { MicRecordModal } from './components/MicRecordModal';
import { NotationPalette } from './components/NotationPalette';
import { PianoKeyboard } from './components/PianoKeyboard';
import { SketchLibraryDrawer } from './components/SketchLibraryDrawer';
import { TopBar } from './components/TopBar';
import { pianoAudioEngine, type PlaybackProgress } from './music/audioEngine';
import type { TranscriptionResult } from './music/pianoTranscriber';
import {
  addMeasureToScore,
  addNoteToMeasure,
  addSectionToScore,
  changeNoteDurationWithShift,
  clearMeasureNotes,
  createId,
  createSlurBetweenNotes,
  deleteNoteFromScore,
  extendSlurByNotes,
  findNoteById,
  findSlurForNote,
  moveNoteInScore,
  removeMeasureFromScore,
  removeSectionFromScore,
  removeSlurFromScore,
  setSlurPlacement,
  toggleSlurOnNote,
  toggleTieOnNote,
  transposeNoteDiatonic,
  updateMeasureMeta,
  updateNoteInScore,
  updateSectionInScore,
} from './music/scoreOperations';
import {
  cloneScore,
  createNewSketchInLibrary,
  deleteSketchFromLibrary,
  duplicateSketchInLibrary,
  loadLibraryFromStorage,
  persistLibraryToStorage,
  saveScoreIntoLibrary,
  type SketchLibraryState,
} from './music/sketchStore';
import { SCORE_TEMPLATES } from './music/templates';
import {
  getBeatsPerMeasure,
  getNoteBeats,
  midiToPitchAndAccidental,
  resolveMidiNote,
} from './music/theory';
import type {
  Accidental,
  Articulation,
  Clef,
  EditorTool,
  GuideTopicId,
  InfoTabId,
  NoteDuration,
  NoteEvent,
  OctaveShift,
  PaletteDragPayload,
  Pitch,
  ScoreDocument,
  ScoreSection,
  SlurPlacement,
} from './music/types';

const MAX_HISTORY = 40;

export default function App() {
  const initialLibrary = useMemo(() => loadLibraryFromStorage(), []);
  const initialScore = useMemo(() => {
    const found = initialLibrary.sketches.find(
      (s) => s.id === initialLibrary.activeSketchId
    );
    return cloneScore((found ?? initialLibrary.sketches[0]).score);
  }, [initialLibrary]);

  const [library, setLibrary] = useState<SketchLibraryState>(initialLibrary);
  const [score, setScore] = useState<ScoreDocument>(initialScore);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [past, setPast] = useState<ScoreDocument[]>([]);
  const [future, setFuture] = useState<ScoreDocument[]>([]);

  // Editor state
  const [activeTool, setActiveTool] = useState<EditorTool>('note');
  const [activeDuration, setActiveDuration] = useState<NoteDuration>('quarter');
  const [activeDotted, setActiveDotted] = useState(false);
  const [activeAccidental, setActiveAccidental] = useState<Accidental>('none');
  const [activeArticulation, setActiveArticulation] = useState<Articulation>('none');
  const [activeOctaveShift, setActiveOctaveShift] = useState<OctaveShift>(0);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [selectedMeasureIndex, setSelectedMeasureIndex] = useState(0);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [slurPickSourceId, setSlurPickSourceId] = useState<string | null>(null);
  const [paletteDragPayload, setPaletteDragPayload] =
    useState<PaletteDragPayload | null>(null);

  // Panels & Modals
  const [activeInfoTab, setActiveInfoTab] = useState<InfoTabId>('properties');
  const [activeGuideTopic, setActiveGuideTopic] = useState<GuideTopicId>('staff');
  const [showKeyboard, setShowKeyboard] = useState(true);
  const [stepInputEnabled, setStepInputEnabled] = useState(false);
  const [stepInputBeat, setStepInputBeat] = useState(0);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showSketchLibrary, setShowSketchLibrary] = useState(false);
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [mobilePane, setMobilePane] = useState<'sheet' | 'palette' | 'info'>('sheet');

  // Playback state
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [metronomeEnabled, setMetronomeEnabled] = useState(false);
  const [volume, setVolume] = useState(0.82);
  const [playback, setPlayback] = useState<PlaybackProgress>({
    isPlaying: false,
    currentBeat: 0,
    measureIndex: 0,
    beatInMeasure: 0,
    elapsedSeconds: 0,
    activeNoteIds: [],
    activeMidiNotes: [],
  });

  const scoreRef = useRef(score);
  scoreRef.current = score;
  const libraryRef = useRef(library);
  libraryRef.current = library;

  // Persist sketch library whenever it changes
  useEffect(() => {
    persistLibraryToStorage(library);
  }, [library]);

  // Also gently auto-sync active score edits to storage so a page refresh never loses work
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLibrary((prev) => saveScoreIntoLibrary(prev, scoreRef.current));
    }, 800);
    return () => window.clearTimeout(timer);
  }, [score]);

  // Attach playback listener and preload real acoustic concert grand samples
  useEffect(() => {
    pianoAudioEngine.preloadSamples();
    pianoAudioEngine.setProgressListener((progress) => {
      setPlayback(progress);
    });
    return () => {
      pianoAudioEngine.stop(true);
      pianoAudioEngine.setProgressListener(null);
    };
  }, []);

  useEffect(() => {
    pianoAudioEngine.setLoop(loopEnabled);
  }, [loopEnabled]);

  useEffect(() => {
    pianoAudioEngine.setMetronome(metronomeEnabled);
  }, [metronomeEnabled]);

  useEffect(() => {
    pianoAudioEngine.setVolume(volume);
  }, [volume]);

  const commitScore = useCallback((next: ScoreDocument) => {
    setScore((prev) => {
      if (prev === next) return prev;
      setPast((h) => [...h.slice(-(MAX_HISTORY - 1)), prev]);
      setFuture([]);
      return next;
    });
    setHasUnsavedChanges(true);
  }, []);

  const handleStop = useCallback(() => {
    pianoAudioEngine.stop(true);
    setPlayback({
      isPlaying: false,
      currentBeat: 0,
      measureIndex: 0,
      beatInMeasure: 0,
      elapsedSeconds: 0,
      activeNoteIds: [],
      activeMidiNotes: [],
    });
  }, []);

  const resetEditorCursors = useCallback(() => {
    setPast([]);
    setFuture([]);
    setSelectedNoteId(null);
    setSelectedMeasureIndex(0);
    setSelectedSectionId(null);
    setSlurPickSourceId(null);
    setStepInputBeat(0);
  }, []);

  // Multi-Sketch Operations: Save, New Blank, Create From Template, Switch, Duplicate, Delete
  const handleSaveCurrentSketch = useCallback(() => {
    const nextLib = saveScoreIntoLibrary(libraryRef.current, scoreRef.current);
    setLibrary(nextLib);
    persistLibraryToStorage(nextLib);
    setHasUnsavedChanges(false);
  }, []);

  const handleCreateNewBlankSketch = useCallback(() => {
    handleStop();
    const { library: nextLib, newScore } = createNewSketchInLibrary(
      libraryRef.current,
      scoreRef.current
    );
    setLibrary(nextLib);
    persistLibraryToStorage(nextLib);
    setScore(newScore);
    setHasUnsavedChanges(false);
    resetEditorCursors();
    setShowSketchLibrary(false);
  }, [handleStop, resetEditorCursors]);

  const handleCreateFromTemplate = useCallback(
    (templateId: string) => {
      const tpl = SCORE_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return;
      handleStop();
      const { library: nextLib, newScore } = createNewSketchInLibrary(
        libraryRef.current,
        scoreRef.current,
        tpl.create()
      );
      setLibrary(nextLib);
      persistLibraryToStorage(nextLib);
      setScore(newScore);
      setHasUnsavedChanges(false);
      resetEditorCursors();
      setShowSketchLibrary(false);
    },
    [handleStop, resetEditorCursors]
  );

  const handleSelectSketch = useCallback(
    (sketchId: string) => {
      if (sketchId === scoreRef.current.id) {
        handleSaveCurrentSketch();
        setShowSketchLibrary(false);
        return;
      }
      handleStop();
      // Save current sketch before switching
      const savedLib = saveScoreIntoLibrary(libraryRef.current, scoreRef.current);
      const target = savedLib.sketches.find((s) => s.id === sketchId);
      if (!target) return;

      const nextLib: SketchLibraryState = {
        ...savedLib,
        activeSketchId: target.id,
      };
      setLibrary(nextLib);
      persistLibraryToStorage(nextLib);
      setScore(cloneScore(target.score));
      setHasUnsavedChanges(false);
      resetEditorCursors();
      setShowSketchLibrary(false);
    },
    [handleSaveCurrentSketch, handleStop, resetEditorCursors]
  );

  const handleDuplicateSketch = useCallback(
    (sketchId: string) => {
      handleStop();
      const result = duplicateSketchInLibrary(
        libraryRef.current,
        sketchId,
        scoreRef.current
      );
      if (!result) return;
      setLibrary(result.library);
      persistLibraryToStorage(result.library);
      setScore(result.duplicatedScore);
      setHasUnsavedChanges(false);
      resetEditorCursors();
      setShowSketchLibrary(false);
    },
    [handleStop, resetEditorCursors]
  );

  const handleDeleteSketch = useCallback(
    (sketchId: string) => {
      handleStop();
      const { library: nextLib, activeScore } = deleteSketchFromLibrary(
        libraryRef.current,
        sketchId
      );
      setLibrary(nextLib);
      persistLibraryToStorage(nextLib);
      setScore(activeScore);
      setHasUnsavedChanges(false);
      resetEditorCursors();
    },
    [handleStop, resetEditorCursors]
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setScore((current) => {
        setFuture((f) => [current, ...f.slice(0, MAX_HISTORY - 1)]);
        return previous;
      });
      setHasUnsavedChanges(true);
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setScore((current) => {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), current]);
        return next;
      });
      setHasUnsavedChanges(true);
      return prevFuture.slice(1);
    });
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (playback.isPlaying) {
      pianoAudioEngine.pause();
    } else {
      const resumeBeat = pianoAudioEngine.getPausedBeat();
      pianoAudioEngine.play(scoreRef.current, { startBeat: resumeBeat });
    }
  }, [playback.isPlaying]);

  const handlePlaySection = useCallback((section: ScoreSection) => {
    setSelectedSectionId(section.id);
    setSelectedMeasureIndex(Math.max(0, section.startMeasure - 1));
    pianoAudioEngine.play(scoreRef.current, {
      startMeasureIndex: section.startMeasure - 1,
      endMeasureIndex: section.endMeasure - 1,
    });
  }, []);

  const handlePlaceNote = useCallback(
    (measureIndex: number, noteInput: Omit<NoteEvent, 'id'>) => {
      const { score: nextScore, noteId } = addNoteToMeasure(
        scoreRef.current,
        measureIndex,
        noteInput
      );
      commitScore(nextScore);
      setSelectedMeasureIndex(measureIndex);
      if (noteId) {
        setSelectedNoteId(noteId);
      }
    },
    [commitScore]
  );

  const handleMoveNote = useCallback(
    (
      noteId: string,
      measureIndex: number,
      clef: Clef,
      beat: number,
      pitch: Pitch
    ) => {
      commitScore(
        moveNoteInScore(scoreRef.current, noteId, measureIndex, clef, beat, pitch)
      );
      setSelectedMeasureIndex(measureIndex);
    },
    [commitScore]
  );

  const handleDeleteNote = useCallback(
    (noteId: string) => {
      commitScore(deleteNoteFromScore(scoreRef.current, noteId));
      setSelectedNoteId((curr) => (curr === noteId ? null : curr));
    },
    [commitScore]
  );

  const handleUpdateNote = useCallback(
    (noteId: string, patch: Partial<Omit<NoteEvent, 'id'>>) => {
      if (patch.duration !== undefined || patch.dotted !== undefined) {
        const existing = findNoteById(scoreRef.current, noteId);
        if (existing) {
          const nextDur = patch.duration ?? existing.note.duration;
          const nextDot =
            patch.dotted !== undefined ? patch.dotted : Boolean(existing.note.dotted);
          const shifted = changeNoteDurationWithShift(
            scoreRef.current,
            noteId,
            nextDur,
            nextDot
          );
          const restPatch: Partial<Omit<NoteEvent, 'id'>> = { ...patch };
          delete restPatch.duration;
          delete restPatch.dotted;
          const finalScore =
            Object.keys(restPatch).length > 0
              ? updateNoteInScore(shifted, noteId, restPatch)
              : shifted;
          commitScore(finalScore);
          const loc = findNoteById(finalScore, noteId);
          if (loc) {
            setSelectedMeasureIndex(loc.measureIndex);
            if (!loc.note.isRest) {
              pianoAudioEngine.previewNote(
                resolveMidiNote(loc.note.pitch, loc.note.accidental, finalScore.keySignature),
                0.65
              );
            }
          }
          return;
        }
      }
      const next = updateNoteInScore(scoreRef.current, noteId, patch);
      commitScore(next);
      const loc = findNoteById(next, noteId);
      if (loc && !loc.note.isRest) {
        pianoAudioEngine.previewNote(
          resolveMidiNote(loc.note.pitch, loc.note.accidental, next.keySignature),
          0.65
        );
      }
    },
    [commitScore]
  );

  const handleChangeNoteDuration = useCallback(
    (noteId: string, nextDuration: NoteDuration, nextDotted?: boolean) => {
      const next = changeNoteDurationWithShift(
        scoreRef.current,
        noteId,
        nextDuration,
        nextDotted
      );
      commitScore(next);
      setActiveDuration(nextDuration);
      if (nextDotted !== undefined) {
        setActiveDotted(nextDotted);
      }
      const loc = findNoteById(next, noteId);
      if (loc) {
        setSelectedMeasureIndex(loc.measureIndex);
        if (!loc.note.isRest) {
          pianoAudioEngine.previewNote(
            resolveMidiNote(loc.note.pitch, loc.note.accidental, next.keySignature),
            0.65
          );
        }
      }
    },
    [commitScore]
  );

  const handleSelectDurationFromPalette = useCallback(
    (dur: NoteDuration) => {
      setActiveDuration(dur);
      if (selectedNoteId) {
        handleChangeNoteDuration(selectedNoteId, dur);
      }
    },
    [handleChangeNoteDuration, selectedNoteId]
  );

  const handleToggleDottedFromPalette = useCallback(() => {
    if (selectedNoteId) {
      const existing = findNoteById(scoreRef.current, selectedNoteId);
      if (existing) {
        const nextDot = !existing.note.dotted;
        setActiveDotted(nextDot);
        handleChangeNoteDuration(selectedNoteId, existing.note.duration, nextDot);
        return;
      }
    }
    setActiveDotted((v) => !v);
  }, [handleChangeNoteDuration, selectedNoteId]);

  const handleToggleTie = useCallback(
    (noteId: string) => {
      const { score: next, tied } = toggleTieOnNote(scoreRef.current, noteId);
      if (next === scoreRef.current) return;
      commitScore(next);
      const loc = findNoteById(next, noteId);
      if (loc && !loc.note.isRest) {
        setSelectedMeasureIndex(loc.measureIndex);
        pianoAudioEngine.previewNote(
          resolveMidiNote(loc.note.pitch, loc.note.accidental, next.keySignature),
          tied ? 1.15 : 0.6
        );
      }
    },
    [commitScore]
  );

  const handleToggleSlur = useCallback(
    (noteId: string) => {
      setSlurPickSourceId(null);
      const { score: next } = toggleSlurOnNote(scoreRef.current, noteId);
      if (next === scoreRef.current) return;
      commitScore(next);
    },
    [commitScore]
  );

  const handleExtendSlur = useCallback(
    (slurId: string, delta: number) => {
      const next = extendSlurByNotes(scoreRef.current, slurId, delta);
      if (next === scoreRef.current) return;
      commitScore(next);
    },
    [commitScore]
  );

  const handleSetSlurPlacement = useCallback(
    (slurId: string, placement: SlurPlacement) => {
      const next = setSlurPlacement(scoreRef.current, slurId, placement);
      if (next === scoreRef.current) return;
      commitScore(next);
    },
    [commitScore]
  );

  const handleRemoveSlur = useCallback(
    (slurId: string) => {
      const next = removeSlurFromScore(scoreRef.current, slurId);
      if (next === scoreRef.current) return;
      commitScore(next);
    },
    [commitScore]
  );

  const handleCompleteSlurPick = useCallback(
    (targetNoteId: string) => {
      if (!slurPickSourceId) return;
      const { score: next } = createSlurBetweenNotes(
        scoreRef.current,
        slurPickSourceId,
        targetNoteId
      );
      setSlurPickSourceId(null);
      if (next !== scoreRef.current) {
        commitScore(next);
      }
    },
    [commitScore, slurPickSourceId]
  );

  const handleTransposeNote = useCallback(
    (noteId: string, delta: number) => {
      const next = transposeNoteDiatonic(scoreRef.current, noteId, delta);
      commitScore(next);
      const loc = findNoteById(next, noteId);
      if (loc && !loc.note.isRest) {
        pianoAudioEngine.previewNote(
          resolveMidiNote(loc.note.pitch, loc.note.accidental, next.keySignature),
          0.65
        );
      }
    },
    [commitScore]
  );

  const handlePianoKeyPress = useCallback(
    (midi: number) => {
      pianoAudioEngine.previewNote(midi, 0.85, 0.76);
      if (!stepInputEnabled) return;

      const currentScore = scoreRef.current;
      const beatsPerMeasure = getBeatsPerMeasure(currentScore.timeSignature);
      const { pitch, accidental, clef } = midiToPitchAndAccidental(
        midi,
        currentScore.keySignature
      );

      let targetMeasure = Math.min(
        selectedMeasureIndex,
        currentScore.measures.length - 1
      );
      let beat = stepInputBeat;
      if (beat >= beatsPerMeasure - 0.01) {
        targetMeasure = Math.min(currentScore.measures.length - 1, targetMeasure + 1);
        beat = 0;
      }

      const { score: nextScore, noteId } = addNoteToMeasure(
        currentScore,
        targetMeasure,
        {
          clef,
          beat,
          duration: activeDuration,
          dotted: activeDotted,
          isRest: false,
          pitch,
          accidental,
          articulation: activeArticulation,
        }
      );
      commitScore(nextScore);
      setSelectedNoteId(noteId);

      const stepDur = getNoteBeats(activeDuration, activeDotted);
      const nextBeat = beat + stepDur;
      if (nextBeat >= beatsPerMeasure - 0.01) {
        const nextM = Math.min(nextScore.measures.length - 1, targetMeasure + 1);
        setSelectedMeasureIndex(nextM);
        setStepInputBeat(0);
      } else {
        setSelectedMeasureIndex(targetMeasure);
        setStepInputBeat(nextBeat);
      }
    },
    [
      activeArticulation,
      activeDotted,
      activeDuration,
      commitScore,
      selectedMeasureIndex,
      stepInputBeat,
      stepInputEnabled,
    ]
  );

  // Global keyboard shortcuts for fast composition + Ctrl+S save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveCurrentSketch();
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
        return;
      }

      if (e.key === '1') handleSelectDurationFromPalette('whole');
      else if (e.key === '2') handleSelectDurationFromPalette('half');
      else if (e.key === '3') handleSelectDurationFromPalette('quarter');
      else if (e.key === '4') handleSelectDurationFromPalette('eighth');
      else if (e.key === '5') handleSelectDurationFromPalette('sixteenth');
      else if (e.key === '.') handleToggleDottedFromPalette();
      else if (e.key.toLowerCase() === 't' && selectedNoteId) {
        e.preventDefault();
        handleToggleTie(selectedNoteId);
      } else if (e.key.toLowerCase() === 's' && selectedNoteId) {
        e.preventDefault();
        if (e.shiftKey) {
          const activeSlur = findSlurForNote(scoreRef.current, selectedNoteId);
          if (activeSlur) {
            handleExtendSlur(activeSlur.id, 1);
          } else {
            handleToggleSlur(selectedNoteId);
          }
        } else {
          handleToggleSlur(selectedNoteId);
        }
      } else if (e.key === 'Escape') {
        if (slurPickSourceId) {
          setSlurPickSourceId(null);
        } else {
          setSelectedNoteId(null);
        }
      } else if (e.key.toLowerCase() === 'n') setActiveTool('note');
      else if (e.key.toLowerCase() === 'v') setActiveTool('select');
      else if (e.key.toLowerCase() === 'r') setActiveTool('rest');
      else if (e.key.toLowerCase() === 'e') setActiveTool('erase');
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNoteId) {
        e.preventDefault();
        handleDeleteNote(selectedNoteId);
      } else if (e.key === 'ArrowUp' && selectedNoteId) {
        e.preventDefault();
        handleTransposeNote(selectedNoteId, e.shiftKey ? 7 : 1);
      } else if (e.key === 'ArrowDown' && selectedNoteId) {
        e.preventDefault();
        handleTransposeNote(selectedNoteId, e.shiftKey ? -7 : -1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleDeleteNote,
    handleExtendSlur,
    handleRedo,
    handleSaveCurrentSketch,
    handleSelectDurationFromPalette,
    handleToggleDottedFromPalette,
    handleTogglePlay,
    handleToggleSlur,
    handleToggleTie,
    handleTransposeNote,
    handleUndo,
    selectedNoteId,
    slurPickSourceId,
  ]);

  const selectedNote = useMemo(
    () => (selectedNoteId ? findNoteById(score, selectedNoteId) : null),
    [score, selectedNoteId]
  );

  const selectedNoteSlur = useMemo(
    () => (selectedNoteId ? findSlurForNote(score, selectedNoteId) : null),
    [score, selectedNoteId]
  );

  const clampedMeasureIndex = Math.min(
    selectedMeasureIndex,
    Math.max(0, score.measures.length - 1)
  );
  const currentMeasure = score.measures[clampedMeasureIndex];

  const openGuideTopic = (topic: GuideTopicId) => {
    setActiveInfoTab('guide');
    setActiveGuideTopic(topic);
    setMobilePane('info');
  };

  return (
    <div
      className="h-screen w-full flex flex-col bg-[#F2F3F5] text-[#18181B] overflow-hidden"
      data-playback-state={playback.isPlaying ? 'playing' : 'stopped'}
    >
      {/* Top Studio Transport & Sketch Switcher Bar */}
      <TopBar
        scoreTitle={score.title}
        sketchCount={library.sketches.length}
        hasUnsavedChanges={hasUnsavedChanges}
        tempo={score.tempo}
        isPlaying={playback.isPlaying}
        loopEnabled={loopEnabled}
        metronomeEnabled={metronomeEnabled}
        volume={volume}
        measureNumber={playback.measureIndex + 1}
        beatNumber={Math.floor(playback.beatInMeasure) + 1}
        elapsedSeconds={playback.elapsedSeconds}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        showKeyboard={showKeyboard}
        onOpenSketches={() => setShowSketchLibrary(true)}
        onSaveSketch={handleSaveCurrentSketch}
        onNewSketch={handleCreateNewBlankSketch}
        onTogglePlay={handleTogglePlay}
        onStop={handleStop}
        onToggleLoop={() => setLoopEnabled((v) => !v)}
        onToggleMetronome={() => setMetronomeEnabled((v) => !v)}
        onTempoChange={(bpm) => commitScore({ ...score, tempo: bpm })}
        onVolumeChange={setVolume}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleKeyboard={() => setShowKeyboard((v) => !v)}
        onOpenRecord={() => {
          handleStop();
          setShowRecordModal(true);
        }}
        onOpenExport={() => setShowExportModal(true)}
      />

      {/* Mobile / Narrow Viewport Pane Switcher */}
      <nav
        aria-label="Workspace sections"
        className="no-print lg:hidden grid grid-cols-3 bg-[#FAFAFA] border-b border-[#E4E4E7] shrink-0"
      >
        {(
          [
            { id: 'sheet', label: 'Sheet Music' },
            { id: 'palette', label: 'Palette' },
            { id: 'info', label: 'Info Tabs' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMobilePane(item.id)}
            className={`h-10 text-[12px] font-medium border-b-2 transition-colors ${
              mobilePane === item.id
                ? 'border-[#18181B] text-[#111214] bg-white'
                : 'border-transparent text-[#52525B]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main 3-Pane Studio Workspace */}
      <main className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Notation & Octave Register Palette */}
        <div
          className={`${
            mobilePane === 'palette' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-auto min-h-0`}
        >
          <NotationPalette
            activeTool={activeTool}
            activeDuration={activeDuration}
            activeDotted={activeDotted}
            activeAccidental={activeAccidental}
            activeArticulation={activeArticulation}
            activeOctaveShift={activeOctaveShift}
            hasSelectedNote={Boolean(selectedNote)}
            selectedNoteDuration={selectedNote?.note.duration}
            selectedNoteDotted={selectedNote?.note.dotted}
            selectedNoteTied={Boolean(selectedNote?.note.tiedToNext)}
            selectedNoteSlurred={Boolean(selectedNoteSlur)}
            selectedNoteIsRest={Boolean(selectedNote?.note.isRest)}
            selectedMeasureIndex={clampedMeasureIndex}
            selectedMeasureDynamic={currentMeasure?.dynamic}
            selectedMeasurePedal={currentMeasure?.pedal}
            onSelectTool={setActiveTool}
            onSelectDuration={handleSelectDurationFromPalette}
            onToggleDotted={handleToggleDottedFromPalette}
            onToggleTie={() => {
              if (selectedNoteId) handleToggleTie(selectedNoteId);
            }}
            onToggleSlur={() => {
              if (selectedNoteId) handleToggleSlur(selectedNoteId);
            }}
            onSelectAccidental={setActiveAccidental}
            onSelectArticulation={setActiveArticulation}
            onSelectOctaveShift={setActiveOctaveShift}
            onSetMeasureDynamic={(dyn) =>
              commitScore(
                updateMeasureMeta(score, clampedMeasureIndex, { dynamic: dyn })
              )
            }
            onToggleMeasurePedal={() =>
              commitScore(
                updateMeasureMeta(score, clampedMeasureIndex, {
                  pedal: !currentMeasure?.pedal,
                })
              )
            }
            onStartPaletteDrag={setPaletteDragPayload}
            onEndPaletteDrag={() => setPaletteDragPayload(null)}
            onOpenGuideTopic={openGuideTopic}
          />
        </div>

        {/* Center Engraved Grand Staff + Bottom Full 88-Key Piano Keyboard */}
        <div
          className={`${
            mobilePane === 'sheet' ? 'flex' : 'hidden'
          } lg:flex flex-1 flex-col min-w-0 min-h-0`}
        >
          <GrandStaffCanvas
            score={score}
            activeTool={activeTool}
            activeDuration={activeDuration}
            activeDotted={activeDotted}
            activeAccidental={activeAccidental}
            activeArticulation={activeArticulation}
            activeOctaveShift={activeOctaveShift}
            selectedNoteId={selectedNoteId}
            selectedMeasureIndex={clampedMeasureIndex}
            isPlaying={playback.isPlaying}
            playheadBeat={playback.currentBeat}
            activeNoteIds={playback.activeNoteIds}
            paletteDragPayload={paletteDragPayload}
            slurPickSourceId={slurPickSourceId}
            onSelectNote={(noteId, mIdx) => {
              setSelectedNoteId(noteId);
              setSlurPickSourceId(null);
              if (mIdx !== undefined) setSelectedMeasureIndex(mIdx);
              if (noteId) setActiveInfoTab('properties');
            }}
            onSelectMeasure={(mIdx) => {
              setSelectedMeasureIndex(mIdx);
              setStepInputBeat(0);
            }}
            onPlaceNote={handlePlaceNote}
            onMoveNote={handleMoveNote}
            onChangeNoteDuration={handleChangeNoteDuration}
            onToggleTie={handleToggleTie}
            onToggleSlur={handleToggleSlur}
            onExtendSlur={handleExtendSlur}
            onCompleteSlurPick={handleCompleteSlurPick}
            onCancelSlurPick={() => setSlurPickSourceId(null)}
            onDeleteNote={handleDeleteNote}
            onPreviewPitch={(midi) => pianoAudioEngine.previewNote(midi, 0.72, 0.72)}
            onSelectSection={(sec) => {
              setSelectedSectionId(sec.id);
              setSelectedMeasureIndex(Math.max(0, sec.startMeasure - 1));
              setActiveInfoTab('sections');
              setMobilePane('info');
            }}
            onAddMeasure={() => commitScore(addMeasureToScore(score))}
            onEditTitleClick={() => {
              setActiveInfoTab('score');
              setMobilePane('info');
            }}
          />

          {showKeyboard && (
            <PianoKeyboard
              activeMidiNotes={playback.activeMidiNotes}
              stepInputEnabled={stepInputEnabled}
              selectedMeasureIndex={clampedMeasureIndex}
              onToggleStepInput={() => setStepInputEnabled((v) => !v)}
              onPressKey={handlePianoKeyPress}
              onHide={() => setShowKeyboard(false)}
              onOpenGuide={openGuideTopic}
            />
          )}
        </div>

        {/* Right Section Information Tabs & Inspector */}
        <div
          className={`${
            mobilePane === 'info' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-auto min-h-0`}
        >
          <InfoInspectorPanel
            score={score}
            activeTab={activeInfoTab}
            activeGuideTopic={activeGuideTopic}
            selectedNote={selectedNote}
            selectedMeasureIndex={clampedMeasureIndex}
            selectedSectionId={selectedSectionId}
            slurPickActive={Boolean(slurPickSourceId)}
            onChangeTab={setActiveInfoTab}
            onChangeGuideTopic={setActiveGuideTopic}
            onUpdateNote={handleUpdateNote}
            onChangeNoteDuration={handleChangeNoteDuration}
            onToggleTie={handleToggleTie}
            onToggleSlur={handleToggleSlur}
            onExtendSlur={handleExtendSlur}
            onSetSlurPlacement={handleSetSlurPlacement}
            onRemoveSlur={handleRemoveSlur}
            onStartSlurPick={(noteId) => setSlurPickSourceId(noteId)}
            onCancelSlurPick={() => setSlurPickSourceId(null)}
            onTransposeNote={handleTransposeNote}
            onDeleteNote={handleDeleteNote}
            onUpdateMeasure={(mIdx, patch) =>
              commitScore(updateMeasureMeta(score, mIdx, patch))
            }
            onClearMeasure={(mIdx) => {
              commitScore(clearMeasureNotes(score, mIdx));
              setSelectedNoteId(null);
            }}
            onRemoveMeasure={(mIdx) => {
              const next = removeMeasureFromScore(score, mIdx);
              commitScore(next);
              setSelectedNoteId(null);
              setSelectedMeasureIndex(
                Math.max(0, Math.min(mIdx, next.measures.length - 1))
              );
            }}
            onAddMeasureAfter={(mIdx) => {
              commitScore(addMeasureToScore(score, mIdx));
              setSelectedMeasureIndex(mIdx + 1);
            }}
            onAddSection={(sec) => commitScore(addSectionToScore(score, sec))}
            onUpdateSection={(id, patch) =>
              commitScore(updateSectionInScore(score, id, patch))
            }
            onRemoveSection={(id) => {
              commitScore(removeSectionFromScore(score, id));
              if (selectedSectionId === id) setSelectedSectionId(null);
            }}
            onPlaySection={handlePlaySection}
            onSelectSectionId={(id) => {
              setSelectedSectionId(id);
              const found = score.sections.find((s) => s.id === id);
              if (found) setSelectedMeasureIndex(Math.max(0, found.startMeasure - 1));
            }}
            onUpdateScoreMeta={(patch) => commitScore({ ...score, ...patch })}
            onLoadTemplate={handleCreateFromTemplate}
            onAuditionChord={(midiNotes) => pianoAudioEngine.previewChord(midiNotes)}
          />
        </div>
      </main>

      {showSketchLibrary && (
        <SketchLibraryDrawer
          sketches={library.sketches}
          activeSketchId={score.id}
          hasUnsavedChanges={hasUnsavedChanges}
          onSaveCurrent={handleSaveCurrentSketch}
          onCreateBlank={handleCreateNewBlankSketch}
          onCreateFromTemplate={handleCreateFromTemplate}
          onSelectSketch={handleSelectSketch}
          onDuplicateSketch={handleDuplicateSketch}
          onDeleteSketch={handleDeleteSketch}
          onClose={() => setShowSketchLibrary(false)}
        />
      )}

      {showExportModal && (
        <ExportModal
          score={score}
          onImportScore={(imported) => {
            handleStop();
            const withId: ScoreDocument = {
              ...imported,
              id: createId('sketch'),
            };
            const { library: nextLib, newScore } = createNewSketchInLibrary(
              libraryRef.current,
              scoreRef.current,
              withId
            );
            setLibrary(nextLib);
            persistLibraryToStorage(nextLib);
            setScore(newScore);
            setHasUnsavedChanges(false);
            resetEditorCursors();
          }}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {showRecordModal && (
        <MicRecordModal
          score={score}
          onApplyTranscription={(result: TranscriptionResult) => {
            handleStop();
            commitScore(result.score);
            setSelectedNoteId(null);
            setSelectedMeasureIndex(result.firstAddedMeasureIndex);
            setMobilePane('sheet');
          }}
          onClose={() => setShowRecordModal(false)}
        />
      )}
    </div>
  );
}
