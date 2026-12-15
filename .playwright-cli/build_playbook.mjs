import fs from 'node:fs';

function upgradeCard({
  num,
  title,
  track,
  impact,
  effort,
  why,
  files,
  prompt,
}) {
  return `
  <article class="upgrade-card">
    <div class="card-top">
      <div class="card-num-wrap">
        <span class="card-num">${String(num).padStart(2, '0')}</span>
        <div>
          <div class="card-track">${track}</div>
          <h3 class="card-title">${title}</h3>
        </div>
      </div>
      <div class="card-meta">
        <span class="meta-chip meta-impact">${impact}</span>
        <span class="meta-chip meta-effort">${effort}</span>
      </div>
    </div>

    <p class="card-why">${why}</p>

    <div class="card-grid">
      <div class="files-col">
        <div class="sub-label">Exact Files &amp; Symbols to Edit</div>
        <ul class="file-list">
          ${files
            .map(
              (f) =>
                `<li><code>${f.path}</code> <span class="file-note">— ${f.detail}</span></li>`
            )
            .join('')}
        </ul>
      </div>
      <div class="prompt-col">
        <div class="sub-label">Ready-to-Use Prompt</div>
        <div class="prompt-box">“${prompt}”</div>
      </div>
    </div>
  </article>`;
}

const matrixSvg = `
<svg viewBox="0 0 720 220" width="100%" xmlns="http://www.w3.org/2000/svg" class="matrix-svg">
  <rect x="0" y="0" width="720" height="220" rx="8" fill="#FAF9F7" stroke="#E4E2DD" stroke-width="1"/>
  <!-- Quadrant shading -->
  <rect x="58" y="18" width="318" height="86" fill="#F2F1EE"/>
  <rect x="376" y="18" width="322" height="86" fill="#FAF9F7"/>
  <rect x="58" y="104" width="318" height="86" fill="#FFFFFF"/>
  <rect x="376" y="104" width="322" height="86" fill="#F7F6F3"/>

  <!-- Axes -->
  <line x1="58" y1="104" x2="698" y2="104" stroke="#D4D2CC" stroke-width="1" stroke-dasharray="4 3"/>
  <line x1="376" y1="18" x2="376" y2="190" stroke="#D4D2CC" stroke-width="1" stroke-dasharray="4 3"/>
  <line x1="58" y1="190" x2="698" y2="190" stroke="#18181B" stroke-width="1.2"/>
  <line x1="58" y1="18" x2="58" y2="190" stroke="#18181B" stroke-width="1.2"/>

  <!-- Axis Labels -->
  <text x="378" y="210" text-anchor="middle" font-family="system-ui, sans-serif" font-size="8.5" font-weight="700" fill="#3F3F46" letter-spacing="0.08em">IMPLEMENTATION COMPLEXITY  (QUICK WIN  →  DEEP ARCHITECTURE)</text>
  <text x="20" y="104" text-anchor="middle" transform="rotate(-90 20 104)" font-family="system-ui, sans-serif" font-size="8.5" font-weight="700" fill="#3F3F46" letter-spacing="0.08em">PIANIST IMPACT</text>

  <!-- Quadrant Titles -->
  <text x="68" y="33" font-family="system-ui, sans-serif" font-size="8" font-weight="700" fill="#18181B" letter-spacing="0.06em">HIGH-IMPACT QUICK WINS (DO FIRST)</text>
  <text x="386" y="33" font-family="system-ui, sans-serif" font-size="8" font-weight="700" fill="#52525B" letter-spacing="0.06em">FLAGSHIP STUDIO UPGRADES</text>
  <text x="68" y="119" font-family="system-ui, sans-serif" font-size="8" font-weight="700" fill="#71717A" letter-spacing="0.06em">POLISH &amp; PRACTICE TOOLS</text>
  <text x="386" y="119" font-family="system-ui, sans-serif" font-size="8" font-weight="700" fill="#71717A" letter-spacing="0.06em">SPECIALIST PRO EXTENSIONS</text>

  <!-- Plot Nodes -->
  <g font-family="system-ui, sans-serif" font-size="8.2" font-weight="600">
    <!-- Quick wins -->
    <circle cx="115" cy="58" r="9" fill="#18181B"/><text x="115" y="61" text-anchor="middle" fill="#FFF" font-size="7.5">01</text>
    <text x="129" y="61" fill="#18181B">Note Beaming</text>

    <circle cx="115" cy="84" r="9" fill="#18181B"/><text x="115" y="87" text-anchor="middle" fill="#FFF" font-size="7.5">06</text>
    <text x="129" y="87" fill="#18181B">Cresc. Hairpins</text>

    <circle cx="242" cy="58" r="9" fill="#18181B"/><text x="242" y="61" text-anchor="middle" fill="#FFF" font-size="7.5">09</text>
    <text x="256" y="61" fill="#18181B">USB Web MIDI</text>

    <circle cx="242" cy="84" r="9" fill="#18181B"/><text x="242" y="87" text-anchor="middle" fill="#FFF" font-size="7.5">03</text>
    <text x="256" y="87" fill="#18181B">Fingerings &amp; Arp.</text>

    <!-- Flagship -->
    <circle cx="430" cy="55" r="9" fill="#3F3F46"/><text x="430" y="58" text-anchor="middle" fill="#FFF" font-size="7.5">02</text>
    <text x="444" y="58" fill="#18181B">Multi-Voice Hands</text>

    <circle cx="430" cy="83" r="9" fill="#3F3F46"/><text x="430" y="86" text-anchor="middle" fill="#FFF" font-size="7.5">11</text>
    <text x="444" y="86" fill="#18181B">MusicXML I/O</text>

    <circle cx="572" cy="55" r="9" fill="#3F3F46"/><text x="572" y="58" text-anchor="middle" fill="#FFF" font-size="7.5">13</text>
    <text x="586" y="58" fill="#18181B">ML Mic Transcribe</text>

    <circle cx="572" cy="83" r="9" fill="#3F3F46"/><text x="572" y="86" text-anchor="middle" fill="#FFF" font-size="7.5">10</text>
    <text x="586" y="86" fill="#18181B">Velocity Layers</text>

    <!-- Polish -->
    <circle cx="115" cy="145" r="9" fill="#71717A"/><text x="115" y="148" text-anchor="middle" fill="#FFF" font-size="7.5">14</text>
    <text x="129" y="148" fill="#3F3F46">LH/RH Practice</text>

    <circle cx="115" cy="171" r="9" fill="#71717A"/><text x="115" y="174" text-anchor="middle" fill="#FFF" font-size="7.5">12</text>
    <text x="129" y="174" fill="#3F3F46">Chord Symbols</text>

    <circle cx="242" cy="145" r="9" fill="#71717A"/><text x="242" y="148" text-anchor="middle" fill="#FFF" font-size="7.5">04</text>
    <text x="256" y="148" fill="#3F3F46">Repeats &amp; Voltas</text>

    <circle cx="242" cy="171" r="9" fill="#71717A"/><text x="242" y="174" text-anchor="middle" fill="#FFF" font-size="7.5">07</text>
    <text x="256" y="174" fill="#3F3F46">Half-Pedaling</text>

    <!-- Specialist -->
    <circle cx="430" cy="150" r="9" fill="#A1A1AA"/><text x="430" y="153" text-anchor="middle" fill="#18181B" font-size="7.5">05</text>
    <text x="444" y="153" fill="#52525B">Mid-Piece Key/Time</text>

    <circle cx="572" cy="150" r="9" fill="#A1A1AA"/><text x="572" y="153" text-anchor="middle" fill="#18181B" font-size="7.5">08</text>
    <text x="586" y="153" fill="#52525B">Trills &amp; Ornaments</text>
  </g>
</svg>`;

const upgrades = [
  // TRACK A: ENGRAVING & NOTATION
  {
    num: 1,
    track: 'Track A · Engraving & Sight-Reading',
    title: 'Automatic Eighth & Sixteenth-Note Beaming',
    impact: 'Essential for Pianists',
    effort: 'Small–Medium',
    why: 'Right now, consecutive eighth and sixteenth notes draw individual flags. Real piano scores beam notes together by beat (e.g., groups of two or four eighths in 4/4, or three eighths in 6/8), making rhythmic phrasing instantly legible while sight-reading.',
    files: [
      { path: 'src/music/theory.ts', detail: 'Add getBeamGroupsForMeasure(notes, timeSignature) grouping adjacent flag-bearing notes within beat boundaries.' },
      { path: 'src/components/GrandStaffCanvas.tsx', detail: 'Suppress single flags on beamed notes and render slanted SVG <polygon> beams (single for 8th, double for 16th) connecting stem tips.' },
      { path: 'src/music/theory.test.ts', detail: 'Add unit tests verifying 4/4 beat-pair grouping and 6/8 compound 3-note grouping.' },
    ],
    prompt: 'Add automatic musical beaming for consecutive eighth and sixteenth notes in the same hand and beat group (e.g., pairs/fours in 4/4, threes in 3/8 and 6/8). Suppress individual flags on beamed notes, compute clean slanted beam angles in GrandStaffCanvas.tsx, and keep stems aligned cleanly to the beam.',
  },
  {
    num: 2,
    track: 'Track A · Engraving & Sight-Reading',
    title: 'Multi-Voice Polyphony Per Hand (Voice 1 & Voice 2)',
    impact: 'Essential for Classical',
    effort: 'Medium–Deep',
    why: 'In Chopin nocturnes, Bach fugues, and jazz ballads, one hand often holds a long melody note (Voice 1, stems up) while playing moving eighth-note accompaniment underneath (Voice 2, stems down). Adding a voice: 1 | 2 field unlocks true contrapuntal piano writing.',
    files: [
      { path: 'src/music/types.ts', detail: 'Add optional voice?: 1 | 2 property to NoteEvent.' },
      { path: 'src/music/scoreOperations.ts', detail: 'Scope duration reflow (changeNoteDurationWithShift), ties, and slurs by (clef, voice) so Voice 1 edits never shift Voice 2.' },
      { path: 'src/components/NotationPalette.tsx', detail: 'Add a compact Voice 1 / Voice 2 toggle in the left palette.' },
      { path: 'src/components/GrandStaffCanvas.tsx', detail: 'Force stems up for Voice 1 and stems down for Voice 2 when both voices share a measure, offsetting colliding seconds horizontally.' },
    ],
    prompt: 'Add independent Voice 1 (stems up) and Voice 2 (stems down) support within each clef so one hand can play a sustained melody over moving accompaniment. Update NoteEvent with voice?: 1 | 2, scope duration-shift reflow and ties per voice, and add a Voice 1 / 2 switcher in NotationPalette.',
  },
  {
    num: 3,
    track: 'Track A · Engraving & Sight-Reading',
    title: 'Piano Fingerings (1–5), Rolled Arpeggios & Grace Notes',
    impact: 'High Pedagogical Value',
    effort: 'Small–Medium',
    why: 'Pianists constantly annotate finger numbers (1 = thumb through 5 = pinky), wavy vertical arpeggio roll lines on wide chords, and quick ornamental grace notes (acciaccaturas) that play just before the beat.',
    files: [
      { path: 'src/music/types.ts', detail: 'Add fingering?: 1 | 2 | 3 | 4 | 5, arpeggiate?: boolean, and isGrace?: boolean to NoteEvent.' },
      { path: 'src/components/InfoInspectorPanel.tsx', detail: 'Add compact 1–5 fingering buttons and Arpeggio / Grace Note toggles inside the Inspector tab.' },
      { path: 'src/components/NotationGlyphs.tsx', detail: 'Add a wavy SVG ArpeggioGlyph and slashed small GraceNoteGlyph.' },
      { path: 'src/music/scoreOperations.ts', detail: 'Stagger chord onset times by ~32ms in resolveTiedPlaybackEvents when arpeggiate is true, and trigger grace notes 70ms early.' },
    ],
    prompt: 'Add piano fingering numbers (1–5), rolled chord arpeggio markings, and slashed grace notes (acciaccaturas). Let me toggle them in the Inspector for any selected note, engrave them cleanly in monochrome on GrandStaffCanvas, and perform arpeggio rolls and quick grace notes during grand piano playback and MIDI export.',
  },
  {
    num: 4,
    track: 'Track A · Engraving & Sight-Reading',
    title: 'Repeat Barlines, 1st/2nd Volta Endings & D.C. / Coda',
    impact: 'Form & Arrangement',
    effort: 'Medium',
    why: 'Piano repertoire relies heavily on repeated A/B sections with 1st and 2nd endings instead of copying 16 measures twice. Adding structural repeat barlines keeps sheet music compact and genuinely playable.',
    files: [
      { path: 'src/music/types.ts', detail: 'Add repeatStart?: boolean, repeatEnd?: boolean, and voltaEnding?: 1 | 2 to MeasureData.' },
      { path: 'src/music/scoreOperations.ts', detail: 'Unroll repeat ranges and 1st/2nd endings into chronological beat order inside resolveTiedPlaybackEvents.' },
      { path: 'src/components/GrandStaffCanvas.tsx', detail: 'Render double-dot repeat barlines and numbered horizontal volta brackets above the treble staff.' },
      { path: 'src/components/InfoInspectorPanel.tsx', detail: 'Add Repeat Start, Repeat End, and 1st/2nd Ending toggles to the Measure Inspector & Sections tab.' },
    ],
    prompt: 'Add musical repeat barlines (start/end repeats) and 1st/2nd volta ending brackets on measures. Engrave proper double-dot repeat barlines and volta brackets in GrandStaffCanvas, add measure controls in InfoInspectorPanel, and make playback + MIDI export unroll repeats accurately.',
  },
  {
    num: 5,
    track: 'Track A · Engraving & Sight-Reading',
    title: 'Mid-Piece Key Signature, Time Signature & Tempo Changes',
    impact: 'Extended Compositions',
    effort: 'Medium–Deep',
    why: 'Right now, key signature, time signature, and BPM are global to ScoreDocument. Longer sonatas or film cues modulate keys (e.g., C Major → A-flat Major), shift meter (4/4 → 3/4), or slow down with ritardando (rit.).',
    files: [
      { path: 'src/music/types.ts', detail: 'Add optional keyChange?: KeySignatureId, timeChange?: TimeSignature, and tempoChange?: number | "rit" to MeasureData.' },
      { path: 'src/music/scoreOperations.ts', detail: 'Compute cumulative beat offsets per measure instead of multiplying measureIndex * fixedBeatsPerMeasure.' },
      { path: 'src/music/audioEngine.ts', detail: 'Interpolate secPerBeat smoothly across tempo changes and ritardando bars in scheduleAhead().' },
      { path: 'src/components/GrandStaffCanvas.tsx', detail: 'Draw courtesy double barlines and inline key/meter/tempo glyphs at measure change boundaries.' },
    ],
    prompt: 'Support mid-piece key signature, time signature, and tempo changes (including ritardando) on any selected measure. Update MeasureData, refactor measure-to-beat timing in scoreOperations.ts and audioEngine.ts to handle variable measure lengths and tempos, and engrave courtesy changes at barlines.',
  },

  // TRACK B: EXPRESSION & PERFORMANCE
  {
    num: 6,
    track: 'Track B · Expressive Performance',
    title: 'Crescendo & Decrescendo Hairpins (< / >) with Live Swell',
    impact: 'Essential for Musicality',
    effort: 'Small–Medium',
    why: 'Real piano phrasing breathes continuously between pp and ff rather than jumping abruptly bar-by-bar. Spanning hairpins across measures gives composers true Romantic expression in both engraving and sound.',
    files: [
      { path: 'src/music/types.ts', detail: 'Add ScoreHairpin { id, type: "cresc" | "dim", startMeasure, startBeat, endMeasure, endBeat } on ScoreDocument.' },
      { path: 'src/music/scoreOperations.ts', detail: 'Interpolate note velocity linearly across active hairpin spans inside resolveTiedPlaybackEvents.' },
      { path: 'src/components/GrandStaffCanvas.tsx', detail: 'Render sleek tapered SVG wedge paths centered between the treble and bass staves (splitting cleanly across system breaks).' },
      { path: 'src/components/NotationPalette.tsx', detail: 'Add Cresc. (<) and Dim. (>) buttons in the Measure Expression section.' },
    ],
    prompt: 'Add crescendo (<) and decrescendo (>) dynamic hairpins that can span beats or measures between the treble and bass staves. Engrave clean SVG wedges (splitting cleanly across system breaks) and smoothly ramp note velocities during grand piano playback and MIDI export.',
  },
  {
    num: 7,
    track: 'Track B · Expressive Performance',
    title: 'Detailed Pedaling: Re-Pedal Notches, Half-Pedal & Una Corda',
    impact: 'Authentic Piano Touch',
    effort: 'Small–Medium',
    why: 'Concert pianists rarely hold the damper pedal for an entire unchanged measure—they lift and re-depress quickly on harmony changes (syncopated pedaling) and use una corda (soft pedal) for veiled color.',
    files: [
      { path: 'src/music/types.ts', detail: 'Extend measure pedaling with PedalEvent[] (beat-level down, lift-repress notch, half-pedal, unaCorda).' },
      { path: 'src/music/audioEngine.ts', detail: 'Mute ringing sustained voices at exact lift/notch timestamps and apply a gentle warm low-pass filter when unaCorda is active.' },
      { path: 'src/components/GrandStaffCanvas.tsx', detail: 'Draw modern continuous bracket pedal lines with crisp upward V-notches for re-pedaling.' },
    ],
    prompt: 'Upgrade the sustain pedal from a measure-wide toggle to beat-level pedal brackets with V-notch re-pedal lifts and an optional una corda (soft pedal) toggle. Update audioEngine.ts to release sustained strings cleanly at lift notches and warm the tone during una corda.',
  },
  {
    num: 8,
    track: 'Track B · Expressive Performance',
    title: 'Baroque & Romantic Ornaments (Trills, Mordents & Turns)',
    impact: 'Classical Repertoire',
    effort: 'Medium',
    why: 'Classical piano writing uses shorthand ornaments (tr, upper/lower mordent, turn) above notes so scores stay clean while playback automatically performs rapid diatonic alternations.',
    files: [
      { path: 'src/music/types.ts', detail: 'Add ornament?: "none" | "trill" | "mordent" | "turn" to NoteEvent.' },
      { path: 'src/music/scoreOperations.ts', detail: 'Expand ornamented notes into rapid key-aware diatonic 32nd-note playback events in resolveTiedPlaybackEvents.' },
      { path: 'src/components/NotationGlyphs.tsx', detail: 'Add crisp SVG glyphs for tr~~~, mordent, and turn symbols positioned above the staff.' },
    ],
    prompt: 'Add piano ornaments (trill, mordent, and turn) to NoteEvent and the Inspector panel. Render authentic monochrome ornament symbols above notes in NotationGlyphs.tsx and expand them into key-aware rapid alternations inside resolveTiedPlaybackEvents for both live playback and MIDI export.',
  },

  // TRACK C: AUDIO, HARDWARE MIDI & INTEROP
  {
    num: 9,
    track: 'Track C · Audio, Hardware & Interop',
    title: 'USB / Bluetooth MIDI Piano Keyboard Input (Web MIDI API)',
    impact: 'Essential for Pianists',
    effort: 'Small–Medium',
    why: 'Anyone who owns a digital piano (Yamaha, Roland, Kawai, Nord) can plug it in via USB and play directly into Partitura with 0ms latency, exact 128-level velocity, real sustain pedal CC64 capture, and 100% pitch accuracy.',
    files: [
      { path: 'src/music/webMidiInput.ts', detail: 'Create a new thin adapter wrapping navigator.requestMIDIAccess() to parse Note On (0x90), Note Off (0x80), and Sustain Pedal (CC64).' },
      { path: 'src/music/pianoTranscriber.ts', detail: 'Feed MIDI note events directly into transcribeRecordedNotesToScore()—reusing all existing chord, tie, and slur logic!' },
      { path: 'src/components/TopBar.tsx', detail: 'Add a compact MIDI device selector or live connection toggle inside the Record modal / Piano Keyboard bar.' },
    ],
    prompt: 'Add Web MIDI API support so I can plug in a USB or Bluetooth digital piano and play directly into Partitura. Create src/music/webMidiInput.ts to listen for Note On, Note Off, velocity, and CC64 sustain pedal, play through the Yamaha C5 grand piano engine in real time, and allow recording straight into transcribeRecordedNotesToScore.',
  },
  {
    num: 10,
    track: 'Track C · Audio, Hardware & Interop',
    title: 'Multi-Velocity Sample Layers & Sympathetic String Resonance',
    impact: 'Concert-Hall Realism',
    effort: 'Medium',
    why: 'Partitura currently loads one medium-forte velocity layer of the Salamander Yamaha C5 and shapes soft dynamics via a lowpass filter. Loading 3 real velocity layers (v3 soft, v8 medium, v15 fortissimo) plus subtle damper-pedal sympathetic resonance elevates the realism to a studio VST.',
    files: [
      { path: 'src/music/pianoSampler.ts', detail: 'Expand SALAMANDER_SAMPLES to index 3 velocity tiers per zone and return the matching layer + crossfade gain.' },
      { path: 'src/music/audioEngine.ts', detail: 'Load medium layer first for fast startup, lazy-load soft/loud layers in the background, and add a pedal-engaged sympathetic resonance bus.' },
    ],
    prompt: 'Upgrade pianoSampler.ts and audioEngine.ts to support 3 real Salamander Grand Piano velocity layers (soft, medium, loud) with progressive background preloading and subtle sympathetic string resonance when the sustain pedal is engaged.',
  },
  {
    num: 11,
    track: 'Track C · Audio, Hardware & Interop',
    title: 'MusicXML (.musicxml) Import & Export',
    impact: 'Pro Software Interop',
    effort: 'Medium–Deep',
    why: 'MIDI files capture timing and pitch, but lose enharmonic spelling (C# vs Db), slurs, ties, clefs, dynamics, and sections. MusicXML is the universal interchange format supported by MuseScore, Dorico, Sibelius, and Finale.',
    files: [
      { path: 'src/music/musicXml.ts', detail: 'Create pure exportScoreToMusicXML(score) serializer and importMusicXMLToScore(xmlString) DOMParser reader.' },
      { path: 'src/music/musicXml.test.ts', detail: 'Add round-trip tests verifying pitch, accidentals, ties, slurs, dynamics, and key/time signatures survive export → import.' },
      { path: 'src/components/ExportModal.tsx', detail: 'Add Export MusicXML (.musicxml) and Import MusicXML buttons beside MIDI and JSON.' },
    ],
    prompt: 'Add standard MusicXML (.musicxml) export and import so scores move seamlessly between Partitura and MuseScore/Dorico/Finale. Preserve grand staff clefs, key/time signatures, accidentals, ties, slurs, dynamics, and section marks, and add buttons in ExportModal.tsx with round-trip unit tests.',
  },
  {
    num: 12,
    track: 'Track C · Audio, Hardware & Interop',
    title: 'Chord-Symbol Lead Sheets & Roman-Numeral Analysis',
    impact: 'Songwriting & Theory',
    effort: 'Small',
    why: 'Pop, jazz, and film pianists think in chord progressions (Cmaj7 → Am7 → Dm9 → G13). Automatically analyzing each beat/bar using identifyChordLabel() and letting users pin chord symbols above the treble staff turns Partitura into a songwriting powerhouse.',
    files: [
      { path: 'src/music/types.ts', detail: 'Add chordSymbols?: Array<{ beat: number; symbol: string }> on MeasureData.' },
      { path: 'src/music/pianoTranscriber.ts', detail: 'Reuse and extend identifyChordLabel() to detect inversions and extensions across both staves.' },
      { path: 'src/components/GrandStaffCanvas.tsx', detail: 'Render clean serif/sans chord labels above the treble staff aligned to beat X coordinates.' },
      { path: 'src/components/InfoInspectorPanel.tsx', detail: 'Add an "Auto-Detect Chords" button in the Score & Inspector tabs.' },
    ],
    prompt: 'Add optional chord symbols above the treble staff (e.g., Cmaj7, Am7, F/C) with an "Auto-Detect Chords from Notes" button that analyzes both hands per measure using identifyChordLabel, plus manual editing in the Measure Inspector.',
  },

  // TRACK D: MICROPHONE & PRACTICE
  {
    num: 13,
    track: 'Track D · Live Recording & Practice',
    title: 'Neural Polyphonic Transcription Upgrade (Basic Pitch / ONNX)',
    impact: 'Studio-Grade Mic Accuracy',
    effort: 'Deep',
    why: 'Our zero-dependency FFT harmonic comb transcriber in pianoTranscriber.ts is fast and lightweight, but heavy sustain pedal washes in resonant rooms can still blur dense 6-note jazz chords. Integrating Spotify’s open-source Basic Pitch ONNX/TFJS model inside a Web Worker provides studio-grade acoustic transcription.',
    files: [
      { path: 'src/music/micRecorder.ts', detail: 'Buffer raw PCM audio frames during recording alongside live FFT preview so post-stop neural inference can run on the full clip.' },
      { path: 'src/music/neuralTranscriber.ts', detail: 'Create a Web Worker wrapper that runs Basic Pitch on recorded PCM and outputs RecordedNoteEvent[] into our existing transcribeRecordedNotesToScore()!' },
      { path: 'src/components/MicRecordModal.tsx', detail: 'Add a Fast FFT vs. High-Accuracy Neural toggle in the Record modal.' },
    ],
    prompt: 'Add an optional high-accuracy post-recording pass in MicRecordModal that buffers raw PCM audio during microphone recording and runs polyphonic pitch-and-onset refinement in a Web Worker before feeding RecordedNoteEvent[] into transcribeRecordedNotesToScore.',
  },
  {
    num: 14,
    track: 'Track D · Live Recording & Practice',
    title: 'Hands-Separate Practice Mode (Solo/Mute LH & RH) + Slow-Down Loop',
    impact: 'Daily Pianist Utility',
    effort: 'Small',
    why: 'When learning a piece they just composed or transcribed, pianists constantly mute the right hand so they can play the melody live over the left-hand accompaniment at 70% speed—or loop a tricky 2-bar passage.',
    files: [
      { path: 'src/music/audioEngine.ts', detail: 'Add setHandMute({ treble: boolean, bass: boolean }) and playbackSpeedMultiplier (0.5×–1.25×) without modifying the score’s engraved BPM.' },
      { path: 'src/components/TopBar.tsx', detail: 'Add subtle monochrome RH / LH mute toggles and a 50% / 75% / 100% practice speed selector next to Loop.' },
    ],
    prompt: 'Add a Hands-Separate Practice mode to playback: let me mute Right Hand (treble) or Left Hand (bass) independently and switch practice playback speed (50%, 75%, 100%) without altering the score’s written tempo marking.',
  },
];

const quickEditRows = [
  ['Change the default startup piece', 'src/music/sketchStore.ts → createDefaultLibrary() & src/music/templates.ts'],
  ['Add a new starter template (e.g., Jazz Ballad)', 'src/music/templates.ts → add factory fn + entry in SCORE_TEMPLATES[]'],
  ['Adjust default tempo or BPM min/max bounds', 'src/components/TopBar.tsx (lines 200–228) & src/music/audioEngine.ts'],
  ['Add or remap keyboard shortcuts', 'src/App.tsx → global window.addEventListener("keydown", ...) (lines 640–725)'],
  ['Change note spacing or measures per row', 'src/components/GrandStaffCanvas.tsx → MEASURES_PER_SYSTEM & layout constants'],
  ['Tweak slur or tie arc curvature & thickness', 'src/components/NotationGlyphs.tsx → buildTieArcPath() & buildSlurArcPath()'],
  ['Adjust legato overlap for slurred playback', 'src/music/scoreOperations.ts → resolveTiedPlaybackEvents() (gateBeats * 1.04)'],
  ['Tune grand piano reverb, warmth, or stereo width', 'src/music/audioEngine.ts → ensureContext() & src/music/pianoSampler.ts'],
  ['Adjust microphone chord window or slur gap', 'src/music/pianoTranscriber.ts → chordWindowSec (65ms) & legatoGapSec (55ms)'],
  ['Change 88-key automatic 8va / 8vb thresholds', 'src/music/theory.ts → getDisplayPitchAndOttava()'],
  ['Modify monochrome colors or typography', 'src/index.css & Tailwind classes across src/components/*.tsx'],
  ['Add another export format (e.g., SVG / MusicXML)', 'src/components/ExportModal.tsx + new pure serializer in src/music/'],
];

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Partitura — Piano Enhancement Playbook &amp; Prompt Guide</title>
<style>
  @page {
    size: letter;
    margin: 0.72in 0.68in 0.76in 0.68in;
    @top-left {
      content: "PARTITURA · PIANO ENHANCEMENT PLAYBOOK";
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 7.2pt;
      font-weight: 600;
      letter-spacing: 0.09em;
      color: #78716C;
      border-bottom: 0.6pt solid #E7E5E4;
      padding-bottom: 4pt;
    }
    @top-right {
      content: string(section-name);
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 7.2pt;
      color: #57534E;
      border-bottom: 0.6pt solid #E7E5E4;
      padding-bottom: 4pt;
    }
    @bottom-left {
      content: "Utilitarian Roadmap · Prompts & Exact File Map";
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 7.2pt;
      color: #78716C;
      border-top: 0.6pt solid #E7E5E4;
      padding-top: 4pt;
    }
    @bottom-right {
      content: counter(page) " / " counter(pages);
      font-family: ui-monospace, monospace;
      font-size: 7.5pt;
      color: #44403C;
      border-top: 0.6pt solid #E7E5E4;
      padding-top: 4pt;
    }
  }
  @page :first {
    margin: 0;
    @top-left { content: none; }
    @top-right { content: none; }
    @bottom-left { content: none; }
    @bottom-right { content: none; }
  }

  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 9.2pt;
    line-height: 1.48;
    color: #1C1917;
    background: #FFFFFF;
  }

  /* Editorial Warm-Ivory + Obsidian Cover */
  .cover {
    width: 8.5in;
    height: 11in;
    background: #FAF9F6;
    color: #18181B;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    page-break-after: always;
    position: relative;
    overflow: hidden;
  }
  .cover-band {
    background: #141518;
    color: #FAF9F6;
    padding: 0.85in 0.82in 0.62in 0.82in;
  }
  .cover-kicker {
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #A8A29E;
    margin-bottom: 14pt;
  }
  .cover-title {
    font-family: "Georgia", serif;
    font-size: 35pt;
    font-weight: 700;
    line-height: 1.08;
    letter-spacing: -0.02em;
    margin: 0 0 14pt 0;
    color: #FFFFFF;
  }
  .cover-lead {
    font-size: 12pt;
    line-height: 1.5;
    color: #D6D3D1;
    max-width: 5.9in;
    margin: 0;
  }
  .cover-body {
    padding: 0.5in 0.82in 0.45in 0.82in;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .track-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12pt;
  }
  .track-card {
    background: #FFFFFF;
    border: 1pt solid #E7E5E4;
    border-top: 2.5pt solid #18181B;
    border-radius: 6pt;
    padding: 13pt 14pt;
  }
  .track-letter {
    font-family: ui-monospace, monospace;
    font-size: 8pt;
    font-weight: 700;
    color: #78716C;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .track-name {
    font-family: "Georgia", serif;
    font-size: 12pt;
    font-weight: 700;
    color: #141518;
    margin: 3pt 0 5pt 0;
  }
  .track-desc {
    font-size: 8.6pt;
    color: #57534E;
    margin: 0;
    line-height: 1.44;
  }
  .cover-howto {
    background: #F4F3EF;
    border: 1pt solid #E7E5E4;
    border-radius: 6pt;
    padding: 13pt 16pt;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14pt;
  }
  .howto-step {
    font-size: 8.4pt;
    color: #44403C;
  }
  .howto-num {
    font-family: ui-monospace, monospace;
    font-size: 13pt;
    font-weight: 700;
    color: #141518;
    display: block;
    margin-bottom: 2pt;
  }
  .cover-foot {
    padding: 14pt 0.82in;
    border-top: 1pt solid #E7E5E4;
    display: flex;
    justify-content: space-between;
    font-size: 8.2pt;
    color: #78716C;
    background: #FAF9F6;
  }

  /* Section Headings */
  .section-page {
    page-break-before: always;
  }
  .sec-eyebrow {
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #78716C;
    margin-bottom: 3pt;
  }
  h1 {
    font-family: "Georgia", serif;
    font-size: 20pt;
    font-weight: 700;
    color: #141518;
    margin: 0 0 8pt 0;
    padding-bottom: 6pt;
    border-bottom: 1.5pt solid #141518;
    string-set: section-name content();
  }
  .sec-intro {
    font-size: 9.4pt;
    color: #44403C;
    margin: 0 0 12pt 0;
  }

  /* Upgrade Cards */
  .upgrade-card {
    border: 0.9pt solid #E7E5E4;
    border-radius: 7pt;
    background: #FFFFFF;
    padding: 11pt 13pt;
    margin-bottom: 11pt;
    page-break-inside: avoid;
    break-inside: avoid;
    box-shadow: 0 1pt 2pt rgba(20, 21, 24, 0.04);
  }
  .card-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10pt;
    margin-bottom: 6pt;
    padding-bottom: 6pt;
    border-bottom: 0.6pt solid #F0EFEA;
  }
  .card-num-wrap {
    display: flex;
    align-items: center;
    gap: 9pt;
  }
  .card-num {
    width: 24pt;
    height: 24pt;
    border-radius: 5pt;
    background: #141518;
    color: #FFFFFF;
    font-family: ui-monospace, monospace;
    font-size: 10pt;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .card-track {
    font-size: 7.4pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: #78716C;
  }
  .card-title {
    font-family: "Georgia", serif;
    font-size: 11.4pt;
    font-weight: 700;
    color: #141518;
    margin: 1pt 0 0 0;
    line-height: 1.22;
  }
  .card-meta {
    display: flex;
    gap: 4pt;
    flex-shrink: 0;
  }
  .meta-chip {
    font-size: 7.4pt;
    font-weight: 600;
    padding: 2pt 6pt;
    border-radius: 3.5pt;
    white-space: nowrap;
  }
  .meta-impact {
    background: #18181B;
    color: #FFFFFF;
  }
  .meta-effort {
    background: #F4F3EF;
    color: #44403C;
    border: 0.6pt solid #D6D3D1;
  }
  .card-why {
    font-size: 8.8pt;
    color: #292524;
    margin: 0 0 8pt 0;
    line-height: 1.46;
  }
  .card-grid {
    display: grid;
    grid-template-columns: 1.15fr 1fr;
    gap: 10pt;
  }
  .sub-label {
    font-size: 7.2pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #57534E;
    margin-bottom: 4pt;
  }
  .file-list {
    margin: 0;
    padding-left: 12pt;
    font-size: 8pt;
    line-height: 1.42;
    color: #292524;
  }
  .file-list li { margin-bottom: 3pt; }
  .file-note { color: #57534E; }
  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 7.7pt;
    background: #F4F3EF;
    color: #141518;
    padding: 0.7pt 3pt;
    border-radius: 2.5pt;
    border: 0.4pt solid #E7E5E4;
  }
  .prompt-box {
    background: #FAF9F6;
    border: 0.8pt solid #D6D3D1;
    border-left: 2.8pt solid #18181B;
    border-radius: 4pt;
    padding: 7pt 9pt;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 7.5pt;
    line-height: 1.45;
    color: #1C1917;
  }

  .matrix-svg { display: block; margin: 10pt 0 14pt 0; }

  /* Quick-Edit Table */
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8.3pt;
    margin-top: 8pt;
  }
  th {
    background: #141518;
    color: #FFFFFF;
    text-align: left;
    padding: 6.5pt 9pt;
    font-size: 7.8pt;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  td {
    padding: 6pt 9pt;
    border-bottom: 0.6pt solid #E7E5E4;
    vertical-align: top;
  }
  tr:nth-child(even) td { background: #FAF9F6; }
  .tip-banner {
    margin-top: 14pt;
    background: #141518;
    color: #FAF9F6;
    border-radius: 6pt;
    padding: 12pt 14pt;
    page-break-inside: avoid;
  }
  .tip-banner h3 {
    font-family: "Georgia", serif;
    font-size: 11pt;
    margin: 0 0 4pt 0;
    color: #FFFFFF;
  }
  .tip-banner p {
    font-size: 8.5pt;
    color: #D6D3D1;
    margin: 0;
    line-height: 1.48;
  }
</style>
</head>
<body>

<!-- ==================== COVER ==================== -->
<section class="cover">
  <div class="cover-band">
    <div class="cover-kicker">Partitura · Studio Roadmap &amp; Prompt Playbook</div>
    <h1 class="cover-title" style="border:none; padding:0; color:#FFF;">Piano Enhancement Playbook</h1>
    <p class="cover-lead">
      A practical, visually organized guide to elevating Partitura for serious piano composition—pairing 14 high-leverage musical upgrades with exact repository file targets and copy-paste prompts.
    </p>
  </div>

  <div class="cover-body">
    <div class="track-grid">
      <div class="track-card">
        <div class="track-letter">Track A · Upgrades 01–05</div>
        <div class="track-name">Engraving &amp; Sight-Reading</div>
        <p class="track-desc">Automatic note beaming, independent Voice 1/2 per hand, piano fingerings, rolled arpeggios, repeat barlines, and mid-piece key/meter shifts.</p>
      </div>
      <div class="track-card">
        <div class="track-letter">Track B · Upgrades 06–08</div>
        <div class="track-name">Expressive Performance</div>
        <p class="track-desc">Continuous crescendo/decrescendo hairpins, half-pedal &amp; re-pedal notches, una corda color, and classical ornaments (trills, mordents, turns).</p>
      </div>
      <div class="track-card">
        <div class="track-letter">Track C · Upgrades 09–12</div>
        <div class="track-name">Audio, MIDI &amp; Interop</div>
        <p class="track-desc">Zero-latency USB/Bluetooth MIDI piano input, 3-layer velocity sampling with sympathetic resonance, MusicXML import/export, and chord lead sheets.</p>
      </div>
      <div class="track-card">
        <div class="track-letter">Track D · Upgrades 13–14</div>
        <div class="track-name">Recording &amp; Practice</div>
        <p class="track-desc">Neural post-recording transcription refinement, hands-separate LH/RH mute mode, and tempo slow-down practice loops.</p>
      </div>
    </div>

    <div class="cover-howto">
      <div class="howto-step">
        <span class="howto-num">01 · Pick a Priority</span>
        Use the Impact vs. Effort matrix on page 2 to choose the fastest musical win for your workflow.
      </div>
      <div class="howto-step">
        <span class="howto-num">02 · Inspect Target Files</span>
        Every card names the exact TypeScript modules and symbols involved so edits stay cleanly layered.
      </div>
      <div class="howto-step">
        <span class="howto-num">03 · Copy &amp; Prompt</span>
        Paste the pre-tuned prompt verbatim (or customize it) to build each upgrade cleanly without breaking tests.
      </div>
    </div>
  </div>

  <div class="cover-foot">
    <span>Repository Path: <code>docs/Partitura_Piano_Enhancement_Playbook.pdf</code></span>
    <span>14 Piano Upgrades · Copy-Paste Prompts · Quick-Edit Map</span>
  </div>
</section>

<!-- ==================== PRIORITY MATRIX ==================== -->
<section class="section-page">
  <div class="sec-eyebrow">Overview &amp; Sequencing</div>
  <h1>Impact vs. Complexity Priority Matrix</h1>
  <p class="sec-intro">
    Not every improvement requires a major architectural rewrite. Start in the top-left quadrant (<strong>High-Impact Quick Wins</strong>) to transform sight-reading, musicality, and hardware playability in a single focused session each, then graduate to multi-voice counterpoint and MusicXML interoperability.
  </p>

  ${matrixSvg}

  <div class="sec-eyebrow" style="margin-top:14pt;">Track A · Engraving &amp; Sight-Reading</div>
  ${upgrades.slice(0, 2).map(upgradeCard).join('')}
</section>

<section class="section-page">
  <div class="sec-eyebrow">Track A · Engraving &amp; Sight-Reading (Continued)</div>
  <h1>Multi-Section Forms, Ornaments &amp; Meter Changes</h1>
  ${upgrades.slice(2, 5).map(upgradeCard).join('')}
</section>

<section class="section-page">
  <div class="sec-eyebrow">Track B · Expressive Piano Performance</div>
  <h1>Hairpins, Advanced Pedaling &amp; Classical Ornaments</h1>
  <p class="sec-intro">
    Great piano music lives between the notes: dynamic swells, subtle damper pedaling on harmonic changes, and delicate melodic ornaments. Each upgrade below extends both the SVG engraver and <code>resolveTiedPlaybackEvents()</code> so what you see on paper is exactly what you hear on the grand piano.
  </p>
  ${upgrades.slice(5, 8).map(upgradeCard).join('')}
</section>

<section class="section-page">
  <div class="sec-eyebrow">Track C · Concert Audio, Hardware MIDI &amp; Interop</div>
  <h1>Digital Piano Input, Multi-Layer Samples &amp; MusicXML</h1>
  <p class="sec-intro">
    Connect Partitura to real studio gear and industry notation software. Because Partitura already separates pure musical data (<code>ScoreDocument</code>) from audio I/O, plugging in a USB keyboard or MusicXML converter requires zero changes to the Grand Staff layout engine.
  </p>
  ${upgrades.slice(8, 11).map(upgradeCard).join('')}
</section>

<section class="section-page">
  <div class="sec-eyebrow">Track C &amp; D · Theory, Neural Mic &amp; Daily Practice</div>
  <h1>Lead Sheets, Neural Transcription &amp; Practice Studio</h1>
  ${upgrades.slice(11, 14).map(upgradeCard).join('')}
</section>

<!-- ==================== QUICK-EDIT CHEAT SHEET ==================== -->
<section class="section-page">
  <div class="sec-eyebrow">Utilitarian Quick Reference</div>
  <h1>Everyday Quick-Edit File Map</h1>
  <p class="sec-intro">
    Want to make a quick tweak yourself without hunting through 27 source files? Match your goal on the left to the exact file and symbol on the right.
  </p>

  <table>
    <thead>
      <tr>
        <th style="width:42%">What You Want to Change</th>
        <th style="width:58%">Exact File &amp; Symbol to Edit</th>
      </tr>
    </thead>
    <tbody>
      ${quickEditRows
        .map(
          ([goal, target]) =>
            `<tr><td><strong>${goal}</strong></td><td><code>${target}</code></td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <div class="tip-banner">
    <h3>Golden Prompting Formula for Partitura</h3>
    <p>
      Whenever you ask for a new piano feature, always follow this 3-part recipe: <strong>(1) Musical behavior</strong> ("Add beamed eighth notes grouped per beat"), <strong>(2) Playback &amp; MIDI parity</strong> ("reflect the change inside <code>resolveTiedPlaybackEvents</code> so both grand piano playback and MIDI export stay in sync"), and <strong>(3) Test guard</strong> ("add a unit test in <code>src/music/*.test.ts</code> and verify with <code>npm run lint</code>"). Keeping pure music logic decoupled in <code>src/music/</code> ensures every new feature stays rock-solid.
    </p>
  </div>
</section>

</body>
</html>
`;

fs.mkdirSync('.playwright-cli', { recursive: true });
fs.writeFileSync('.playwright-cli/playbook.html', html, 'utf8');
console.log('Wrote .playwright-cli/playbook.html (' + html.length + ' bytes)');
