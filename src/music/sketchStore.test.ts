import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialLibrary,
  createNewSketchInLibrary,
  deleteSketchFromLibrary,
  duplicateSketchInLibrary,
  saveScoreIntoLibrary,
} from './sketchStore';

test('sketch library supports saving, creating new sketches, duplicating, and deleting safely', () => {
  let lib = createInitialLibrary();
  assert.equal(lib.sketches.length, 1);

  const editedFirst = {
    ...lib.sketches[0].score,
    title: 'Evening Etude',
  };
  lib = saveScoreIntoLibrary(lib, editedFirst, 1000);
  assert.equal(lib.sketches[0].score.title, 'Evening Etude');

  // Create a new blank sketch — automatically preserves the edited first sketch
  const created = createNewSketchInLibrary(lib, editedFirst, undefined, 2000);
  lib = created.library;
  assert.equal(lib.sketches.length, 2);
  assert.equal(created.newScore.title, 'Untitled Sketch');
  assert.equal(
    lib.sketches.find((s) => s.id === editedFirst.id)?.score.title,
    'Evening Etude'
  );

  // Duplicate the first sketch
  const dup = duplicateSketchInLibrary(lib, editedFirst.id, created.newScore, 3000);
  assert.ok(dup);
  lib = dup.library;
  assert.equal(lib.sketches.length, 3);
  assert.equal(dup.duplicatedScore.title, 'Evening Etude (Copy)');

  // Deleting all sketches always leaves one clean active sketch
  let del = deleteSketchFromLibrary(lib, lib.sketches[0].id);
  del = deleteSketchFromLibrary(del.library, del.library.sketches[0].id);
  del = deleteSketchFromLibrary(del.library, del.library.sketches[0].id);
  assert.equal(del.library.sketches.length, 1);
  assert.equal(del.activeScore.measures.length, 8);
});
