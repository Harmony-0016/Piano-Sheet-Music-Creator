import React from 'react';
import {
  Check,
  ChevronDown,
  Download,
  FilePlus2,
  Mic,
  Pause,
  Piano,
  Play,
  Redo2,
  Repeat,
  Save,
  Square,
  Timer,
  Undo2,
  Volume2,
} from 'lucide-react';
import { formatTimecode } from '../music/theory';

interface TopBarProps {
  scoreTitle: string;
  sketchCount: number;
  hasUnsavedChanges: boolean;
  tempo: number;
  isPlaying: boolean;
  loopEnabled: boolean;
  metronomeEnabled: boolean;
  volume: number;
  measureNumber: number;
  beatNumber: number;
  elapsedSeconds: number;
  canUndo: boolean;
  canRedo: boolean;
  showKeyboard: boolean;
  onOpenSketches: () => void;
  onSaveSketch: () => void;
  onNewSketch: () => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onToggleLoop: () => void;
  onToggleMetronome: () => void;
  onTempoChange: (bpm: number) => void;
  onVolumeChange: (vol: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleKeyboard: () => void;
  onOpenRecord: () => void;
  onOpenExport: () => void;
}

export function TopBar({
  scoreTitle,
  sketchCount,
  hasUnsavedChanges,
  tempo,
  isPlaying,
  loopEnabled,
  metronomeEnabled,
  volume,
  measureNumber,
  beatNumber,
  elapsedSeconds,
  canUndo,
  canRedo,
  showKeyboard,
  onOpenSketches,
  onSaveSketch,
  onNewSketch,
  onTogglePlay,
  onStop,
  onToggleLoop,
  onToggleMetronome,
  onTempoChange,
  onVolumeChange,
  onUndo,
  onRedo,
  onToggleKeyboard,
  onOpenRecord,
  onOpenExport,
}: TopBarProps) {
  return (
    <header className="no-print h-14 bg-[#18181B] text-[#FAFAFA] border-b border-[#27272A] px-3 sm:px-4 lg:px-5 flex items-center justify-between gap-3 shrink-0">
      {/* Zone 1: Brand Wordmark + Sketch Switcher + Save & New Sketch */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <span className="font-serif text-[21px] font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
          Partitura
        </span>

        <span className="hidden sm:inline text-[#3F3F46]" aria-hidden="true">
          /
        </span>

        <button
          type="button"
          onClick={onOpenSketches}
          data-testid="sketch-switcher-btn"
          aria-label={`Open sketch library (${sketchCount} sketches)`}
          title="Switch, manage, or create sketches"
          className="h-8 px-2.5 rounded-md bg-[#27272A] hover:bg-[#3F3F46] border border-[#3F3F46] text-[12px] text-[#FAFAFA] flex items-center gap-1.5 transition-colors max-w-[165px] sm:max-w-[200px]"
        >
          <span className="truncate font-medium">{scoreTitle || 'Untitled Sketch'}</span>
          <span className="hidden md:inline font-mono text-[10.5px] text-[#A1A1AA] tabular-nums shrink-0">
            ({sketchCount})
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
        </button>

        <button
          type="button"
          onClick={onSaveSketch}
          data-testid="save-sketch-btn"
          aria-label={hasUnsavedChanges ? 'Save current sketch' : 'Sketch saved'}
          title="Save sketch (Ctrl+S)"
          className={`hidden md:flex h-8 px-2.5 rounded-md border text-[12px] font-medium items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            hasUnsavedChanges
              ? 'bg-[#27272A] border-[#71717A] text-white hover:bg-[#3F3F46]'
              : 'bg-transparent border-[#27272A] text-[#A1A1AA] hover:text-white hover:border-[#3F3F46]'
          }`}
        >
          {hasUnsavedChanges ? (
            <>
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </>
          ) : (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Saved</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onNewSketch}
          data-testid="new-sketch-btn"
          aria-label="Save current and create a new blank sketch"
          title="Save current and start a new blank sketch"
          className="hidden sm:flex h-8 px-2.5 rounded-md bg-transparent border border-[#3F3F46] text-[#D4D4D8] hover:bg-[#27272A] hover:text-white text-[12px] font-medium items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">New</span>
        </button>
      </div>

      {/* Zone 2: Playback Transport & Tempo Console */}
      <div
        className="flex items-center gap-2"
        role="group"
        aria-label="Playback transport controls"
      >
        <div className="flex items-center bg-[#27272A] rounded-md p-0.5 border border-[#3F3F46]">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause playback' : 'Play score'}
            data-testid="play-toggle-btn"
            className="h-8 px-3 rounded-[4px] flex items-center gap-1.5 text-[12px] font-medium bg-white text-[#111214] hover:bg-[#E4E4E7] transition-colors whitespace-nowrap shrink-0"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop and return to beginning"
            data-testid="stop-btn"
            className="h-8 w-8 rounded-[4px] flex items-center justify-center text-[#D4D4D8] hover:text-white hover:bg-[#3F3F46] transition-colors shrink-0"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
          <button
            type="button"
            onClick={onOpenRecord}
            aria-label="Record piano via microphone"
            title="Record live piano audio from microphone"
            data-testid="open-record-btn"
            className="h-8 px-2.5 rounded-[4px] flex items-center gap-1.5 text-[12px] font-medium text-[#E4E4E7] hover:text-white hover:bg-[#3F3F46] border-l border-[#3F3F46] ml-0.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Mic className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Record</span>
          </button>
        </div>

        {/* Timecode & Measure:Beat Readout */}
        <div
          className="hidden xl:flex items-center gap-2 px-2.5 h-9 bg-[#111214] border border-[#27272A] rounded-md font-mono text-[12px] text-[#E4E4E7] tabular-nums whitespace-nowrap shrink-0"
          data-testid="transport-readout"
          aria-label="Current playback position"
        >
          <span>
            M{String(measureNumber).padStart(2, '0')}:{beatNumber.toFixed(0).padStart(2, '0')}
          </span>
          <span className="text-[#52525B]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#A1A1AA]">{formatTimecode(elapsedSeconds)}</span>
        </div>

        {/* Tempo BPM Stepper */}
        <div className="hidden md:flex items-center h-9 bg-[#27272A] border border-[#3F3F46] rounded-md px-1 gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onTempoChange(Math.max(40, tempo - 4))}
            aria-label="Decrease tempo"
            className="w-6 h-6 rounded flex items-center justify-center text-[#D4D4D8] hover:bg-[#3F3F46] hover:text-white text-[13px]"
          >
            −
          </button>
          <label className="flex items-center gap-1 text-[12px] font-mono text-[#FAFAFA] tabular-nums px-1">
            <span className="sr-only">Tempo BPM</span>
            <input
              type="number"
              min={40}
              max={220}
              value={tempo}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isNaN(val)) {
                  onTempoChange(Math.max(40, Math.min(220, val)));
                }
              }}
              aria-label="Tempo in beats per minute"
              className="w-9 bg-transparent text-center text-[#FAFAFA] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-[#A1A1AA] text-[10.5px]">BPM</span>
          </label>
          <button
            type="button"
            onClick={() => onTempoChange(Math.min(220, tempo + 4))}
            aria-label="Increase tempo"
            className="w-6 h-6 rounded flex items-center justify-center text-[#D4D4D8] hover:bg-[#3F3F46] hover:text-white text-[13px]"
          >
            +
          </button>
        </div>

        {/* Loop & Metronome Toggles */}
        <div className="hidden lg:flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleLoop}
            aria-pressed={loopEnabled}
            aria-label="Toggle playback loop"
            title="Loop playback"
            className={`h-9 px-2 rounded-md border text-[12px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              loopEnabled
                ? 'bg-[#3F3F46] border-[#71717A] text-white'
                : 'bg-transparent border-[#27272A] text-[#A1A1AA] hover:text-white hover:border-[#3F3F46]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Loop</span>
          </button>

          <button
            type="button"
            onClick={onToggleMetronome}
            aria-pressed={metronomeEnabled}
            aria-label="Toggle metronome click"
            title="Metronome click track"
            className={`h-9 px-2 rounded-md border text-[12px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              metronomeEnabled
                ? 'bg-[#3F3F46] border-[#71717A] text-white'
                : 'bg-transparent border-[#27272A] text-[#A1A1AA] hover:text-white hover:border-[#3F3F46]'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Click</span>
          </button>
        </div>

        {/* Master Volume */}
        <div className="hidden 2xl:flex items-center gap-1.5 pl-1">
          <Volume2 className="w-3.5 h-3.5 text-[#A1A1AA]" aria-hidden="true" />
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(volume * 100)}
            onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
            aria-label="Master piano volume"
            className="w-16 accent-[#D4D4D8] cursor-pointer h-1"
          />
        </div>
      </div>

      {/* Zone 3: History, Keyboard Toggle & Export Action */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Undo last edit"
          title="Undo (Ctrl+Z)"
          className="h-9 w-8 rounded-md flex items-center justify-center text-[#D4D4D8] hover:bg-[#27272A] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Redo edit"
          title="Redo (Ctrl+Shift+Z)"
          className="h-9 w-8 rounded-md flex items-center justify-center text-[#D4D4D8] hover:bg-[#27272A] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleKeyboard}
          aria-pressed={showKeyboard}
          aria-label="Toggle piano keyboard"
          title="Show or hide 88-key piano keyboard"
          className={`hidden sm:flex h-9 px-2.5 rounded-md border text-[12px] items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            showKeyboard
              ? 'bg-[#27272A] border-[#52525B] text-white'
              : 'bg-transparent border-[#27272A] text-[#A1A1AA] hover:text-white hover:border-[#3F3F46]'
          }`}
        >
          <Piano className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">88 Keys</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="h-9 px-3 rounded-md bg-white text-[#111214] hover:bg-[#E4E4E7] text-[12px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Export</span>
        </button>
      </div>
    </header>
  );
}
