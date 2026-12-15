import { createId } from './scoreOperations';
import { createBlankGrandStaff, createPreludeInCMajor } from './templates';
import type { SavedSketch, ScoreDocument } from './types';

export const LIBRARY_STORAGE_KEY = 'partitura_sketch_library_v1';
export const LEGACY_SCORE_KEY = 'partitura_piano_score_v1';

export interface SketchLibraryState {
  sketches: SavedSketch[];
  activeSketchId: string;
}

export function cloneScore(score: ScoreDocument): ScoreDocument {
  return JSON.parse(JSON.stringify(score)) as ScoreDocument;
}

export function createInitialLibrary(): SketchLibraryState {
  const prelude = createPreludeInCMajor();
  const sketch: SavedSketch = {
    id: prelude.id,
    score: prelude,
    updatedAt: Date.now(),
  };
  return {
    sketches: [sketch],
    activeSketchId: sketch.id,
  };
}

export function saveScoreIntoLibrary(
  library: SketchLibraryState,
  score: ScoreDocument,
  now = Date.now()
): SketchLibraryState {
  const snapshot = cloneScore(score);
  const exists = library.sketches.some((s) => s.id === snapshot.id);
  const sketches = exists
    ? library.sketches.map((s) =>
        s.id === snapshot.id ? { ...s, score: snapshot, updatedAt: now } : s
      )
    : [{ id: snapshot.id, score: snapshot, updatedAt: now }, ...library.sketches];

  // Keep most recently updated sketches ordered cleanly
  const sorted = [...sketches].sort((a, b) => b.updatedAt - a.updatedAt);

  return {
    sketches: sorted,
    activeSketchId: snapshot.id,
  };
}

export function createNewSketchInLibrary(
  library: SketchLibraryState,
  currentScoreToSave: ScoreDocument,
  templateScore?: ScoreDocument,
  now = Date.now()
): { library: SketchLibraryState; newScore: ScoreDocument } {
  // Always save the current sketch first so no work is lost
  const savedCurrent = saveScoreIntoLibrary(library, currentScoreToSave, now - 1);

  const base = templateScore ? cloneScore(templateScore) : createBlankGrandStaff();
  const existingUntitledCount = savedCurrent.sketches.filter((s) =>
    s.score.title.startsWith('Untitled Sketch')
  ).length;

  const newId = createId('sketch');
  const newScore: ScoreDocument = {
    ...base,
    id: newId,
    title: templateScore
      ? base.title
      : existingUntitledCount === 0
        ? 'Untitled Sketch'
        : `Untitled Sketch ${existingUntitledCount + 1}`,
  };

  const nextLib = saveScoreIntoLibrary(savedCurrent, newScore, now);
  return { library: nextLib, newScore };
}

export function duplicateSketchInLibrary(
  library: SketchLibraryState,
  sourceSketchId: string,
  currentScoreToSave: ScoreDocument,
  now = Date.now()
): { library: SketchLibraryState; duplicatedScore: ScoreDocument } | null {
  const savedCurrent = saveScoreIntoLibrary(library, currentScoreToSave, now - 1);
  const source = savedCurrent.sketches.find((s) => s.id === sourceSketchId);
  if (!source) return null;

  const copyId = createId('sketch');
  const duplicatedScore: ScoreDocument = {
    ...cloneScore(source.score),
    id: copyId,
    title: `${source.score.title} (Copy)`,
  };
  const nextLib = saveScoreIntoLibrary(savedCurrent, duplicatedScore, now);
  return { library: nextLib, duplicatedScore };
}

export function deleteSketchFromLibrary(
  library: SketchLibraryState,
  sketchId: string
): { library: SketchLibraryState; activeScore: ScoreDocument } {
  const remaining = library.sketches.filter((s) => s.id !== sketchId);
  if (remaining.length === 0) {
    const fresh = createBlankGrandStaff();
    fresh.id = createId('sketch');
    fresh.title = 'Untitled Sketch';
    const entry: SavedSketch = { id: fresh.id, score: fresh, updatedAt: Date.now() };
    return {
      library: { sketches: [entry], activeSketchId: entry.id },
      activeScore: cloneScore(fresh),
    };
  }

  const nextActiveId =
    library.activeSketchId === sketchId ? remaining[0].id : library.activeSketchId;
  const activeEntry =
    remaining.find((s) => s.id === nextActiveId) ?? remaining[0];

  return {
    library: {
      sketches: remaining,
      activeSketchId: activeEntry.id,
    },
    activeScore: cloneScore(activeEntry.score),
  };
}

export function loadLibraryFromStorage(): SketchLibraryState {
  if (typeof window === 'undefined') return createInitialLibrary();
  try {
    const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SketchLibraryState;
      if (
        parsed &&
        Array.isArray(parsed.sketches) &&
        parsed.sketches.length > 0 &&
        parsed.sketches[0].score?.measures
      ) {
        return parsed;
      }
    }

    // Migrate single legacy score if present
    const legacyRaw = window.localStorage.getItem(LEGACY_SCORE_KEY);
    if (legacyRaw) {
      const legacyScore = JSON.parse(legacyRaw) as ScoreDocument;
      if (legacyScore && Array.isArray(legacyScore.measures) && legacyScore.measures.length > 0) {
        const id = legacyScore.id || createId('sketch');
        const migrated: ScoreDocument = { ...legacyScore, id };
        return {
          sketches: [{ id, score: migrated, updatedAt: Date.now() }],
          activeSketchId: id,
        };
      }
    }
  } catch {
    // Fall back gracefully
  }
  return createInitialLibrary();
}

export function persistLibraryToStorage(library: SketchLibraryState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(library));
  } catch {
    // Ignore quota limits
  }
}
