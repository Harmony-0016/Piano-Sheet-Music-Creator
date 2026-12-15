import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Mic,
  RotateCcw,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import {
  MicPianoRecorder,
  type MicRecordingSnapshot,
} from '../music/micRecorder';
import {
  transcribeRecordedNotesToScore,
  type QuantizeGrid,
  type RecordedNoteEvent,
  type TranscriptionResult,
} from '../music/pianoTranscriber';
import {
  formatPitchLabel,
  formatTimecode,
  getBeatsPerMeasure,
  midiToPitchAndAccidental,
} from '../music/theory';
import type { ScoreDocument } from '../music/types';

interface MicRecordModalProps {
  score: ScoreDocument;
  onApplyTranscription: (result: TranscriptionResult) => void;
  onClose: () => void;
}

export function MicRecordModal({
  score,
  onApplyTranscription,
  onClose,
}: MicRecordModalProps) {
  const recorderRef = useRef<MicPianoRecorder | null>(null);
  if (!recorderRef.current) {
    recorderRef.current = new MicPianoRecorder();
  }

  const [snapshot, setSnapshot] = useState<MicRecordingSnapshot>(() =>
    recorderRef.current!.getSnapshot()
  );
  const [recordedEvents, setRecordedEvents] = useState<RecordedNoteEvent[]>([]);
  const [placementMode, setPlacementMode] = useState<'append' | 'replace'>('append');
  const [quantizeGrid, setQuantizeGrid] = useState<QuantizeGrid>('eighth');
  const [countInBars, setCountInBars] = useState<0 | 1>(1);
  const [sensitivity, setSensitivity] = useState(0.58);

  useEffect(() => {
    const rec = recorderRef.current!;
    rec.setListener((next) => setSnapshot(next));
    return () => {
      rec.setListener(null);
      rec.cancel();
    };
  }, []);

  useEffect(() => {
    recorderRef.current?.setSensitivity(sensitivity);
  }, [sensitivity]);

  const previewTranscription = useMemo<TranscriptionResult | null>(() => {
    if (snapshot.phase !== 'review' || recordedEvents.length === 0) return null;
    return transcribeRecordedNotesToScore(score, recordedEvents, {
      quantizeGrid,
      mode: placementMode,
    });
  }, [snapshot.phase, recordedEvents, score, quantizeGrid, placementMode]);

  const handleStartRecording = async () => {
    setRecordedEvents([]);
    const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
    await recorderRef.current!.start({
      tempo: score.tempo,
      beatsPerMeasure,
      countInBars,
      sensitivity,
    });
  };

  const handleStopRecording = () => {
    const events = recorderRef.current!.stopAndCollect();
    setRecordedEvents(events);
  };

  const handleCancelAndClose = () => {
    recorderRef.current?.cancel();
    onClose();
  };

  const handleApply = () => {
    if (!previewTranscription) return;
    onApplyTranscription(previewTranscription);
    onClose();
  };

  const isLive = snapshot.phase === 'recording' || snapshot.phase === 'countin';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111214]/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Record piano from microphone"
      data-testid="mic-record-modal"
    >
      <div className="w-full max-w-[540px] bg-white border border-[#D4D4D8] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Monochrome Studio Header */}
        <div className="px-5 py-4 bg-[#18181B] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-[#27272A] border border-[#3F3F46] flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold tracking-tight leading-tight">
                Record Piano via Microphone
              </h2>
              <p className="text-[11.5px] text-[#A1A1AA] truncate">
                Recognizes notes, chords, octaves, ties &amp; legato slurs · {score.tempo} BPM ·{' '}
                {score.timeSignature.numerator}/{score.timeSignature.denominator}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancelAndClose}
            aria-label="Close microphone recorder"
            data-testid="mic-close-btn"
            className="w-8 h-8 rounded-md flex items-center justify-center text-[#A1A1AA] hover:text-white hover:bg-[#27272A] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-[#18181B]">
          {/* Configuration Grid (editable before recording & during review) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <span className="block text-[11px] font-medium text-[#52525B] mb-1.5">
                Placement
              </span>
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#F4F4F5] rounded-md border border-[#E4E4E7]">
                {(
                  [
                    { id: 'append', label: 'Append' },
                    { id: 'replace', label: 'Replace' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isLive}
                    onClick={() => setPlacementMode(opt.id)}
                    data-testid={`mic-mode-${opt.id}`}
                    className={`h-7 text-[11.5px] font-medium rounded-[4px] transition-colors disabled:opacity-50 ${
                      placementMode === opt.id
                        ? 'bg-[#18181B] text-white'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-[#52525B] mb-1.5">
                Quantize Grid
              </span>
              <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#F4F4F5] rounded-md border border-[#E4E4E7]">
                {(
                  [
                    { id: 'quarter', label: '1/4' },
                    { id: 'eighth', label: '1/8' },
                    { id: 'sixteenth', label: '1/16' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isLive}
                    onClick={() => setQuantizeGrid(opt.id)}
                    data-testid={`mic-grid-${opt.id}`}
                    className={`h-7 text-[11.5px] font-mono rounded-[4px] transition-colors disabled:opacity-50 ${
                      quantizeGrid === opt.id
                        ? 'bg-[#18181B] text-white'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-[#52525B] mb-1.5">
                Count-In
              </span>
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#F4F4F5] rounded-md border border-[#E4E4E7]">
                {(
                  [
                    { val: 1 as const, label: '1 Bar' },
                    { val: 0 as const, label: 'Off' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    disabled={isLive}
                    onClick={() => setCountInBars(opt.val)}
                    data-testid={`mic-countin-${opt.val}`}
                    className={`h-7 text-[11.5px] font-medium rounded-[4px] transition-colors disabled:opacity-50 ${
                      countInBars === opt.val
                        ? 'bg-[#18181B] text-white'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sensitivity Slider */}
          <div className="flex items-center justify-between gap-4 px-3 py-2.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-lg">
            <label
              htmlFor="mic-sensitivity-slider"
              className="text-[12px] font-medium text-[#3F3F46] whitespace-nowrap"
            >
              Mic Sensitivity
            </label>
            <input
              id="mic-sensitivity-slider"
              type="range"
              min={15}
              max={95}
              value={Math.round(sensitivity * 100)}
              onChange={(e) => setSensitivity(Number(e.target.value) / 100)}
              data-testid="mic-sensitivity-slider"
              className="flex-1 accent-[#18181B] h-1.5 cursor-pointer"
            />
            <span className="font-mono text-[11.5px] text-[#52525B] w-9 text-right tabular-nums">
              {Math.round(sensitivity * 100)}%
            </span>
          </div>

          {/* Phase-Specific Stage */}
          {snapshot.phase === 'idle' && (
            <div className="border border-[#E4E4E7] rounded-lg p-4 bg-[#FAFAFA] space-y-2.5">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#18181B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-[12.5px] font-medium text-[#18181B]">
                    Microphone permission required
                  </p>
                  <p className="text-[12px] text-[#52525B] leading-relaxed">
                    Clicking <strong>Allow Microphone &amp; Record</strong> prompts your browser
                    for microphone access. All pitch, chord, octave, tie, and slur recognition
                    runs privately on your device—no audio is uploaded.
                  </p>
                </div>
              </div>
              <p className="text-[11.5px] text-[#71717A] pl-6">
                Tip: Play an acoustic or digital piano clearly near the microphone. Holding a
                note past a barline creates a tie; connecting consecutive notes smoothly creates
                a phrase slur.
              </p>
            </div>
          )}

          {snapshot.phase === 'requesting' && (
            <div className="border border-[#E4E4E7] rounded-lg p-6 bg-[#FAFAFA] text-center space-y-1.5">
              <p className="text-[13px] font-medium text-[#18181B]">
                Waiting for microphone permission…
              </p>
              <p className="text-[12px] text-[#52525B]">
                Choose <strong>Allow</strong> in your browser prompt to start listening.
              </p>
            </div>
          )}

          {snapshot.phase === 'countin' && (
            <div className="border border-[#18181B] rounded-lg p-6 bg-[#18181B] text-white text-center space-y-1">
              <div className="font-mono text-[32px] font-semibold tabular-nums leading-none">
                {snapshot.countInBeat} / {snapshot.countInTotal}
              </div>
              <p className="text-[12px] text-[#A1A1AA]">
                Count-in at {score.tempo} BPM — get ready to play
              </p>
            </div>
          )}

          {snapshot.phase === 'recording' && (
            <div className="border border-[#18181B] rounded-lg overflow-hidden bg-white">
              {/* Live Strip Header */}
              <div className="px-3.5 py-2.5 bg-[#18181B] text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  <span className="text-[12px] font-medium">Listening to Piano</span>
                </div>
                <div className="font-mono text-[12px] text-[#D4D4D8] tabular-nums">
                  {formatTimecode(snapshot.elapsedSec)} · {snapshot.capturedCount} notes
                </div>
              </div>

              {/* Monochrome Waveform Visualizer */}
              <div className="px-4 py-4 bg-[#FAFAFA] border-b border-[#E4E4E7]">
                <div
                  className="h-14 flex items-center justify-between gap-[3px]"
                  aria-label="Live microphone input waveform"
                >
                  {snapshot.waveform.map((amp, idx) => (
                    <div
                      key={idx}
                      className="flex-1 bg-[#18181B] rounded-full transition-[height] duration-75"
                      style={{ height: `${Math.max(6, Math.round(amp * 100))}%` }}
                    />
                  ))}
                </div>
              </div>

              {/* Live Detected Pitch & Chord Readout */}
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="block text-[10.5px] uppercase tracking-wider text-[#71717A] font-medium">
                    Detected Now
                  </span>
                  <div className="text-[14px] font-semibold text-[#18181B] truncate mt-0.5">
                    {snapshot.liveChordLabel || 'Play a note or chord…'}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {snapshot.liveMidis.map((m) => {
                    const { pitch, accidental } = midiToPitchAndAccidental(
                      m,
                      score.keySignature
                    );
                    return (
                      <span
                        key={m}
                        className="px-2 py-0.5 rounded bg-[#F4F4F5] border border-[#D4D4D8] font-mono text-[11.5px] text-[#18181B]"
                      >
                        {formatPitchLabel(pitch, accidental)}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {snapshot.phase === 'review' && (
            <div
              className="border border-[#E4E4E7] rounded-lg p-4 bg-[#FAFAFA] space-y-3"
              data-testid="mic-review-summary"
            >
              {previewTranscription && previewTranscription.summary.noteCount > 0 ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-[#18181B]">
                      Transcription Ready
                    </span>
                    <span className="font-mono text-[11.5px] text-[#52525B]">
                      Range {previewTranscription.summary.octaveRangeLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {[
                      { label: 'Notes', value: previewTranscription.summary.noteCount },
                      { label: 'Chords', value: previewTranscription.summary.chordCount },
                      { label: 'Ties', value: previewTranscription.summary.tieCount },
                      { label: 'Slurs', value: previewTranscription.summary.slurCount },
                      { label: 'Bars', value: previewTranscription.summary.measuresAdded },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="bg-white border border-[#E4E4E7] rounded-md py-2 px-2 text-center"
                      >
                        <div className="font-mono text-[15px] font-semibold text-[#18181B] tabular-nums">
                          {stat.value}
                        </div>
                        <div className="text-[10.5px] text-[#71717A]">{stat.label}</div>
                      </div>
                    ))}
                  </div>

                  <p className="text-[11.5px] text-[#52525B]">
                    Adjust <strong>Quantize Grid</strong> or <strong>Placement</strong> above to
                    refine before adding to the Grand Staff.
                  </p>
                </>
              ) : (
                <div className="text-center py-2 space-y-1">
                  <p className="text-[13px] font-medium text-[#18181B]">
                    No piano notes were detected
                  </p>
                  <p className="text-[12px] text-[#52525B]">
                    Try raising <strong>Mic Sensitivity</strong> and playing closer to the
                    microphone.
                  </p>
                </div>
              )}
            </div>
          )}

          {snapshot.phase === 'error' && (
            <div
              className="border border-[#D4D4D8] rounded-lg p-4 bg-[#FAFAFA] flex items-start gap-2.5"
              data-testid="mic-error-banner"
            >
              <AlertCircle className="w-4 h-4 text-[#18181B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-[12.5px] font-semibold text-[#18181B]">
                  Microphone Unavailable
                </p>
                <p className="text-[12px] text-[#52525B] leading-relaxed">
                  {snapshot.errorMessage}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#FAFAFA] border-t border-[#E4E4E7] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCancelAndClose}
            className="h-9 px-3.5 rounded-md border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[12.5px] font-medium text-[#3F3F46] transition-colors"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {(snapshot.phase === 'idle' || snapshot.phase === 'error') && (
              <button
                type="button"
                onClick={handleStartRecording}
                data-testid="mic-start-btn"
                className="h-9 px-4 rounded-md bg-[#18181B] hover:bg-[#27272A] text-white text-[12.5px] font-medium flex items-center gap-2 transition-colors"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>
                  {snapshot.phase === 'error' ? 'Try Again' : 'Allow Microphone & Record'}
                </span>
              </button>
            )}

            {isLive && (
              <button
                type="button"
                onClick={handleStopRecording}
                data-testid="mic-stop-btn"
                className="h-9 px-4 rounded-md bg-[#18181B] hover:bg-[#27272A] text-white text-[12.5px] font-medium flex items-center gap-2 transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop &amp; Transcribe</span>
              </button>
            )}

            {snapshot.phase === 'review' && (
              <>
                <button
                  type="button"
                  onClick={handleStartRecording}
                  data-testid="mic-retry-btn"
                  className="h-9 px-3.5 rounded-md border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[12.5px] font-medium text-[#18181B] flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Record Again</span>
                </button>
                <button
                  type="button"
                  disabled={!previewTranscription || previewTranscription.summary.noteCount === 0}
                  onClick={handleApply}
                  data-testid="mic-apply-btn"
                  className="h-9 px-4 rounded-md bg-[#18181B] hover:bg-[#27272A] disabled:opacity-40 text-white text-[12.5px] font-medium flex items-center gap-1.5 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply to Score</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
