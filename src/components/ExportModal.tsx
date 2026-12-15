import React, { useRef, useState } from 'react';
import { Download, FileJson, Music, Printer, Upload, X } from 'lucide-react';
import { encodeScoreToMidi } from '../music/midiExport';
import type { ScoreDocument } from '../music/types';

interface ExportModalProps {
  score: ScoreDocument;
  onImportScore: (imported: ScoreDocument) => void;
  onClose: () => void;
}

export function ExportModal({ score, onImportScore, onClose }: ExportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const safeSlug = (score.title || 'partitura-score')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const handleDownloadMidi = () => {
    const bytes = encodeScoreToMidi(score);
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([buffer], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSlug || 'score'}.mid`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Standard MIDI file (.mid) downloaded.');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(score, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSlug || 'score'}.partitura.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Partitura score archive (.json) downloaded.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ScoreDocument;
        if (
          !parsed ||
          !Array.isArray(parsed.measures) ||
          parsed.measures.length === 0 ||
          !parsed.timeSignature
        ) {
          setStatusMessage('Selected file is not a valid Partitura score.');
          return;
        }
        onImportScore(parsed);
        onClose();
      } catch {
        setStatusMessage('Could not parse JSON score file.');
      }
    };
    reader.readAsText(file);
  };

  const handlePrint = () => {
    onClose();
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-[460px] bg-white border border-[#D4D4D8] rounded-lg shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E4E7] flex items-center justify-between">
          <div>
            <h2
              id="export-modal-title"
              className="text-[15px] font-semibold text-[#111214]"
            >
              Export & Print Score
            </h2>
            <p className="text-[12px] text-[#71717A] mt-0.5">
              {score.title} · {score.measures.length} measures
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="h-8 w-8 rounded flex items-center justify-center text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5">
          <button
            type="button"
            onClick={handleDownloadMidi}
            className="w-full p-3.5 rounded-md border border-[#D4D4D8] bg-[#FAFAFA] hover:border-[#18181B] hover:bg-white flex items-center justify-between text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              <Music className="w-4 h-4 text-[#18181B]" />
              <div>
                <div className="text-[13px] font-semibold text-[#111214]">
                  Standard MIDI File (.mid)
                </div>
                <div className="text-[11.5px] text-[#71717A]">
                  Compatible with DAWs, digital pianos, and notation software
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#52525B]" />
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="w-full p-3.5 rounded-md border border-[#D4D4D8] bg-[#FAFAFA] hover:border-[#18181B] hover:bg-white flex items-center justify-between text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              <Printer className="w-4 h-4 text-[#18181B]" />
              <div>
                <div className="text-[13px] font-semibold text-[#111214]">
                  Print / Save PDF Sheet Music
                </div>
                <div className="text-[11.5px] text-[#71717A]">
                  Clean engraved page layout formatted for print
                </div>
              </div>
            </div>
            <Printer className="w-4 h-4 text-[#52525B]" />
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="w-full p-3.5 rounded-md border border-[#D4D4D8] bg-[#FAFAFA] hover:border-[#18181B] hover:bg-white flex items-center justify-between text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              <FileJson className="w-4 h-4 text-[#18181B]" />
              <div>
                <div className="text-[13px] font-semibold text-[#111214]">
                  Partitura Project (.json)
                </div>
                <div className="text-[11.5px] text-[#71717A]">
                  Preserves sections, rehearsal notes, and full score metadata
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#52525B]" />
          </button>

          <div className="pt-2 border-t border-[#E4E4E7]">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-9 rounded-md border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[12px] font-medium text-[#27272A] flex items-center justify-center gap-2 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Partitura JSON File</span>
            </button>
          </div>

          {statusMessage && (
            <p className="text-[12px] text-[#27272A] bg-[#F4F4F5] border border-[#E4E4E7] rounded px-3 py-2">
              {statusMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
