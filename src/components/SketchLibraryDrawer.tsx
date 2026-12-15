import React from 'react';
import { Copy, FilePlus2, FolderOpen, Save, Trash2, X } from 'lucide-react';
import { countTotalNotes } from '../music/scoreOperations';
import { SCORE_TEMPLATES } from '../music/templates';
import { KEY_SIGNATURES } from '../music/theory';
import type { SavedSketch } from '../music/types';

interface SketchLibraryDrawerProps {
  sketches: SavedSketch[];
  activeSketchId: string;
  hasUnsavedChanges: boolean;
  onSaveCurrent: () => void;
  onCreateBlank: () => void;
  onCreateFromTemplate: (templateId: string) => void;
  onSelectSketch: (sketchId: string) => void;
  onDuplicateSketch: (sketchId: string) => void;
  onDeleteSketch: (sketchId: string) => void;
  onClose: () => void;
}

function formatSavedTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return 'Saved';
  }
}

export function SketchLibraryDrawer({
  sketches,
  activeSketchId,
  hasUnsavedChanges,
  onSaveCurrent,
  onCreateBlank,
  onCreateFromTemplate,
  onSelectSketch,
  onDuplicateSketch,
  onDeleteSketch,
  onClose,
}: SketchLibraryDrawerProps) {
  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/40 flex justify-start"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sketch-library-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[400px] h-full bg-[#FAFAFA] border-r border-[#D4D4D8] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        data-testid="sketch-library-drawer"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-white border-b border-[#E4E4E7] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-4 h-4 text-[#18181B]" />
            <div>
              <h2
                id="sketch-library-title"
                className="text-[15px] font-semibold text-[#111214]"
              >
                Piano Sketches
              </h2>
              <p className="text-[11.5px] text-[#71717A] tabular-nums">
                {sketches.length} saved {sketches.length === 1 ? 'sketch' : 'sketches'} ·
                Switching saves current work
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sketch library"
            className="h-8 w-8 rounded flex items-center justify-center text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Primary Quick Actions */}
        <div className="px-5 py-3.5 bg-[#F4F4F5] border-b border-[#E4E4E7] grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCreateBlank}
            data-testid="library-new-blank-btn"
            className="h-9 px-3 rounded-md bg-[#18181B] hover:bg-[#27272A] text-white text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>New Blank Sketch</span>
          </button>
          <button
            type="button"
            onClick={onSaveCurrent}
            data-testid="library-save-current-btn"
            className="h-9 px-3 rounded-md bg-white hover:bg-[#EFEFF1] text-[#18181B] border border-[#D4D4D8] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{hasUnsavedChanges ? 'Save Changes' : 'Saved'}</span>
          </button>
        </div>

        {/* Saved Sketches List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="space-y-2.5">
            <h3 className="text-[12px] font-semibold text-[#52525B]">Your Sketches</h3>
            <div className="space-y-2">
              {sketches.map((entry) => {
                const isActive = entry.id === activeSketchId;
                const keyLabel = KEY_SIGNATURES[entry.score.keySignature]?.label ?? 'C Major';
                const notesCount = countTotalNotes(entry.score);
                return (
                  <div
                    key={entry.id}
                    data-testid={`sketch-item-${entry.id}`}
                    className={`rounded-md border transition-colors ${
                      isActive
                        ? 'bg-white border-[#18181B]'
                        : 'bg-white border-[#E4E4E7] hover:border-[#A1A1AA]'
                    }`}
                  >
                    <div className="p-3.5 flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectSketch(entry.id)}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[13.5px] font-semibold text-[#111214] truncate">
                            {entry.score.title || 'Untitled Sketch'}
                          </span>
                          {isActive && (
                            <span className="text-[10.5px] font-mono text-[#52525B] shrink-0">
                              Open
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-[11.5px] text-[#71717A] tabular-nums">
                          {keyLabel} · {entry.score.timeSignature.numerator}/
                          {entry.score.timeSignature.denominator} · {entry.score.measures.length} bars ·{' '}
                          {notesCount} notes
                        </div>
                        <div className="mt-1 text-[11px] text-[#A1A1AA]">
                          Updated {formatSavedTime(entry.updatedAt)}
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onDuplicateSketch(entry.id)}
                          aria-label={`Duplicate ${entry.score.title}`}
                          title="Duplicate sketch"
                          className="h-7 w-7 rounded flex items-center justify-center text-[#71717A] hover:text-[#18181B] hover:bg-[#F4F4F5]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSketch(entry.id)}
                          aria-label={`Delete ${entry.score.title}`}
                          title="Delete sketch"
                          className="h-7 w-7 rounded flex items-center justify-center text-[#71717A] hover:text-[#18181B] hover:bg-[#F4F4F5]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Start New Sketch From Curated Study */}
          <div className="pt-4 border-t border-[#E4E4E7] space-y-2.5">
            <h3 className="text-[12px] font-semibold text-[#52525B]">
              Start New From Template
            </h3>
            <div className="space-y-2">
              {SCORE_TEMPLATES.filter((t) => t.id !== 'blank').map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onCreateFromTemplate(tpl.id)}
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
                  <p className="text-[11px] text-[#71717A] mt-0.5">{tpl.description}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
