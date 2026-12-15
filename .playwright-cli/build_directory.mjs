import fs from 'node:fs';

const groups = [
  {
    name: '1. Root Configuration & Repository Documentation',
    subtitle: 'Project metadata, TypeScript compiler rules, Vite bundling, permissions, and repository guides.',
    files: [
      {
        path: 'package.json',
        meta: '37 lines · Config',
        does: 'Declares project scripts (dev, build, preview, lint, clean) and all runtime/dev dependencies (React 19, Vite 8, Tailwind CSS v4, Lucide icons, TypeScript, tsx).',
        exports: 'npm scripts: dev, build, lint (tsc --noEmit), preview',
        connections: 'Read by Node/npm, Vite, and GitHub Actions CI.',
      },
      {
        path: 'tsconfig.json',
        meta: '28 lines · Config',
        does: 'Configures the TypeScript compiler (ES2022 target, bundler module resolution, React JSX transform, @/* path alias, noEmit type-check mode).',
        exports: 'Compiler options used by tsc --noEmit and IDE tooling',
        connections: 'Evaluated by npm run lint and Vite.',
      },
      {
        path: 'vite.config.ts',
        meta: '45 lines · Build Config',
        does: 'Configures Vite with React and Tailwind v4 plugins, relative base: "./" for GitHub Pages subpath compatibility, src/assets build copying, and AI Studio HMR handling.',
        exports: 'default defineConfig()',
        connections: 'Used by npm run dev and npm run build.',
      },
      {
        path: 'index.html',
        meta: '20 lines · HTML Entry',
        does: 'Single-page application HTML shell defining page title, OpenGraph/SEO metadata, font defaults, #root mount container, and the /src/main.tsx module script.',
        exports: 'DOM #root mount point',
        connections: 'Served by Vite; loads src/main.tsx.',
      },
      {
        path: 'metadata.json',
        meta: '7 lines · Platform Config',
        does: 'Declares the app’s display name ("Partitura — Piano Composition Studio"), description, and browser iframe permissions (specifically ["microphone"] for live piano recording).',
        exports: 'App manifest metadata & frame permissions',
        connections: 'Read by the hosting iframe sandbox.',
      },
      {
        path: '.gitignore',
        meta: '8 lines · Git Config',
        does: 'Prevents generated build artifacts, node_modules, coverage reports, OS files, and secret .env files from being committed to Git.',
        exports: 'Git ignore patterns',
        connections: 'Read by Git CLI.',
      },
      {
        path: 'bun.lock',
        meta: '617 lines · Lockfile',
        does: 'Locks exact resolved package versions and integrity hashes for deterministic dependency installs across machines.',
        exports: 'Dependency resolution graph',
        connections: 'Used by package managers.',
      },
      {
        path: 'README.md',
        meta: '66 lines · Docs',
        does: 'GitHub landing page featuring the auto-playing animated demo GIF, collapsible full-resolution screenshot, feature highlights, keyboard shortcuts, local setup, GitHub Pages steps, and links to the PDF guides.',
        exports: 'Markdown project documentation',
        connections: 'Embeds docs/demo.gif, docs/preview.png, and docs/*.pdf.',
      },
      {
        path: '.github/workflows/deploy-pages.yml',
        meta: '49 lines · CI/CD',
        does: 'GitHub Actions workflow triggered on push to main/master (or manual dispatch) that installs dependencies, runs npm run build, and publishes dist/ to GitHub Pages.',
        exports: 'CI jobs: build → deploy',
        connections: 'Runs npm run build using vite.config.ts.',
      },
      {
        path: 'docs/demo.gif',
        meta: '473 KB · Binary Asset',
        does: '1080×675 looping animated walkthrough recorded from the live app showing phrase slurs, ties, live playback across the Grand Staff, and Sections/Score tabs directly on GitHub.',
        exports: 'Animated GIF media',
        connections: 'Embedded at top of README.md.',
      },
      {
        path: 'docs/preview.png',
        meta: '160 KB · Binary Asset',
        does: 'Full-resolution 1440×900 static screenshot of the monochrome composition studio with engraved slurs, ties, and the 88-key grand piano.',
        exports: 'Static PNG screenshot',
        connections: 'Linked in collapsible details inside README.md.',
      },
      {
        path: 'docs/Partitura_TypeScript_Architecture_Guide.pdf',
        meta: '28 pages · PDF Textbook',
        does: 'Android-Developer-Guide-inspired engineering textbook teaching TypeScript and clean frontend structuring through Partitura’s codebase and 8 standalone dummy programs.',
        exports: 'Educational textbook PDF',
        connections: 'Linked from README.md.',
      },
      {
        path: 'docs/Partitura_Piano_Enhancement_Playbook.pdf',
        meta: 'PDF Playbook',
        does: 'Utilitarian roadmap detailing 14 piano-focused upgrades, priority matrix, exact files/symbols to edit, ready-to-paste prompts, and a quick-edit cheat sheet.',
        exports: 'Enhancement playbook PDF',
        connections: 'Linked from README.md.',
      },
      {
        path: 'docs/Partitura_Complete_File_Directory.pdf',
        meta: 'This Document · PDF Reference',
        does: 'Complete inventory defining every file in the repository, its size/layer, exported symbols, and exact responsibility.',
        exports: 'Repository file directory PDF',
        connections: 'Linked from README.md.',
      },
    ],
  },
  {
    name: '2. Application Entry, Styles & Root Orchestrator',
    subtitle: 'Bootstrapping, print-aware Tailwind styles, and the central React state holder.',
    files: [
      {
        path: 'src/main.tsx',
        meta: '5 lines · Entry',
        does: 'React 19 bootstrapper that imports global CSS and mounts the root <App /> component into document.getElementById("root").',
        exports: 'Side-effect mount entry',
        connections: 'Loaded by index.html; renders src/App.tsx.',
      },
      {
        path: 'src/index.css',
        meta: '80 lines · Styles',
        does: 'Imports Tailwind CSS v4 (@import "tailwindcss";), sets monochrome font families/scrollbars, and defines @media print rules (.no-print) so printing produces clean borderless sheet music.',
        exports: 'Global & print stylesheet',
        connections: 'Imported by src/main.tsx.',
      },
      {
        path: 'src/App.tsx',
        meta: '1,061 lines · Orchestrator',
        does: 'Single source of truth for the running application: manages active ScoreDocument, 40-step Undo/Redo history, multi-sketch library sync, tool/duration/octave/slur-pick cursors, global keyboard shortcuts (Space, 1–5, T, S, Shift+S, Cmd+Z), scoreRef stale-closure protection, audio preload, and all modals/panes.',
        exports: 'default function App()',
        connections: 'Imports all 9 components in src/components/ and engines in src/music/.',
      },
    ],
  },
  {
    name: '3. Pure Music Domain, DSP & Audio Engine (src/music/)',
    subtitle: 'Framework-agnostic TypeScript core: notation types, music theory, immutable edits, Yamaha C5 audio, microphone DSP, MIDI export, and persistence.',
    files: [
      {
        path: 'src/music/types.ts',
        meta: '118 lines · Domain Types',
        does: 'Defines every strict TypeScript union and interface modeling sheet music: Clef, NoteDuration, Accidental, Articulation, DynamicLevel, KeySignatureId, TimeSignature, Pitch, NoteEvent, MeasureData, ScoreSection, ScoreSlur, ScoreDocument, OctaveShift, OttavaMark, PaletteDragPayload, and SavedSketch.',
        exports: '20 exported types & interfaces (0 runtime JS)',
        connections: 'Imported across almost every file in src/music/ and src/components/.',
      },
      {
        path: 'src/music/theory.ts',
        meta: '542 lines · Domain Math',
        does: 'Pure music theory & engraving geometry library: duration/dynamic lookup maps, all 11 major key signature definitions, diatonic staff-step conversion, ledger-line computation, automatic 88-key ottava shifting (15mb/8vb/loco/8va/15ma), MIDI↔Pitch enharmonic spelling, diatonic chord builder, stem-direction rules, and timecode formatting.',
        exports: 'DURATION_BEATS, KEY_SIGNATURES, pitchToStaffStep, getDisplayPitchAndOttava, resolveMidiNote, midiToPitchAndAccidental, getDiatonicChordsForKey, etc.',
        connections: 'Used by scoreOperations, audioEngine, midiExport, pianoTranscriber, and UI components.',
      },
      {
        path: 'src/music/scoreOperations.ts',
        meta: '1,163 lines · Domain State',
        does: 'All immutable score editing algorithms: adding/updating/moving/transposing/deleting notes, cross-barline duration reflow (changeNoteDurationWithShift), measure & section CRUD, same-pitch tie linking/insertion (toggleTieOnNote), multi-note phrase slurs with orphan pruning (createSlurBetweenNotes, extendSlurByNotes, pruneOrphanedSlurs), and the unified tie/slur playback compiler (resolveTiedPlaybackEvents).',
        exports: 'addNoteToMeasure, changeNoteDurationWithShift, toggleTieOnNote, toggleSlurOnNote, extendSlurByNotes, resolveTiedPlaybackEvents, etc.',
        connections: 'Called by App.tsx, audioEngine.ts, and midiExport.ts.',
      },
      {
        path: 'src/music/templates.ts',
        meta: '460 lines · Starter Scores',
        does: 'Factory functions generating complete ready-to-play piano compositions (Prelude in C Major, Waltz in G Major, Nocturne in D Minor) and a clean Blank Grand Staff template.',
        exports: 'SCORE_TEMPLATES, createPreludeInCMajor, createWaltzInGMajor, createNocturneInDMinor, createBlankGrandStaff',
        connections: 'Used by sketchStore.ts, App.tsx, InfoInspectorPanel.tsx, and SketchLibraryDrawer.tsx.',
      },
      {
        path: 'src/music/pianoSampler.ts',
        meta: '141 lines · Pure Audio Math',
        does: 'Declares the 30-zone Yamaha C5 Salamander Grand Piano sample manifest (minor-third intervals from A0 to C8) with dual-CDN bases, nearest-sample pitch-shift matching (findNearestSample), and velocity-to-filter/damper-release acoustic mapping (computeAcousticVoiceParams).',
        exports: 'SALAMANDER_SAMPLES, SAMPLE_CDN_BASES, findNearestSample, computeAcousticVoiceParams',
        connections: 'Used by audioEngine.ts and tested by pianoSampler.test.ts.',
      },
      {
        path: 'src/music/audioEngine.ts',
        meta: '846 lines · Audio I/O',
        does: 'Singleton Web Audio concert grand piano playback engine: prefetches real Yamaha C5 MP3 recordings with bounded concurrency, decodes ArrayBuffers safely, schedules score playback via a 180ms hardware-clock lookahead loop, renders velocity filtering, damper release, sustain resonance, concert-hall convolution reverb, wooden metronome clicks, and offline fallback.',
        exports: 'pianoAudioEngine (singleton), PlaybackProgress interface',
        connections: 'Controlled by App.tsx; reads scoreOperations.ts & pianoSampler.ts.',
      },
      {
        path: 'src/music/pianoTranscriber.ts',
        meta: '915 lines · Pure DSP',
        does: 'Zero-dependency polyphonic piano transcription engine: iterative harmonic summation & spectral subtraction across A0–C8 with octave-ghost rejection, live chord name identification (identifyChordLabel), hysteresis onset/offset & re-attack note tracker (PianoNoteTracker), compound-duration decomposition, cross-barline tie linking, and legato phrase slur detection (transcribeRecordedNotesToScore).',
        exports: 'detectPolyphonicPitchesFromSpectrum, dbSpectrumToLinear, identifyChordLabel, PianoNoteTracker, decomposeDurationIntoSegments, transcribeRecordedNotesToScore',
        connections: 'Used by micRecorder.ts and MicRecordModal.tsx; tested by pianoTranscriber.test.ts.',
      },
      {
        path: 'src/music/micRecorder.ts',
        meta: '375 lines · Mic I/O',
        does: 'Browser microphone capture controller: requests explicit getUserMedia permission with speech DSP disabled (no echo cancellation/noise suppression/AGC), runs an 8192-point FFT AnalyserNode at ~28 Hz, plays optional wooden count-in clicks, streams live waveform/chord snapshots to UI, and deterministically stops all mic tracks on teardown.',
        exports: 'MicPianoRecorder class, MicRecorderPhase, MicRecordingSnapshot, MicStartConfig',
        connections: 'Instantiated and managed inside MicRecordModal.tsx; delegates math to pianoTranscriber.ts.',
      },
      {
        path: 'src/music/midiExport.ts',
        meta: '135 lines · Binary Export',
        does: 'Serializes any ScoreDocument into a valid binary Standard MIDI File (SMF Format 0, 480 TPQ) preserving tempo, key/time signatures, dynamics, sustain pedal CC64, merged ties, and slurred legato note gates using big-endian chunk writers and VLQ encoding.',
        exports: 'buildScoreMidiBytes, downloadScoreAsMidi',
        connections: 'Calls resolveTiedPlaybackEvents; triggered by ExportModal.tsx.',
      },
      {
        path: 'src/music/sketchStore.ts',
        meta: '173 lines · Persistence',
        does: 'Manages the multi-sketch user library in browser localStorage with deep cloning, defensive JSON validation/migration, saving/switching/duplicating sketches, and safe deletion that never leaves the workspace empty.',
        exports: 'SketchLibraryState, cloneScore, loadLibraryFromStorage, persistLibraryToStorage, saveScoreIntoLibrary, createNewSketchInLibrary, duplicateSketchInLibrary, deleteSketchFromLibrary',
        connections: 'Used by App.tsx; tested by sketchStore.test.ts.',
      },
    ],
  },
  {
    name: '4. Automated Unit Test Suites (src/music/*.test.ts)',
    subtitle: 'Deterministic Node.js tests executed via tsx --test verifying all pure music, audio, persistence, and DSP invariants.',
    files: [
      {
        path: 'src/music/theory.test.ts',
        meta: '147 lines · 6 Tests',
        does: 'Verifies treble/bass staff-step math, full 88-key (A0–C8) automatic ottava bounds, key-signature accidental MIDI resolution, enharmonic spelling, diatonic chords, and binary MIDI header/track validity.',
        exports: '6 node:test cases',
        connections: 'Tests theory.ts and midiExport.ts.',
      },
      {
        path: 'src/music/scoreOperations.test.ts',
        meta: '261 lines · 5 Tests',
        does: 'Verifies immutable note CRUD, cross-barline duration reflow (expanding & shrinking), measure/section dynamics, musical tie chains & merged playback, and multi-note phrase slurs with legato gates and orphan pruning.',
        exports: '5 node:test cases',
        connections: 'Tests scoreOperations.ts.',
      },
      {
        path: 'src/music/sketchStore.test.ts',
        meta: '45 lines · 1 Test',
        does: 'Verifies multi-sketch library creation, saving, duplicating, switching, and safe deletion behavior without mutating archived sketches.',
        exports: '1 node:test suite',
        connections: 'Tests sketchStore.ts.',
      },
      {
        path: 'src/music/pianoSampler.test.ts',
        meta: '61 lines · 3 Tests',
        does: 'Proves all 88 piano keys map within ±1 semitone of the 30 Salamander samples, tests partial-load nearest-sample interpolation, and checks velocity filter scaling and undamped high treble.',
        exports: '3 node:test cases',
        connections: 'Tests pianoSampler.ts.',
      },
      {
        path: 'src/music/pianoTranscriber.test.ts',
        meta: '178 lines · 3 Tests',
        does: 'Synthesizes multi-harmonic piano FFT spectra to prove single-note octave-ghost rejection, triad & genuine-octave detection, PianoNoteTracker onset/re-attack tracking, and full chord/tie/slur score transcription.',
        exports: '3 node:test cases',
        connections: 'Tests pianoTranscriber.ts.',
      },
    ],
  },
  {
    name: '5. React UI & SVG Engraving Components (src/components/)',
    subtitle: 'Minimalist monochrome studio interface following unidirectional data flow (props down, typed callbacks up).',
    files: [
      {
        path: 'src/components/TopBar.tsx',
        meta: '348 lines · UI Header',
        does: 'Renders the dark charcoal studio bar: Partitura brand wordmark, sketch switcher dropdown, Save/New buttons, Play/Stop/Record transport console, live measure:beat & timecode readout, BPM stepper, Loop/Metronome toggles, master volume, Undo/Redo, 88 Keys toggle, and Export button.',
        exports: 'TopBar',
        connections: 'Rendered by App.tsx.',
      },
      {
        path: 'src/components/NotationPalette.tsx',
        meta: '498 lines · Left Sidebar',
        does: 'Left composition toolbox with Input Modes (Note, Select, Rest, Erase), draggable/clickable Note Values (Whole–16th), Dotted toggle, Tie (T) & Slur (S) buttons, 88-key Octave Register selector (15mb–15ma), Accidentals & Articulations, Measure Dynamics/Pedal, and contextual "?" Guide links.',
        exports: 'NotationPalette',
        connections: 'Rendered by App.tsx; uses icons from NotationGlyphs.tsx.',
      },
      {
        path: 'src/components/GrandStaffCanvas.tsx',
        meta: '1,768 lines · Center SVG Canvas',
        does: 'The heart of the sheet-music UI: engraves multi-system Grand Staves (4 measures per system) with title/composer headers, rehearsal section banners, clefs, key/time signatures, ledger lines, automatic ottava brackets, noteheads/stems/flags, tapered same-system & cross-system ties and phrase slurs, live playhead, hover pitch preview, direct drag-to-repitch/move, drop targets from palette, and the Selected Note Quick Bar.',
        exports: 'GrandStaffCanvas',
        connections: 'Rendered by App.tsx; imports SVG primitives from NotationGlyphs.tsx.',
      },
      {
        path: 'src/components/NotationGlyphs.tsx',
        meta: '349 lines · SVG Primitives',
        does: 'Reusable, razor-sharp SVG music engraving primitives and geometric path builders: Treble/Bass clefs, curly Grand Staff brace, sharp/flat/natural accidentals, whole–16th rests, staccato/accent/tenuto/fermata marks, palette note icons, and calligraphic cubic-Bezier tie & slur path generators (buildTieArcPath, buildSlurArcPath).',
        exports: 'TrebleClefGlyph, BassClefGlyph, GrandStaffBrace, AccidentalGlyph, RestGlyph, ArticulationGlyph, PaletteNoteIcon, buildTieArcPath, buildSlurArcPath, TieIcon, SlurIcon',
        connections: 'Imported by GrandStaffCanvas.tsx, NotationPalette.tsx, and InfoInspectorPanel.tsx.',
      },
      {
        path: 'src/components/InfoInspectorPanel.tsx',
        meta: '1,283 lines · Right Sidebar',
        does: 'Four-tab studio intelligence panel: (1) Inspector for editing selected note pitch/octave, auto-reflowing duration, ties, phrase slurs (Pick End, Shorten, Extend, Flip Arc, Remove), accidentals, articulations & measure settings; (2) Sections for managing formal rehearsal marks with isolated section playback; (3) Guide with interactive notation tutorials, diatonic chord auditions, and shortcut table; (4) Score for title/composer/key/time/templates.',
        exports: 'InfoInspectorPanel',
        connections: 'Rendered by App.tsx; uses theory.ts & templates.ts.',
      },
      {
        path: 'src/components/PianoKeyboard.tsx',
        meta: '266 lines · Bottom Keyboard',
        does: 'Interactive full 88-key acoustic grand piano keyboard (A0–C8) with All-88 / Low / Mid / High zoom presets, real-time key illumination during playback, mouse auditioning, and Step-Input recording mode that inserts pressed keys straight onto the staff.',
        exports: 'PianoKeyboard',
        connections: 'Rendered by App.tsx.',
      },
      {
        path: 'src/components/MicRecordModal.tsx',
        meta: '500 lines · Recording Modal',
        does: 'Monochrome studio dialog for live microphone piano transcription: displays explicit permission disclosure, Placement (Append/Replace), Quantize Grid (1/4, 1/8, 1/16), Count-In (1 Bar/Off), Sensitivity slider, live waveform bars & real-time detected chord/pitch badges, post-recording review stats (notes/chords/ties/slurs/range) with live re-quantization, and calm error guidance.',
        exports: 'MicRecordModal',
        connections: 'Rendered by App.tsx; orchestrates MicPianoRecorder & transcribeRecordedNotesToScore.',
      },
      {
        path: 'src/components/SketchLibraryDrawer.tsx',
        meta: '210 lines · Sketch Drawer',
        does: 'Slide-over drawer for managing multiple piano compositions: lists saved sketches with timestamps and note counts, supports switching sketches, saving current work, starting blank or template sketches, duplicating, and safe deletion.',
        exports: 'SketchLibraryDrawer',
        connections: 'Rendered by App.tsx.',
      },
      {
        path: 'src/components/ExportModal.tsx',
        meta: '197 lines · Export Dialog',
        does: 'Clean export/import modal offering one-click Standard MIDI (.mid) download, Project JSON backup download, JSON score import from disk, and browser Print / Save-as-PDF sheet music engraving.',
        exports: 'ExportModal',
        connections: 'Rendered by App.tsx; invokes downloadScoreAsMidi from midiExport.ts.',
      },
    ],
  },
];

const totalFiles = groups.reduce((s, g) => s + g.files.length, 0);

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Partitura — Complete Repository File Directory</title>
<style>
  @page {
    size: letter;
    margin: 0.68in 0.64in 0.72in 0.64in;
    @top-left {
      content: "PARTITURA · COMPLETE FILE DIRECTORY";
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 7.2pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #71717A;
      border-bottom: 0.5pt solid #E4E4E7;
      padding-bottom: 4pt;
    }
    @top-right {
      content: string(group-title);
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 7.2pt;
      color: #52525B;
      border-bottom: 0.5pt solid #E4E4E7;
      padding-bottom: 4pt;
    }
    @bottom-left {
      content: "Every File Defined · Exact Paths, Exports & Responsibilities";
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 7.2pt;
      color: #71717A;
      border-top: 0.5pt solid #E4E4E7;
      padding-top: 4pt;
    }
    @bottom-right {
      content: "Page " counter(page) " of " counter(pages);
      font-family: ui-monospace, monospace;
      font-size: 7.4pt;
      color: #3F3F46;
      border-top: 0.5pt solid #E4E4E7;
      padding-top: 4pt;
    }
  }
  @page :first {
    margin: 0.68in 0.64in 0.72in 0.64in;
    @top-left { content: none; }
    @top-right { content: none; }
  }

  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 8.7pt;
    line-height: 1.44;
    color: #18181B;
    background: #FFFFFF;
  }

  /* Compact Reference Masthead */
  .masthead {
    background: #18181B;
    color: #FFFFFF;
    border-radius: 7pt;
    padding: 18pt 20pt;
    margin-bottom: 14pt;
  }
  .mast-kicker {
    font-size: 7.6pt;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #A1A1AA;
    margin-bottom: 5pt;
  }
  .mast-title {
    font-family: "Georgia", serif;
    font-size: 23pt;
    font-weight: 700;
    margin: 0 0 6pt 0;
    letter-spacing: -0.015em;
  }
  .mast-sub {
    font-size: 9.2pt;
    color: #D4D4D8;
    margin: 0 0 12pt 0;
    line-height: 1.45;
  }
  .mast-stats {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 7pt;
  }
  .mast-stat {
    background: #27272A;
    border: 0.6pt solid #3F3F46;
    border-radius: 4.5pt;
    padding: 6pt 8pt;
  }
  .mast-stat strong {
    display: block;
    font-family: ui-monospace, monospace;
    font-size: 11.5pt;
    color: #FFFFFF;
  }
  .mast-stat span {
    font-size: 7.2pt;
    color: #A1A1AA;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  /* Group Header */
  .group-block {
    margin-bottom: 12pt;
  }
  .group-break {
    page-break-before: always;
  }
  .group-header {
    border-bottom: 1.4pt solid #18181B;
    padding-bottom: 4pt;
    margin: 12pt 0 8pt 0;
    page-break-after: avoid;
  }
  .group-title {
    font-family: "Georgia", serif;
    font-size: 13.5pt;
    font-weight: 700;
    color: #111214;
    margin: 0;
    string-set: group-title content();
  }
  .group-sub {
    font-size: 8.2pt;
    color: #52525B;
    margin: 2pt 0 0 0;
  }

  /* File Entry Card */
  .file-entry {
    border: 0.75pt solid #E4E4E7;
    border-left: 2.8pt solid #18181B;
    border-radius: 4.5pt;
    padding: 7.5pt 10pt;
    margin-bottom: 6.5pt;
    background: #FFFFFF;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .entry-top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8pt;
    margin-bottom: 3.5pt;
  }
  .entry-path {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 9.2pt;
    font-weight: 700;
    color: #111214;
  }
  .entry-meta {
    font-family: ui-monospace, monospace;
    font-size: 7.4pt;
    color: #52525B;
    background: #F4F4F5;
    border: 0.5pt solid #E4E4E7;
    border-radius: 3pt;
    padding: 1.2pt 5.5pt;
    white-space: nowrap;
  }
  .entry-does {
    margin: 0 0 4.5pt 0;
    font-size: 8.5pt;
    color: #27272A;
    line-height: 1.44;
  }
  .entry-foot {
    display: grid;
    grid-template-columns: 1.25fr 1fr;
    gap: 8pt;
    border-top: 0.5pt solid #F4F4F5;
    padding-top: 4pt;
    font-size: 7.7pt;
    color: #52525B;
  }
  .entry-foot strong {
    color: #18181B;
    font-weight: 600;
  }
  .mono-inline {
    font-family: ui-monospace, Menlo, monospace;
    font-size: 7.4pt;
    color: #3F3F46;
  }
</style>
</head>
<body>

<div class="masthead">
  <div class="mast-kicker">Partitura Repository Reference · Exhaustive File Inventory</div>
  <div class="mast-title">Complete File Directory</div>
  <p class="mast-sub">
    Every single file in the Partitura repository defined in one place—stating its exact path, line count, layer, exported symbols, connections, and what it accomplishes.
  </p>
  <div class="mast-stats">
    <div class="mast-stat"><strong>${totalFiles}</strong><span>Total Files</span></div>
    <div class="mast-stat"><strong>10</strong><span>Music Modules</span></div>
    <div class="mast-stat"><strong>9</strong><span>UI Components</span></div>
    <div class="mast-stat"><strong>5</strong><span>Test Suites</span></div>
    <div class="mast-stat"><strong>12,125</strong><span>Lines of TS/TSX</span></div>
  </div>
</div>

${groups
  .map(
    (g) => `
  <section class="group-block">
    <div class="group-header">
      <h2 class="group-title">${g.name}</h2>
      <p class="group-sub">${g.subtitle}</p>
    </div>
    ${g.files
      .map(
        (f) => `
      <div class="file-entry">
        <div class="entry-top">
          <span class="entry-path">${f.path}</span>
          <span class="entry-meta">${f.meta}</span>
        </div>
        <p class="entry-does">${f.does}</p>
        <div class="entry-foot">
          <div><strong>Key Exports:</strong> <span class="mono-inline">${f.exports}</span></div>
          <div><strong>Connections:</strong> ${f.connections}</div>
        </div>
      </div>`
      )
      .join('')}
  </section>`
  )
  .join('')}

</body>
</html>
`;

fs.mkdirSync('.playwright-cli', { recursive: true });
fs.writeFileSync('.playwright-cli/directory.html', html, 'utf8');
console.log('Wrote .playwright-cli/directory.html (' + html.length + ' bytes)');
