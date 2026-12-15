import fs from 'node:fs';
import path from 'node:path';

/**
 * Lightweight, deterministic TypeScript syntax highlighter for print textbook PDF.
 * Produces clean monochrome-editorial + subtle steel-slate semantic spans.
 */
function highlightTS(code) {
  const esc = (s) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const keywords = new Set([
    'import', 'export', 'from', 'type', 'interface', 'const', 'let', 'var',
    'function', 'return', 'if', 'else', 'for', 'while', 'switch', 'case',
    'default', 'break', 'continue', 'class', 'private', 'public', 'readonly',
    'new', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'as', 'of',
    'in', 'typeof', 'keyof', 'extends', 'implements', 'void', 'null',
    'undefined', 'true', 'false', 'never', 'unknown', 'boolean', 'number', 'string',
  ]);

  const tokenRe =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  let out = '';
  let last = 0;
  let m;
  while ((m = tokenRe.exec(code)) !== null) {
    if (m.index > last) out += esc(code.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('//') || tok.startsWith('/*')) {
      out += `<span class="tk-cm">${esc(tok)}</span>`;
    } else if (tok.startsWith("'") || tok.startsWith('"') || tok.startsWith('`')) {
      out += `<span class="tk-str">${esc(tok)}</span>`;
    } else if (/^\d/.test(tok)) {
      out += `<span class="tk-num">${esc(tok)}</span>`;
    } else if (keywords.has(tok)) {
      out += `<span class="tk-kw">${esc(tok)}</span>`;
    } else if (/^[A-Z][A-Za-z0-9_]*$/.test(tok)) {
      out += `<span class="tk-ty">${esc(tok)}</span>`;
    } else {
      out += esc(tok);
    }
    last = m.index + tok.length;
  }
  if (last < code.length) out += esc(code.slice(last));
  return out;
}

function codeBlock(title, filename, code) {
  return `
  <div class="code-box">
    <div class="code-header">
      <span class="code-title">${title}</span>
      <span class="code-file">${filename}</span>
    </div>
    <pre><code>${highlightTS(code.trim())}</code></pre>
  </div>`;
}

function callout(kind, title, body) {
  const icons = {
    note: 'KEY PRINCIPLE',
    tip: 'ANDROID GUIDE ANALOGY',
    warn: 'COMMON PITFALL',
    lab: 'TRY IT YOURSELF · DUMMY PROGRAM',
  };
  return `
  <div class="callout callout-${kind}">
    <div class="callout-label">${icons[kind] || 'NOTE'} — ${title}</div>
    <div class="callout-body">${body}</div>
  </div>`;
}

function objectives(items, files) {
  return `
  <div class="objectives-box">
    <div class="obj-col">
      <div class="obj-heading">What You Will Learn</div>
      <ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>
    </div>
    <div class="obj-col obj-files">
      <div class="obj-heading">Partitura Files Covered</div>
      <ul>${files.map((f) => `<li><code>${f}</code></li>`).join('')}</ul>
    </div>
  </div>`;
}

const archDiagramSvg = `
<svg viewBox="0 0 720 275" width="100%" xmlns="http://www.w3.org/2000/svg" class="diagram-svg">
  <defs>
    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#3F3F46"/>
    </marker>
  </defs>
  <!-- Layer 4: UI -->
  <rect x="16" y="12" width="688" height="58" rx="6" fill="#FFFFFF" stroke="#18181B" stroke-width="1.4"/>
  <text x="28" y="31" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="#18181B" letter-spacing="0.06em">LAYER 4 · PRESENTATION &amp; SVG ENGRAVING (src/components/*)</text>
  <text x="28" y="49" font-family="ui-monospace, monospace" font-size="9.5" fill="#52525B">TopBar · NotationPalette · GrandStaffCanvas · NotationGlyphs · PianoKeyboard · InfoInspectorPanel · MicRecordModal</text>
  <text x="28" y="62" font-family="system-ui, sans-serif" font-size="9" fill="#71717A">Stateless rendering &amp; pointer capture — emits typed callbacks upward, never mutates score directly.</text>

  <!-- Arrow 4 -> 3 -->
  <line x1="360" y1="70" x2="360" y2="88" stroke="#3F3F46" stroke-width="1.3" marker-end="url(#arr)"/>
  <text x="370" y="83" font-family="system-ui, sans-serif" font-size="8.5" fill="#52525B">Typed Events / Callbacks</text>

  <!-- Layer 3: Orchestrator -->
  <rect x="16" y="90" width="688" height="46" rx="6" fill="#F4F4F5" stroke="#27272A" stroke-width="1.2"/>
  <text x="28" y="109" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="#18181B" letter-spacing="0.06em">LAYER 3 · APPLICATION STATE ORCHESTRATOR (src/App.tsx)</text>
  <text x="28" y="126" font-family="system-ui, sans-serif" font-size="9.2" fill="#3F3F46">Single source of truth (ScoreDocument, Undo/Redo stacks, SketchLibrary, Keyboard Shortcuts, scoreRef fresh-closure guard)</text>

  <!-- Arrows 3 -> 2 -->
  <line x1="210" y1="136" x2="210" y2="154" stroke="#3F3F46" stroke-width="1.3" marker-end="url(#arr)"/>
  <line x1="510" y1="136" x2="510" y2="154" stroke="#3F3F46" stroke-width="1.3" marker-end="url(#arr)"/>

  <!-- Layer 2: Side-Effects & Hardware -->
  <rect x="16" y="156" width="334" height="48" rx="6" fill="#FAFAFA" stroke="#52525B" stroke-width="1.1"/>
  <text x="28" y="174" font-family="system-ui, sans-serif" font-size="10" font-weight="700" fill="#18181B">LAYER 2A · HARDWARE &amp; AUDIO I/O</text>
  <text x="28" y="191" font-family="ui-monospace, monospace" font-size="9" fill="#52525B">audioEngine.ts · micRecorder.ts (Web Audio &amp; Mic)</text>

  <rect x="370" y="156" width="334" height="48" rx="6" fill="#FAFAFA" stroke="#52525B" stroke-width="1.1"/>
  <text x="382" y="174" font-family="system-ui, sans-serif" font-size="10" font-weight="700" fill="#18181B">LAYER 2B · PERSISTENCE &amp; EXPORT</text>
  <text x="382" y="191" font-family="ui-monospace, monospace" font-size="9" fill="#52525B">sketchStore.ts (localStorage) · midiExport.ts (.mid)</text>

  <!-- Arrows 2 -> 1 -->
  <line x1="210" y1="204" x2="210" y2="219" stroke="#3F3F46" stroke-width="1.3" marker-end="url(#arr)"/>
  <line x1="510" y1="204" x2="510" y2="219" stroke="#3F3F46" stroke-width="1.3" marker-end="url(#arr)"/>

  <!-- Layer 1: Pure Domain -->
  <rect x="16" y="221" width="688" height="46" rx="6" fill="#18181B" stroke="#18181B" stroke-width="1.4"/>
  <text x="28" y="240" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF" letter-spacing="0.06em">LAYER 1 · PURE TYPESCRIPT DOMAIN CORE (ZERO DOM / ZERO REACT · 100% UNIT TESTED)</text>
  <text x="28" y="256" font-family="ui-monospace, monospace" font-size="9.5" fill="#D4D4D8">types.ts · theory.ts · scoreOperations.ts · pianoSampler.ts · pianoTranscriber.ts · templates.ts</text>
</svg>`;

const dspDiagramSvg = `
<svg viewBox="0 0 720 112" width="100%" xmlns="http://www.w3.org/2000/svg" class="diagram-svg">
  <defs>
    <marker id="arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#18181B"/>
    </marker>
  </defs>
  <g font-family="system-ui, sans-serif">
    <rect x="8" y="18" width="106" height="72" rx="5" fill="#18181B"/>
    <text x="61" y="42" text-anchor="middle" font-size="9.5" font-weight="700" fill="#FFF">1. Raw Mic</text>
    <text x="61" y="57" text-anchor="middle" font-size="8.2" fill="#D4D4D8">getUserMedia</text>
    <text x="61" y="70" text-anchor="middle" font-size="8" fill="#A1A1AA">No AEC / NS / AGC</text>

    <line x1="114" y1="54" x2="129" y2="54" stroke="#18181B" stroke-width="1.3" marker-end="url(#arr2)"/>

    <rect x="131" y="18" width="108" height="72" rx="5" fill="#FAFAFA" stroke="#18181B" stroke-width="1.1"/>
    <text x="185" y="42" text-anchor="middle" font-size="9.5" font-weight="700" fill="#18181B">2. 8192-pt FFT</text>
    <text x="185" y="57" text-anchor="middle" font-size="8.2" fill="#52525B">AnalyserNode</text>
    <text x="185" y="70" text-anchor="middle" font-size="8" fill="#71717A">~5.4 Hz/bin</text>

    <line x1="239" y1="54" x2="254" y2="54" stroke="#18181B" stroke-width="1.3" marker-end="url(#arr2)"/>

    <rect x="256" y="18" width="118" height="72" rx="5" fill="#FAFAFA" stroke="#18181B" stroke-width="1.1"/>
    <text x="315" y="40" text-anchor="middle" font-size="9.5" font-weight="700" fill="#18181B">3. Spectral OMP</text>
    <text x="315" y="55" text-anchor="middle" font-size="8.2" fill="#52525B">Harmonic Comb +</text>
    <text x="315" y="68" text-anchor="middle" font-size="8" fill="#71717A">Octave / Chord Split</text>

    <line x1="374" y1="54" x2="389" y2="54" stroke="#18181B" stroke-width="1.3" marker-end="url(#arr2)"/>

    <rect x="391" y="18" width="108" height="72" rx="5" fill="#FAFAFA" stroke="#18181B" stroke-width="1.1"/>
    <text x="445" y="40" text-anchor="middle" font-size="9.5" font-weight="700" fill="#18181B">4. Note Tracker</text>
    <text x="445" y="55" text-anchor="middle" font-size="8.2" fill="#52525B">2-Frame Debounce</text>
    <text x="445" y="68" text-anchor="middle" font-size="8" fill="#71717A">+ Re-Attack Split</text>

    <line x1="499" y1="54" x2="514" y2="54" stroke="#18181B" stroke-width="1.3" marker-end="url(#arr2)"/>

    <rect x="516" y="18" width="196" height="72" rx="5" fill="#F4F4F5" stroke="#18181B" stroke-width="1.3"/>
    <text x="614" y="38" text-anchor="middle" font-size="9.5" font-weight="700" fill="#18181B">5. Musical Transcriber</text>
    <text x="614" y="53" text-anchor="middle" font-size="8.2" fill="#3F3F46">Chord Snap (65ms) · Clef Split</text>
    <text x="614" y="66" text-anchor="middle" font-size="8.2" fill="#3F3F46">Barline Ties · Legato Slurs</text>
    <text x="614" y="79" text-anchor="middle" font-size="8" fill="#52525B">→ Immutable ScoreDocument</text>
  </g>
</svg>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Partitura: TypeScript &amp; Frontend Architecture Textbook</title>
<style>
  @page {
    size: letter;
    margin: 0.78in 0.72in 0.82in 0.72in;
    @top-left {
      content: "PARTITURA · TYPESCRIPT & CODE STRUCTURING GUIDE";
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 7.5pt;
      letter-spacing: 0.08em;
      color: #71717A;
      border-bottom: 0.5pt solid #E4E4E7;
      padding-bottom: 5pt;
      margin-bottom: 10pt;
    }
    @top-right {
      content: string(chapter-title);
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 7.5pt;
      color: #52525B;
      border-bottom: 0.5pt solid #E4E4E7;
      padding-bottom: 5pt;
      margin-bottom: 10pt;
    }
    @bottom-left {
      content: "Engineering Textbook · Real Codebase Edition";
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 7.5pt;
      color: #71717A;
      border-top: 0.5pt solid #E4E4E7;
      padding-top: 5pt;
    }
    @bottom-right {
      content: "Page " counter(page) " of " counter(pages);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 7.5pt;
      color: #3F3F46;
      border-top: 0.5pt solid #E4E4E7;
      padding-top: 5pt;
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
    padding: 0;
    font-family: "Georgia", "Times New Roman", serif;
    font-size: 10pt;
    line-height: 1.56;
    color: #18181B;
    background: #FFFFFF;
  }

  /* Cover Page */
  .cover {
    width: 8.5in;
    height: 11in;
    background: #111214;
    color: #FAFAFA;
    padding: 0.9in 0.85in;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    page-break-after: always;
    position: relative;
  }
  .cover-eyebrow {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 9pt;
    font-weight: 600;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #A1A1AA;
    border-left: 2.5pt solid #FFFFFF;
    padding-left: 10pt;
  }
  .cover-title {
    font-family: "Georgia", serif;
    font-size: 38pt;
    font-weight: 700;
    line-height: 1.08;
    letter-spacing: -0.02em;
    margin: 22pt 0 14pt 0;
    color: #FFFFFF;
  }
  .cover-subtitle {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 13.5pt;
    font-weight: 400;
    line-height: 1.48;
    color: #D4D4D8;
    max-width: 5.8in;
    margin: 0 0 28pt 0;
  }
  .cover-stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10pt;
    margin: 18pt 0 28pt 0;
  }
  .cover-stat {
    border: 1pt solid #27272A;
    background: #18181B;
    border-radius: 6pt;
    padding: 11pt 12pt;
  }
  .cover-stat-num {
    font-family: ui-monospace, monospace;
    font-size: 17pt;
    font-weight: 700;
    color: #FFFFFF;
  }
  .cover-stat-lbl {
    font-family: system-ui, sans-serif;
    font-size: 8pt;
    color: #A1A1AA;
    margin-top: 3pt;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .cover-card {
    background: #18181B;
    border: 1pt solid #27272A;
    border-radius: 8pt;
    padding: 16pt 18pt;
  }
  .cover-card-title {
    font-family: system-ui, sans-serif;
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #A1A1AA;
    margin-bottom: 10pt;
  }
  .cover-topics {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6pt 18pt;
    font-family: system-ui, sans-serif;
    font-size: 9.5pt;
    color: #E4E4E7;
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .cover-topics li::before {
    content: "▪ ";
    color: #71717A;
  }
  .cover-footer {
    border-top: 1pt solid #27272A;
    padding-top: 14pt;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-family: system-ui, sans-serif;
    font-size: 8.5pt;
    color: #A1A1AA;
  }
  .cover code {
    background: #27272A;
    color: #FAFAFA;
    border: 0.6pt solid #3F3F46;
  }

  /* Headings & Chapter Breaks */
  .chapter {
    page-break-before: always;
  }
  .chapter-num {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #52525B;
    margin-bottom: 4pt;
  }
  h1 {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 21pt;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.18;
    color: #111214;
    margin: 0 0 12pt 0;
    padding-bottom: 8pt;
    border-bottom: 1.6pt solid #18181B;
    string-set: chapter-title content();
  }
  h2 {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 13pt;
    font-weight: 700;
    color: #18181B;
    margin: 18pt 0 7pt 0;
    page-break-after: avoid;
  }
  h3 {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 10.5pt;
    font-weight: 700;
    color: #27272A;
    margin: 13pt 0 5pt 0;
    page-break-after: avoid;
  }
  p { margin: 0 0 8.5pt 0; text-align: left; }
  ul, ol { margin: 4pt 0 10pt 0; padding-left: 18pt; }
  li { margin-bottom: 3.5pt; }

  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 8.6pt;
    background: #F4F4F5;
    color: #18181B;
    padding: 0.8pt 3.5pt;
    border-radius: 3pt;
    border: 0.4pt solid #E4E4E7;
  }

  /* Objectives Box (Android Guide style) */
  .objectives-box {
    display: grid;
    grid-template-columns: 1.45fr 1fr;
    gap: 14pt;
    background: #FAFAFA;
    border: 1pt solid #D4D4D8;
    border-top: 2.5pt solid #18181B;
    border-radius: 5pt;
    padding: 11pt 13pt;
    margin: 10pt 0 15pt 0;
    page-break-inside: avoid;
  }
  .obj-heading {
    font-family: system-ui, sans-serif;
    font-size: 8.2pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #18181B;
    margin-bottom: 5pt;
  }
  .objectives-box ul {
    margin: 0;
    padding-left: 14pt;
    font-family: system-ui, sans-serif;
    font-size: 8.8pt;
    line-height: 1.45;
    color: #3F3F46;
  }
  .obj-files {
    border-left: 0.8pt solid #E4E4E7;
    padding-left: 12pt;
  }

  /* Code Boxes */
  .code-box {
    border: 0.9pt solid #D4D4D8;
    border-radius: 5pt;
    overflow: hidden;
    margin: 10pt 0 13pt 0;
    page-break-inside: avoid;
    background: #FAFAFA;
  }
  .code-header {
    background: #18181B;
    color: #FAFAFA;
    padding: 5.5pt 10pt;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-family: system-ui, sans-serif;
    font-size: 8.2pt;
  }
  .code-title { font-weight: 600; }
  .code-file {
    font-family: ui-monospace, monospace;
    font-size: 7.8pt;
    color: #A1A1AA;
  }
  pre {
    margin: 0;
    padding: 9pt 11pt;
    overflow-x: hidden;
    white-space: pre-wrap;
    word-break: break-word;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 7.9pt;
    line-height: 1.44;
    color: #18181B;
    background: #FAFAFA;
  }
  pre code {
    background: transparent;
    border: none;
    padding: 0;
    font-size: inherit;
    color: inherit;
  }
  .tk-kw { color: #111214; font-weight: 700; }
  .tk-ty { color: #334155; font-weight: 600; }
  .tk-str { color: #3F3F46; font-style: italic; }
  .tk-num { color: #0F172A; font-weight: 600; }
  .tk-cm { color: #71717A; font-style: italic; }

  /* Callout Boxes */
  .callout {
    border-left: 3pt solid #18181B;
    background: #F4F4F5;
    padding: 9pt 12pt;
    margin: 10pt 0 13pt 0;
    border-radius: 0 5pt 5pt 0;
    page-break-inside: avoid;
  }
  .callout-warn {
    border-left-color: #52525B;
    background: #FAFAFA;
    border-top: 0.6pt solid #D4D4D8;
    border-right: 0.6pt solid #D4D4D8;
    border-bottom: 0.6pt solid #D4D4D8;
  }
  .callout-lab {
    border-left-color: #111214;
    background: #FFFFFF;
    border: 1pt solid #18181B;
    border-left-width: 4pt;
    border-radius: 5pt;
  }
  .callout-label {
    font-family: system-ui, sans-serif;
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: #111214;
    margin-bottom: 4pt;
  }
  .callout-body {
    font-family: system-ui, sans-serif;
    font-size: 9pt;
    line-height: 1.48;
    color: #27272A;
  }

  /* Tables */
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 9pt 0 13pt 0;
    font-family: system-ui, sans-serif;
    font-size: 8.4pt;
    page-break-inside: avoid;
  }
  th {
    background: #18181B;
    color: #FFFFFF;
    text-align: left;
    padding: 6pt 8pt;
    font-weight: 600;
    font-size: 8pt;
    letter-spacing: 0.03em;
  }
  td {
    border-bottom: 0.6pt solid #E4E4E7;
    padding: 5.5pt 8pt;
    vertical-align: top;
    color: #27272A;
  }
  tr:nth-child(even) td { background: #FAFAFA; }

  .diagram-svg {
    display: block;
    margin: 10pt 0 13pt 0;
    page-break-inside: avoid;
  }

  /* TOC */
  .toc-list {
    list-style: none;
    padding: 0;
    margin: 7pt 0 0 0;
  }
  .toc-item {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    padding: 4.5pt 0;
    border-bottom: 0.6pt dotted #D4D4D8;
    font-family: system-ui, sans-serif;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .toc-ch {
    font-weight: 700;
    color: #111214;
    font-size: 9.2pt;
  }
  .toc-desc {
    display: block;
    font-size: 8pt;
    color: #52525B;
    margin-top: 1pt;
    font-weight: 400;
  }
  .toc-tag {
    font-family: ui-monospace, monospace;
    font-size: 8pt;
    color: #52525B;
    white-space: nowrap;
    margin-left: 12pt;
  }

  .exercise-box {
    border: 0.9pt dashed #71717A;
    border-radius: 5pt;
    padding: 9pt 12pt;
    margin: 12pt 0 4pt 0;
    background: #FAFAFA;
    page-break-inside: avoid;
    font-family: system-ui, sans-serif;
    font-size: 8.8pt;
  }
  .exercise-title {
    font-weight: 700;
    font-size: 8.4pt;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #18181B;
    margin-bottom: 5pt;
  }
  .compare-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10pt;
    page-break-inside: avoid;
    margin: 9pt 0 12pt 0;
  }
  .compare-grid .code-box { margin: 0; }
</style>
</head>
<body>

<!-- ==================== COVER PAGE ==================== -->
<section class="cover">
  <div>
    <div class="cover-eyebrow">Official Engineering Textbook &amp; Architecture Companion</div>
    <h1 class="cover-title" style="border:none; color:#FFF; padding:0; font-size:36pt;">Partitura:<br/>TypeScript &amp; Clean Code Structuring</h1>
    <p class="cover-subtitle">
      An Android-Developer-Guide-inspired, hands-on textbook dissecting every file, type system contract, audio DSP algorithm, and React SVG engraving pattern inside the Partitura piano composition studio — complete with standalone runnable dummy programs.
    </p>
    <div class="cover-stats">
      <div class="cover-stat">
        <div class="cover-stat-num">27</div>
        <div class="cover-stat-lbl">Source Modules</div>
      </div>
      <div class="cover-stat">
        <div class="cover-stat-num">12,125</div>
        <div class="cover-stat-lbl">Lines of TS/TSX</div>
      </div>
      <div class="cover-stat">
        <div class="cover-stat-num">8</div>
        <div class="cover-stat-lbl">Dummy Program Labs</div>
      </div>
      <div class="cover-stat">
        <div class="cover-stat-num">18</div>
        <div class="cover-stat-lbl">Unit Test Assertions</div>
      </div>
    </div>
  </div>

  <div class="cover-card">
    <div class="cover-card-title">Curriculum At A Glance</div>
    <ul class="cover-topics">
      <li>Ch 1 · Layered Architecture &amp; Dependency Flow</li>
      <li>Ch 2 · Strict Domain Modeling &amp; Union Types</li>
      <li>Ch 3 · Pure Functional Geometry &amp; Lookup Maps</li>
      <li>Ch 4 · Immutable State, Barline Reflow &amp; Undo</li>
      <li>Ch 5 · Multi-Sampled Audio &amp; Binary MIDI I/O</li>
      <li>Ch 6 · Real-Time Polyphonic Mic Transcription</li>
      <li>Ch 7 · React Orchestration &amp; SVG Engraving</li>
      <li>Ch 8 · Defensive Storage, node:test &amp; CI/CD</li>
    </ul>
  </div>

  <div class="cover-footer">
    <span>Repository Edition · <code>docs/Partitura_TypeScript_Architecture_Guide.pdf</code></span>
    <span>TypeScript · React 19 · Web Audio API · SVG</span>
  </div>
</section>

<!-- ==================== PREFACE & TOC ==================== -->
<section class="chapter">
  <div class="chapter-num">Preface &amp; Reading Guide</div>
  <h1>How to Learn From This Textbook</h1>
  <p>
    Most programming tutorials show toy snippets that break the moment an application grows past two hundred lines. Conversely, reading a 12,000-line production codebase cold can feel overwhelming because business logic, browser hardware APIs, and user interface rendering intertwine.
  </p>
  <p>
    Inspired by the pedagogical structure of the <strong>Android Studio Developer Guides &amp; Codelabs</strong>, this textbook bridges both worlds. Every chapter isolates one architectural principle inside a short, self-contained <strong>Dummy Program</strong> (25–45 lines of runnable TypeScript you can experiment with in isolation), and then traces that exact principle directly into the real production files of <strong>Partitura</strong>.
  </p>

  ${callout('note', 'The Five-Step Learning Loop Used in Every Chapter', `
    <strong>1. Concept &amp; Mental Model</strong> — Why the pattern exists and what bug class it prevents.<br/>
    <strong>2. Standalone Dummy Program</strong> — A tiny, zero-framework TypeScript lab demonstrating the pattern cleanly.<br/>
    <strong>3. Production Walkthrough</strong> — Exact file paths, interfaces, and algorithms inside Partitura.<br/>
    <strong>4. Anti-Pattern vs. Clean Pattern</strong> — Side-by-side comparisons showing subtle mistakes to avoid.<br/>
    <strong>5. Hands-On Exercise</strong> — A concrete modification you can try directly inside this repository.
  `)}

  <h2>Table of Contents</h2>
  <ul class="toc-list">
    <li class="toc-item">
      <div><span class="toc-ch">Chapter 1 · Layered Frontend Architecture &amp; Separation of Concerns</span>
      <span class="toc-desc">Unidirectional data flow, pure domain cores vs. hardware adapters, and avoiding "God Components".</span></div>
      <span class="toc-tag">All Layers</span>
    </li>
    <li class="toc-item">
      <div><span class="toc-ch">Chapter 2 · TypeScript Domain Modeling &amp; Type Contracts</span>
      <span class="toc-desc">String literal unions, interfaces, optionality, making illegal states unrepresentable, and exhaustive checks.</span></div>
      <span class="toc-tag">types.ts</span>
    </li>
    <li class="toc-item">
      <div><span class="toc-ch">Chapter 3 · Pure Functional Music Theory &amp; Exhaustive Lookup Tables</span>
      <span class="toc-desc"><code>Record&lt;K, V&gt;</code> maps, diatonic staff geometry, and 88-key automatic ottava (<code>8va</code>/<code>15ma</code>) math.</span></div>
      <span class="toc-tag">theory.ts · templates.ts</span>
    </li>
    <li class="toc-item">
      <div><span class="toc-ch">Chapter 4 · Immutable State Transformations, Reflow, Ties &amp; Slurs</span>
      <span class="toc-desc">Cross-barline duration shifting, referential integrity pruning, shared playback compilation, and Undo/Redo.</span></div>
      <span class="toc-tag">scoreOperations.ts</span>
    </li>
    <li class="toc-item">
      <div><span class="toc-ch">Chapter 5 · Acoustic Grand Piano Sampling &amp; Binary MIDI Encoding</span>
      <span class="toc-desc">30-zone Salamander sample interpolation, concurrency-limited preloading, lookahead scheduling, and VLQ bytes.</span></div>
      <span class="toc-tag">pianoSampler · audioEngine · midiExport</span>
    </li>
    <li class="toc-item">
      <div><span class="toc-ch">Chapter 6 · Real-Time Signal Processing &amp; Polyphonic Mic Transcription</span>
      <span class="toc-desc">Raw mic capture, 8192-point FFT harmonic summation, octave disambiguation, onset hysteresis, ties &amp; slurs.</span></div>
      <span class="toc-tag">pianoTranscriber · micRecorder</span>
    </li>
    <li class="toc-item">
      <div><span class="toc-ch">Chapter 7 · React Component Design, Refs &amp; SVG Music Engraving</span>
      <span class="toc-desc">Lifting state, preventing stale closures with <code>scoreRef</code>, tapered Bezier paths, and drag-vs-click pointers.</span></div>
      <span class="toc-tag">App.tsx · components/*</span>
    </li>
    <li class="toc-item">
      <div><span class="toc-ch">Chapter 8 · Persistence, Automated Testing (<code>node:test</code>) &amp; Deployment</span>
      <span class="toc-desc">Schema-safe <code>localStorage</code> repositories, unit-testing pure modules without browsers, Vite &amp; GitHub Pages CI.</span></div>
      <span class="toc-tag">sketchStore · *.test.ts · CI</span>
    </li>
    <li class="toc-item">
      <div><span class="toc-ch">Appendix · Complete File-by-File Map &amp; TypeScript Idioms Reference</span>
      <span class="toc-desc">Quick index of all 27 source modules, line counts, architectural layers, and reusable TypeScript idioms.</span></div>
      <span class="toc-tag">Reference</span>
    </li>
  </ul>
</section>

<!-- ==================== CHAPTER 1 ==================== -->
<section class="chapter">
  <div class="chapter-num">Chapter 1</div>
  <h1>Layered Frontend Architecture &amp; Separation of Concerns</h1>

  ${objectives(
    [
      'Understand why Partitura divides code into 4 strict architectural layers.',
      'Enforce the Dependency Rule so pure TypeScript logic never imports React or DOM APIs.',
      'Refactor a monolithic "God Component" into testable, composable modules.',
      'Map user interactions through Unidirectional Data Flow (UDF).',
    ],
    ['src/main.tsx', 'src/App.tsx', 'src/music/*', 'src/components/*']
  )}

  <h2>1.1 The Architecture Diagram</h2>
  <p>
    In the Android Studio Architecture Guide, applications are divided into a <em>UI Layer</em>, a <em>State Holder (ViewModel)</em>, and a <em>Data / Domain Layer</em>. Partitura applies the exact same discipline to a TypeScript + React web studio. Notice the direction of arrows below: dependencies always point <strong>downward</strong> toward the pure TypeScript core.
  </p>

  ${archDiagramSvg}

  <p>
    Why does this separation pay off dramatically as an application evolves? Look at what happened when Partitura added <strong>Ties</strong>, <strong>Slurs</strong>, <strong>Real Grand Piano Sampling</strong>, and <strong>Microphone Transcription</strong>:
  </p>
  <ul>
    <li><strong>Instant Node.js Unit Testing</strong>: Because <code>theory.ts</code>, <code>scoreOperations.ts</code>, <code>pianoSampler.ts</code>, and <code>pianoTranscriber.ts</code> never touch <code>window</code>, <code>document</code>, or React hooks, all 18 tests run in under 1.2 seconds using pure Node.js (<code>tsx --test</code>).</li>
    <li><strong>Shared Single-Source Engines</strong>: Both <code>audioEngine.ts</code> (live playback) and <code>midiExport.ts</code> (binary <code>.mid</code> file download) call the exact same pure compiler <code>resolveTiedPlaybackEvents(score)</code>. Fixing tie or slur legato timing in one function fixes both systems simultaneously.</li>
    <li><strong>Safe Hardware Isolation</strong>: Microphone permissions (<code>navigator.mediaDevices.getUserMedia</code>) and Web Audio nodes live strictly inside <code>micRecorder.ts</code> and <code>audioEngine.ts</code>. If a browser denies mic access or runs offline, the UI stays calm and responsive.</li>
  </ul>

  ${callout('tip', 'Android ViewModel + Repository = Partitura App.tsx + src/music/', `
    If you have read Google's Android Architecture Guide, think of <code>src/App.tsx</code> as your <strong>ViewModel / State Holder</strong>, <code>src/components/*.tsx</code> as stateless <strong>Jetpack Compose Composables</strong> (data flows down via props, events flow up via callbacks), and <code>src/music/*.ts</code> as your pure <strong>UseCases &amp; Repositories</strong>.
  `)}

  <h2>1.2 Dummy Program 1: Breaking Up a "God Component"</h2>
  <p>
    Before examining Partitura's 1,061-line <code>App.tsx</code>, let's build a minimal standalone dummy program—a <em>Tempo Tap Calculator</em>—demonstrating how to split math logic from UI state.
  </p>

  ${codeBlock('Dummy Program 1A — Pure Domain Module (Zero React, 100% Testable)', 'dummy/tapTempoLogic.ts', `
export interface TapState {
  readonly timestampsMs: readonly number[];
  readonly bpm: number;
}

export const INITIAL_TAP_STATE: TapState = { timestampsMs: [], bpm: 120 };

/** Pure function: given previous state + a timestamp, returns a brand-new TapState. */
export function recordTap(state: TapState, nowMs: number): TapState {
  const recent = state.timestampsMs.filter((t) => nowMs - t < 3000);
  const nextStamps = [...recent, nowMs].slice(-6); // keep last 6 taps
  if (nextStamps.length < 2) {
    return { timestampsMs: nextStamps, bpm: state.bpm };
  }
  const totalSpan = nextStamps[nextStamps.length - 1] - nextStamps[0];
  const avgIntervalMs = totalSpan / (nextStamps.length - 1);
  const clampedBpm = Math.max(40, Math.min(220, Math.round(60_000 / avgIntervalMs)));
  return { timestampsMs: nextStamps, bpm: clampedBpm };
}
  `)}

  ${codeBlock('Dummy Program 1B — Thin Presentation Component (Data Down, Events Up)', 'dummy/TapTempoButton.tsx', `
import React from 'react';

interface TapTempoButtonProps {
  bpm: number;
  onTap: () => void; // Event flows UP; component does NOT compute BPM itself
}

export function TapTempoButton({ bpm, onTap }: TapTempoButtonProps) {
  return (
    <button type="button" onClick={onTap}>
      Tempo: {bpm} BPM (Click to Tap)
    </button>
  );
}
  `)}

  <h2>1.3 How Partitura Bootstraps Cleanly</h2>
  <p>
    Entry point <code>src/main.tsx</code> is intentionally just 5 lines long: it imports global Tailwind CSS (<code>./index.css</code>) and mounts <code>&lt;App /&gt;</code> into <code>#root</code>. All application state—the active <code>ScoreDocument</code>, the <code>past</code>/<code>future</code> undo stacks, the saved <code>SketchLibraryState</code>, and modal toggles—is owned by <code>App.tsx</code> and passed downward via explicitly typed prop interfaces.
  </p>

  <div class="exercise-box">
    <div class="exercise-title">Chapter 1 Review Exercise</div>
    Open <code>src/components/TopBar.tsx</code> and inspect <code>TopBarProps</code> (lines 20–49). Notice it owns zero <code>useState</code> hooks! Why is <code>TopBar</code> easier to reuse and test when <code>tempo</code>, <code>isPlaying</code>, and <code>onOpenRecord</code> are passed in as props instead of fetched directly from <code>pianoAudioEngine</code>?
  </div>
</section>

<!-- ==================== CHAPTER 2 ==================== -->
<section class="chapter">
  <div class="chapter-num">Chapter 2</div>
  <h1>TypeScript Domain Modeling &amp; Strict Contracts</h1>

  ${objectives(
    [
      'Model musical concepts cleanly using string literal union types instead of loose strings.',
      'Understand every interface inside src/music/types.ts and how they compose into ScoreDocument.',
      'Use Discriminated Unions and exhaustive never checks to catch missing cases at compile time.',
      'Separate logical domain models from visual rendering coordinates.',
    ],
    ['src/music/types.ts']
  )}

  <h2>2.1 Why Literal Unions Beat Raw Strings and Classic Enums</h2>
  <p>
    In JavaScript, developers often type fields as <code>clef: string</code> or <code>duration: string</code>. That invites silent runtime typos like <code>"Trebel"</code> or <code>"eigth"</code>. TypeScript's <strong>string literal unions</strong> restrict a variable to an exact finite set of legal values with <em>zero</em> runtime JavaScript output—they disappear completely after compilation.
  </p>

  ${codeBlock('Real Production Code — Finite Domain Unions in Partitura', 'src/music/types.ts (lines 1–29)', `
export type NoteLetter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
export type Clef = 'treble' | 'bass';
export type NoteDuration = 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth';
export type Accidental = 'none' | 'sharp' | 'flat' | 'natural';
export type Articulation = 'none' | 'staccato' | 'accent' | 'tenuto' | 'fermata';
export type DynamicLevel = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff';
export type KeySignatureId =
  | 'C' | 'G' | 'D' | 'A' | 'E' | 'B'
  | 'F' | 'Bb' | 'Eb' | 'Ab' | 'Db';

export interface TimeSignature {
  numerator: number;
  denominator: 4 | 8; // Only musically valid denominators supported by engraving
}
  `)}

  <h2>2.2 Modeling Logical Musical Intent (Not Pixels)</h2>
  <p>
    A golden rule of domain modeling is: <strong>never store screen coordinates in your core document model</strong>. Inspect <code>NoteEvent</code>, <code>ScoreSlur</code>, and <code>ScoreDocument</code> in <code>src/music/types.ts</code>:
  </p>

  ${codeBlock('Real Production Code — Composable Score Document Tree', 'src/music/types.ts (lines 31–91)', `
export interface Pitch {
  letter: NoteLetter;
  octave: number;
}

export interface NoteEvent {
  id: string;
  clef: Clef;
  beat: number;           // 0-indexed quarter-note beat inside the measure
  duration: NoteDuration;
  dotted?: boolean;
  isRest?: boolean;
  pitch: Pitch;
  accidental: Accidental;
  articulation: Articulation;
  tiedToNext?: boolean;   // Sustains into the next matching pitch in same clef
}

export interface ScoreSlur {
  id: string;
  clef: Clef;
  startNoteId: string;    // Normalized ID reference (not a nested object copy!)
  endNoteId: string;
  placement?: 'auto' | 'above' | 'below';
}

export interface ScoreDocument {
  id: string;
  title: string;
  subtitle: string;
  composer: string;
  tempo: number;
  keySignature: KeySignatureId;
  timeSignature: TimeSignature;
  measures: MeasureData[];
  sections: ScoreSection[];
  slurs?: ScoreSlur[];    // Optional for backward compatibility with older saved JSON
}
  `)}

  ${callout('note', 'Normalized References & Backward Compatibility', `
    Notice two deliberate architectural decisions in <code>ScoreDocument</code>:<br/>
    1. <strong>IDs instead of duplicate objects</strong>: <code>ScoreSlur</code> stores <code>startNoteId</code> and <code>endNoteId</code> rather than copying <code>NoteEvent</code> objects. When a user drags a note to a new pitch or shifts its beat, the slur automatically follows the updated note!<br/>
    2. <strong>Optional <code>slurs?: ScoreSlur[]</code></strong>: Making newly introduced fields optional guarantees older sketches saved in <code>localStorage</code> or exported JSON files still deserialize cleanly without crashing.
  `)}

  <h2>2.3 Dummy Program 2: Discriminated Unions &amp; Exhaustive Checking</h2>
  <p>
    When a single model represents distinct variants (like a playable note versus a silent rest, or a drag payload), TypeScript's <strong>Discriminated Union</strong> pattern uses a shared literal field (often called <code>kind</code>) to narrow types automatically inside a <code>switch</code> statement.
  </p>

  ${codeBlock('Dummy Program 2 — Compile-Time Exhaustiveness with never', 'dummy/discriminatedEvents.ts', `
type MusicSymbol =
  | { kind: 'note'; midi: number; durationBeats: number }
  | { kind: 'rest'; durationBeats: number }
  | { kind: 'pedal'; engaged: boolean };

/** Helper that causes a compile error if ANY union member is unhandled. */
function assertNever(x: never): never {
  throw new Error(\`Unhandled MusicSymbol variant: \${JSON.stringify(x)}\`);
}

export function describeSymbol(sym: MusicSymbol): string {
  switch (sym.kind) {
    case 'note':
      // TypeScript KNOWS sym.midi exists here!
      return \`Play MIDI \${sym.midi} for \${sym.durationBeats} beats\`;
    case 'rest':
      // Accessing sym.midi here would be a COMPILE ERROR!
      return \`Silence for \${sym.durationBeats} beats\`;
    case 'pedal':
      return sym.engaged ? 'Press damper pedal' : 'Release damper pedal';
    default:
      return assertNever(sym); // Adding { kind: 'tempo' } breaks build until handled!
  }
}
  `)}

  <div class="compare-grid">
    ${codeBlock('ANTI-PATTERN · Loose String Flags', 'bad.ts', `
interface BadNote {
  clef: string;     // typos compile!
  duration: string; // silently breaks
  xPixel: number;   // resize breaks
}
    `)}
    ${codeBlock('CLEAN PATTERN · Strict Domain Types', 'good.ts', `
interface GoodNote {
  clef: Clef;             // 'treble' | 'bass'
  duration: NoteDuration; // checked
  beat: number;           // pure beat
}
    `)}
  </div>

  <div class="exercise-box">
    <div class="exercise-title">Chapter 2 Review Exercise</div>
    Try adding <code>'thirtysecond'</code> to <code>NoteDuration</code> in <code>src/music/types.ts</code> and run <code>npm run lint</code> (<code>tsc --noEmit</code>). Watch how TypeScript immediately pinpoints every lookup table (<code>DURATION_BEATS</code>, <code>DURATION_LABELS</code>) that must be updated before the app will compile!
  </div>
</section>

<!-- ==================== CHAPTER 3 ==================== -->
<section class="chapter">
  <div class="chapter-num">Chapter 3</div>
  <h1>Pure Functional Music Theory &amp; Exhaustive Lookup Tables</h1>

  ${objectives(
    [
      'Use Record<UnionKey, Value> to make lookup tables compiler-verified and exhaustive.',
      'Understand diatonic staff-step coordinate math in src/music/theory.ts.',
      'Trace how 88-key automatic ottava (8va / 15ma / 8vb / 15mb) keeps extreme notes readable.',
      'Learn how src/music/templates.ts constructs immutable starter compositions.',
    ],
    ['src/music/theory.ts', 'src/music/templates.ts']
  )}

  <h2>3.1 Exhaustive Lookup Maps with <code>Record&lt;K, V&gt;</code></h2>
  <p>
    Whenever you need to map every value of a finite union type to a number, label, or configuration object, prefer a <code>Record&lt;K, V&gt;</code> constant over a chain of <code>if / else if</code> statements. In <code>src/music/theory.ts</code>, durations, dynamics, clef origins, and all 11 major key signatures are encoded as compiler-verified lookup tables:
  </p>

  ${codeBlock('Real Production Code — Exhaustive Record Maps', 'src/music/theory.ts (lines 42–65)', `
export const DURATION_BEATS: Record<NoteDuration, number> = {
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  sixteenth: 0.25,
};

export const DYNAMIC_VELOCITY: Record<DynamicLevel, number> = {
  pp: 0.34, p: 0.48, mp: 0.62, mf: 0.74, f: 0.86, ff: 0.96,
};

export const CLEF_BASE_DIATONIC: Record<Clef, number> = {
  treble: 4 * 7 + 2, // E4 = bottom line of treble staff (step 0)
  bass:   2 * 7 + 4, // G2 = bottom line of bass staff (step 0)
};
  `)}

  <h2>3.2 Diatonic Staff Geometry &amp; 88-Key Ottava Math</h2>
  <p>
    A standard piano spans <strong>88 keys</strong> from <code>A0</code> (MIDI 21) to <code>C8</code> (MIDI 108). If you tried to draw <code>C8</code> directly above the treble staff, it would require nine stacked ledger lines! Real sheet music solves this with <strong>ottava markings</strong> (<code>8va</code>, <code>15ma</code>, <code>8vb</code>, <code>15mb</code>).
  </p>
  <p>
    Partitura converts every <code>Pitch</code> to a single linear integer—its <strong>diatonic index</strong> (<code>octave * 7 + letterIndex</code>)—making staff positioning a single subtraction:
  </p>

  ${codeBlock('Real Production Code — Linear Diatonic Indexing & Automatic Ottava', 'src/music/theory.ts (lines 225–305)', `
export function pitchToDiatonic(pitch: Pitch): number {
  return pitch.octave * 7 + NOTE_LETTERS.indexOf(pitch.letter);
}

/** Staff step 0 = bottom line (E4 treble / G2 bass), step 8 = top line. */
export function pitchToStaffStep(pitch: Pitch, clef: Clef): number {
  return pitchToDiatonic(pitch) - CLEF_BASE_DIATONIC[clef];
}

/** Keeps extreme 88-key pitches readable by shifting display octave + emitting ottava mark. */
export function getDisplayPitchAndOttava(
  pitch: Pitch,
  clef: Clef
): { displayPitch: Pitch; ottava: OttavaMark; shiftOctaves: OctaveShift } {
  const rawStep = pitchToStaffStep(pitch, clef);
  if (clef === 'treble') {
    if (rawStep >= 20) return { displayPitch: { ...pitch, octave: pitch.octave - 2 }, ottava: '15ma', shiftOctaves: 2 };
    if (rawStep >= 13) return { displayPitch: { ...pitch, octave: pitch.octave - 1 }, ottava: '8va',  shiftOctaves: 1 };
    if (rawStep <= -12) return { displayPitch: { ...pitch, octave: pitch.octave + 2 }, ottava: '15mb', shiftOctaves: -2 };
    if (rawStep <= -6) return { displayPitch: { ...pitch, octave: pitch.octave + 1 }, ottava: '8vb',  shiftOctaves: -1 };
  }
  // Symmetric thresholds for bass clef...
  return { displayPitch: pitch, ottava: 'loco', shiftOctaves: 0 };
}
  `)}

  <h2>3.3 Dummy Program 3: Coordinate Converter with <code>as const</code> &amp; <code>Record</code></h2>
  <p>
    Notice how converting between discrete domain coordinates and visual coordinates works cleanly in any TypeScript app—a chess board, spreadsheet, or music staff.
  </p>

  ${codeBlock('Dummy Program 3 — Pure Linear Coordinate Converter', 'dummy/gridGeometry.ts', `
const RANKS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;
type Rank = (typeof RANKS)[number]; // Inferred automatically as 'A' | 'B' | ... | 'G'!

interface Cell { rank: Rank; tier: number; }

const ORIGIN_INDEX: Record<'upper' | 'lower', number> = {
  upper: 3 * 7 + 2, // Tier 3, Rank C
  lower: 1 * 7 + 4, // Tier 1, Rank E
};

export function cellToLinearIndex(cell: Cell): number {
  return cell.tier * RANKS.length + RANKS.indexOf(cell.rank);
}

export function linearIndexToCell(index: number): Cell {
  const tier = Math.floor(index / RANKS.length);
  const rankIdx = ((index % RANKS.length) + RANKS.length) % RANKS.length;
  return { tier, rank: RANKS[rankIdx] };
}

export function cellToRowOffset(cell: Cell, zone: 'upper' | 'lower'): number {
  return cellToLinearIndex(cell) - ORIGIN_INDEX[zone];
}
  `)}

  <p>
    Look at the modulo trick <code>((index % 7) + 7) % 7</code> in <code>linearIndexToCell</code> (also used inside <code>diatonicToPitch</code> in <code>theory.ts</code>): JavaScript's <code>%</code> operator preserves negative signs (<code>-1 % 7 === -1</code>), so adding the divisor and taking modulo a second time guarantees a valid non-negative array index even for notes below octave 0!
  </p>

  <h2>3.4 Template Factory Functions (<code>src/music/templates.ts</code>)</h2>
  <p>
    Instead of exporting a single mutable object constant for starter pieces like <em>Prelude in C Major</em> or <em>Nocturne in D Minor</em>, <code>templates.ts</code> exports <strong>factory functions</strong> (<code>createPreludeInCMajor()</code>, <code>createWaltzInGMajor()</code>, <code>createNocturneInDMinor()</code>, <code>createBlankGrandStaff()</code>). Calling a factory produces fresh arrays and unique IDs every time, eliminating accidental shared-reference mutations when creating multiple sketches.
  </p>
</section>

<!-- ==================== CHAPTER 4 ==================== -->
<section class="chapter">
  <div class="chapter-num">Chapter 4</div>
  <h1>Immutable State Transformations, Barline Reflow, Ties &amp; Slurs</h1>

  ${objectives(
    [
      'Write pure immutable update functions over nested arrays (ScoreDocument -> MeasureData -> NoteEvent).',
      'Trace Partitura’s cross-barline reflow algorithm (changeNoteDurationWithShift).',
      'Maintain referential integrity across normalized relations (pruneOrphanedSlurs).',
      'Understand how one shared compiler (resolveTiedPlaybackEvents) powers both Audio and MIDI.',
    ],
    ['src/music/scoreOperations.ts', 'src/App.tsx']
  )}

  <h2>4.1 Why Immutability Makes Undo/Redo Almost Free</h2>
  <p>
    Every editing function in <code>src/music/scoreOperations.ts</code> (1,163 lines) follows one strict contract: <code>(score: ScoreDocument, ...args) =&gt; ScoreDocument</code>. It <strong>never</strong> mutates <code>score.measures</code> or <code>measure.notes</code> in place. Because every prior <code>ScoreDocument</code> remains untouched in memory, implementing 40-level Undo/Redo inside <code>App.tsx</code> takes fewer than 15 lines of code:
  </p>

  ${codeBlock('Real Production Code — Undo/Redo History Powered by Immutability', 'src/App.tsx (lines 164–173 & 300–325)', `
const commitScore = useCallback((next: ScoreDocument) => {
  setScore((prev) => {
    if (prev === next) return prev; // Referential equality no-op guard!
    setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
    setFuture([]);
    return next;
  });
  setHasUnsavedChanges(true);
}, []);
  `)}

  <h2>4.2 Cross-Barline Reflow: <code>changeNoteDurationWithShift</code></h2>
  <p>
    When a composer changes an already-placed quarter note (1 beat) into a half note (2 beats), every subsequent note in that hand must slide right by +1 beat—and notes pushed past beat 4 must spill cleanly into the next measure (creating new measures automatically if needed!). Trying to mutate nested measure arrays in place would be an error-prone nightmare.
  </p>
  <p>
    Instead, <code>changeNoteDurationWithShift</code> applies a classic computer-science technique—<strong>Flatten → Transform → Re-partition</strong>:
  </p>
  <ol>
    <li><strong>Flatten</strong> every note in the edited clef to a single linear timeline coordinate: <code>absBeat = measureIndex * beatsPerMeasure + note.beat</code>.</li>
    <li><strong>Shift</strong> every note strictly after the edited note's start beat by <code>deltaBeats = newBeats - oldBeats</code> (clamped cleanly so shrinking a note never creates negative beats or collisions).</li>
    <li><strong>Re-partition</strong> each shifted note back into <code>targetMeasure = Math.floor(absBeat / beatsPerMeasure)</code> and <code>beatInBar = absBeat % beatsPerMeasure</code>, appending empty measures if <code>targetMeasure</code> exceeds the current score length.</li>
  </ol>

  <h2>4.3 Referential Integrity: Ties, Slurs &amp; Orphan Pruning</h2>
  <p>
    Because <code>ScoreSlur</code> references notes by ID (<code>startNoteId</code> and <code>endNoteId</code>), deleting a note or clearing a measure could leave a broken slur pointing to a nonexistent ID. Rather than scattering cleanup checks across UI components, <code>scoreOperations.ts</code> funnels every destructive operation (<code>deleteNoteFromScore</code>, <code>removeMeasureFromScore</code>, <code>clearMeasureNotes</code>, <code>moveNoteInScore</code>) through one internal invariant guard:
  </p>

  ${codeBlock('Real Production Code — Central Relational Invariant Guard', 'src/music/scoreOperations.ts', `
function pruneOrphanedSlurs(score: ScoreDocument): ScoreDocument {
  if (!score.slurs || score.slurs.length === 0) return score;
  const beatsPerMeasure = getBeatsPerMeasure(score.timeSignature);
  const posById = new Map<string, { clef: Clef; absBeat: number }>();

  score.measures.forEach((m, mIdx) => {
    for (const n of m.notes) {
      if (!n.isRest) {
        posById.set(n.id, { clef: n.clef, absBeat: mIdx * beatsPerMeasure + n.beat });
      }
    }
  });

  const valid = score.slurs.filter((slur) => {
    const start = posById.get(slur.startNoteId);
    const end = posById.get(slur.endNoteId);
    return (
      start && end &&
      start.clef === slur.clef &&
      end.clef === slur.clef &&
      end.absBeat > start.absBeat
    );
  });

  return valid.length === score.slurs.length ? score : { ...score, slurs: valid };
}
  `)}

  <h2>4.4 One Compiler for Two Outputs: <code>resolveTiedPlaybackEvents</code></h2>
  <p>
    A tied note chain (e.g., a quarter note on beat 4 tied across the barline to a half note on beat 1) must sound as <strong>one continuous 3-beat sustain</strong> without re-striking the second note. Meanwhile, non-final notes inside a phrase slur must play <strong>legato</strong> (<code>gateBeats = totalNominalBeats * 1.04</code> slight overlap). By placing <code>resolveTiedPlaybackEvents(score)</code> in <code>scoreOperations.ts</code>, both <code>audioEngine.ts</code> and <code>midiExport.ts</code> consume identical resolved events.
  </p>

  <h2>4.5 Dummy Program 4: Generic <code>HistoryManager&lt;T&gt;</code> &amp; Timeline Reflow</h2>

  ${codeBlock('Dummy Program 4 — Generic Undo Stack + Immutable Reflow', 'dummy/historyReflow.ts', `
export interface HistoryState<T> {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
}

export function pushHistory<T>(h: HistoryState<T>, next: T, limit = 40): HistoryState<T> {
  if (h.present === next) return h;
  return { past: [...h.past.slice(-(limit - 1)), h.present], present: next, future: [] };
}

export function undoHistory<T>(h: HistoryState<T>): HistoryState<T> {
  if (h.past.length === 0) return h;
  const previous = h.past[h.past.length - 1];
  return { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future] };
}

interface Clip { id: string; start: number; length: number; }

/** Shifts every clip starting after the resized clip without mutating input array. */
export function resizeClipWithRipple(clips: readonly Clip[], id: string, newLength: number): Clip[] {
  const target = clips.find((c) => c.id === id);
  if (!target) return [...clips];
  const delta = newLength - target.length;
  return clips.map((c) => {
    if (c.id === id) return { ...c, length: newLength };
    if (c.start > target.start) return { ...c, start: Math.max(0, c.start + delta) };
    return c;
  });
}
  `)}
</section>

<!-- ==================== CHAPTER 5 ==================== -->
<section class="chapter">
  <div class="chapter-num">Chapter 5</div>
  <h1>Acoustic Grand Piano Sampling &amp; Binary MIDI Export</h1>

  ${objectives(
    [
      'Decouple sample-zone math (pianoSampler.ts) from Web Audio I/O (audioEngine.ts).',
      'Implement concurrency-bounded async preloading and safe ArrayBuffer cloning for decodeAudioData.',
      'Understand lookahead audio scheduling anchored to hardware AudioContext.currentTime.',
      'Encode binary Standard MIDI Files (SMF) using Uint8Array and Variable-Length Quantities (VLQ).',
    ],
    ['src/music/pianoSampler.ts', 'src/music/audioEngine.ts', 'src/music/midiExport.ts']
  )}

  <h2>5.1 Real Acoustic Piano Sampling (<code>pianoSampler.ts</code> + <code>audioEngine.ts</code>)</h2>
  <p>
    Synthesizing a concert grand piano purely with oscillators sounds electronic because real grand pianos exhibit complex spruce soundboard resonances, duplex string scaling, and wool-felt hammer transients. Partitura instead loads <strong>30 real microphone-recorded Yamaha C5 Concert Grand Piano samples</strong> (Salamander Grand Piano, sampled every minor third from <code>A0</code> MIDI 21 to <code>C8</code> MIDI 108).
  </p>
  <p>
    Because every minor third is sampled, <code>findNearestSample(midi, availableMidis)</code> never shifts any key by more than <strong>±1 semitone</strong> (<code>playbackRate = 2^(offset / 12)</code>, bounded between <code>0.944</code> and <code>1.059</code>), eliminating unnatural pitch-stretch artifacts.
  </p>

  ${callout('warn', 'Subtle Web Audio Trap: ArrayBuffer Detachment', `
    Calling <code>ctx.decodeAudioData(arrayBuffer)</code> <strong>detaches (transfers)</strong> the <code>ArrayBuffer</code> in browsers—attempting to decode that buffer a second time throws a <code>DataCloneError</code>! That is why <code>audioEngine.ts</code> calls <code>const copy = raw.slice(0)</code> before handing the buffer to <code>decodeAudioData</code>.
  `)}

  <h2>5.2 Hardware-Clock Lookahead Scheduling</h2>
  <p>
    JavaScript's <code>setInterval</code> drifts by 10–40ms whenever the browser paints or garbage-collects. In music, 30ms of jitter ruins rhythmic feel. Partitura uses Chris Wilson's classic <strong>Two-Clock Lookahead Pattern</strong> inside <code>audioEngine.ts</code>:
  </p>
  <ul>
    <li>A relaxed JS interval runs every <code>35ms</code> (<code>scheduleAhead()</code>).</li>
    <li>It scans all notes falling within the next <code>180ms</code> lookahead horizon and schedules them onto Web Audio's sample-accurate hardware clock (<code>source.start(triggerTime)</code>).</li>
    <li>Visual playhead animation runs independently on <code>requestAnimationFrame</code>, reading <code>ctx.currentTime</code> directly so sheet music and sound stay locked to the millisecond.</li>
  </ul>

  <h2>5.3 Binary File Generation: Standard MIDI Files (<code>src/music/midiExport.ts</code>)</h2>
  <p>
    MIDI files are compact binary byte streams structured into tagged chunks: a 14-byte header chunk (<code>MThd</code>) followed by a track chunk (<code>MTrk</code>). Delta-times between events use <strong>Variable-Length Quantities (VLQ)</strong>—7 payload bits per byte, with bit 7 (<code>0x80</code>) set to <code>1</code> on every byte except the last.
  </p>

  <h2>5.4 Dummy Program 5: Concurrency-Limited Async Loader &amp; VLQ Encoder</h2>

  ${codeBlock('Dummy Program 5 — Worker-Pool Asset Fetcher + Binary MIDI VLQ Encoder', 'dummy/poolAndVlq.ts', `
/** Runs async tasks with at most \`concurrency\` requests in flight simultaneously. */
export async function runWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  workerFn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await workerFn(items[idx]);
    }
  }

  const pool = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(pool);
  return results;
}

/** Encodes a non-negative integer into MIDI Variable-Length Quantity bytes. */
export function encodeMidiVLQ(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes = [v & 0x7f]; // Lowest 7 bits (MSB = 0 marks final byte)
  while ((v >>= 7) > 0) {
    bytes.unshift((v & 0x7f) | 0x80); // Set continuation bit 0x80
  }
  return bytes;
}
// Example: encodeMidiVLQ(480) -> [0x83, 0x60] (1 quarter note at 480 TPQ!)
  `)}

  <div class="exercise-box">
    <div class="exercise-title">Chapter 5 Review Exercise</div>
    Inspect <code>computeAcousticVoiceParams</code> in <code>src/music/pianoSampler.ts</code>. Notice that keys at or above MIDI 90 (<code>F#6</code>) set <code>isUndampedTreble = true</code>. Why does a real concert grand piano omit felt dampers on its top 18 treble keys, and how does that affect <code>releaseSec</code> in our engine?
  </div>
</section>

<!-- ==================== CHAPTER 6 ==================== -->
<section class="chapter">
  <div class="chapter-num">Chapter 6</div>
  <h1>Real-Time Signal Processing: Polyphonic Microphone Transcription</h1>

  ${objectives(
    [
      'Capture un-colored live piano audio using getUserMedia with speech DSP disabled.',
      'Implement Iterative Harmonic Summation & Spectral Subtraction for chords and octaves.',
      'Build a hysteresis state machine (PianoNoteTracker) for onset debounce and repeated strikes.',
      'Quantize raw timestamps into chords, cross-barline ties, and legato phrase slurs.',
    ],
    ['src/music/pianoTranscriber.ts', 'src/music/micRecorder.ts', 'src/components/MicRecordModal.tsx']
  )}

  <h2>6.1 End-to-End Acoustic Transcription Pipeline</h2>
  <p>
    Transcribing a real piano from a room microphone is far harder than tuning a single monophonic guitar string: a pianist plays simultaneous left- and right-hand chords, spans wide octaves, holds notes across barlines (ties), and connects melodies smoothly (slurs). Partitura decomposes this into a clean 5-stage pipeline:
  </p>

  ${dspDiagramSvg}

  <h2>6.2 Why Speech DSP Must Be Disabled in <code>micRecorder.ts</code></h2>
  <p>
    By default, browsers optimize <code>getUserMedia({ audio: true })</code> for Zoom/Meet voice calls—turning on <em>Echo Cancellation</em>, <em>Noise Suppression</em>, and <em>Auto Gain Control</em>. Noise suppression actively mistakes a sustained piano chord for steady background hum and erases it! Therefore <code>micRecorder.ts</code> explicitly passes:
  </p>

  ${codeBlock('Real Production Code — Preserving Acoustic Piano Overtones', 'src/music/micRecorder.ts (lines 90–99)', `
const stream = await navigator.mediaDevices.getUserMedia({
  audio: {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    channelCount: 1,
  },
  video: false,
});
  `)}

  <h2>6.3 Separating Chords &amp; Octaves Without Hallucinating Harmonics</h2>
  <p>
    When you strike middle <code>C4</code> (261.6 Hz) on a piano, the string vibrates not only at <code>261.6 Hz</code>, but also at its 2nd harmonic <code>C5</code> (523.3 Hz), 3rd harmonic <code>G5</code> (784.9 Hz), and 4th harmonic <code>C6</code> (1046.5 Hz)—stretched slightly sharp by steel-string stiffness (<code>f_h = h · f0 · √(1 + B·h²)</code>).
  </p>
  <p>
    How does <code>detectPolyphonicPitchesFromSpectrum</code> in <code>pianoTranscriber.ts</code> tell the difference between a <em>single</em> <code>C4</code> and a <em>genuine played octave</em> <code>C4 + C5</code>?
  </p>
  <ol>
    <li><strong>Score all 88 MIDI keys</strong> via weighted harmonic comb summation across harmonics <code>h = 1..6</code>.</li>
    <li><strong>Pick the strongest fundamental</strong> (e.g., <code>C4</code>) and <strong>subtract its predicted harmonic template</strong> from a working <code>residual</code> spectrum array.</li>
    <li><strong>Verify independent odd harmonics for upper octaves</strong>: A single <code>C4</code> has energy at <code>2·f(C4) = f(C5)</code> and <code>4·f(C4) = 2·f(C5)</code>, but <em>zero</em> energy at <code>3·f(C5)</code> (which equals <code>6·f(C4)</code>, very weak) unless <code>C5</code> was genuinely struck! Checking <code>h3</code> in the residual cleanly separates true octaves from harmonic ghosts.</li>
    <li><strong>Repeat up to 6 voices</strong> to extract full left+right-hand triads and seventh chords.</li>
  </ol>

  <h2>6.4 From Raw Timestamps to Ties &amp; Legato Slurs</h2>
  <table>
    <thead>
      <tr>
        <th style="width:22%">Musical Feature</th>
        <th style="width:43%">Detection Rule in <code>pianoTranscriber.ts</code></th>
        <th style="width:35%">Resulting Notation Output</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Chords</strong></td>
        <td>Notes whose raw onsets fall within <code>chordWindowSec</code> (65ms) snap to the identical quantized beat.</td>
        <td>Vertically aligned chord stacks + live label (<code>C Major</code>, <code>G7</code>).</td>
      </tr>
      <tr>
        <td><strong>Octaves &amp; Clefs</strong></td>
        <td>Full <code>A0–C8</code> range split around middle C (<code>MIDI 60</code>) with close-chord cohesion bias.</td>
        <td>Treble/Bass placement + automatic <code>8va</code>/<code>8vb</code> ottava engraving.</td>
      </tr>
      <tr>
        <td><strong>Ties</strong></td>
        <td>Notes crossing a measure barline OR non-standard durations (e.g., 2.5 beats) are greedily split by <code>decomposeDurationIntoSegments</code>.</td>
        <td>Consecutive <code>NoteEvent</code>s linked via <code>tiedToNext: true</code>.</td>
      </tr>
      <tr>
        <td><strong>Phrase Slurs</strong></td>
        <td>Consecutive different-pitch notes in the same hand with raw gap <code>next.startSec - prev.endSec &lt;= 55ms</code> (legato overlap/connection).</td>
        <td>Engraved <code>ScoreSlur</code> spanning the full 2–8 note phrase.</td>
      </tr>
    </tbody>
  </table>

  <h2>6.5 Dummy Program 6: Mini Spectral Pitch Detector &amp; Debouncer</h2>

  ${codeBlock('Dummy Program 6 — Standalone Pure-TS FFT Peak Picker & Debouncer', 'dummy/miniPitchTracker.ts', `
/** Finds the strongest MIDI pitch (48..84) in a linear FFT magnitude array. */
export function pickDominantMidi(spectrum: Float32Array, sampleRate: number, fftSize: number): number | null {
  const binHz = sampleRate / fftSize;
  let bestMidi: number | null = null;
  let bestScore = 0.05; // minimum energy floor

  for (let midi = 48; midi <= 84; midi++) {
    const f0 = 440 * Math.pow(2, (midi - 69) / 12);
    let score = 0;
    for (let h = 1; h <= 4; h++) {
      const bin = Math.round((h * f0) / binHz);
      if (bin < spectrum.length) score += spectrum[bin] / h;
    }
    if (score > bestScore) { bestScore = score; bestMidi = midi; }
  }
  return bestMidi;
}

/** Debounces noisy single-frame glitches by requiring 2 consecutive matching frames. */
export function debouncePitchFrames(frames: ReadonlyArray<number | null>): number[] {
  const confirmed: number[] = [];
  for (let i = 1; i < frames.length; i++) {
    if (frames[i] !== null && frames[i] === frames[i - 1] && confirmed[confirmed.length - 1] !== frames[i]) {
      confirmed.push(frames[i]!);
    }
  }
  return confirmed;
}
  `)}
</section>

<!-- ==================== CHAPTER 7 ==================== -->
<section class="chapter">
  <div class="chapter-num">Chapter 7</div>
  <h1>React Component Architecture, Refs &amp; SVG Music Engraving</h1>

  ${objectives(
    [
      'Decide cleanly which state belongs in App.tsx vs. local component state.',
      'Prevent stale closures in global keyboard handlers using the scoreRef mirror pattern.',
      'Build precision SVG music engraving (ties, slurs, beams, ottava brackets) in GrandStaffCanvas.tsx.',
      'Separate Drag-to-Repitch from Click-to-Select cleanly with pointer capture & suppressNextClickRef.',
    ],
    [
      'src/App.tsx',
      'src/components/GrandStaffCanvas.tsx',
      'src/components/NotationGlyphs.tsx',
      'src/components/NotationPalette.tsx',
      'src/components/InfoInspectorPanel.tsx',
      'src/components/PianoKeyboard.tsx',
    ]
  )}

  <h2>7.1 State Ownership Strategy Across the 9 Components</h2>
  <p>
    A classic React structuring mistake is either putting <em>every</em> hover coordinate into the root component (causing sluggish full-tree re-renders) OR duplicating source-of-truth score data inside child components (causing synchronization bugs). Partitura enforces a clean boundary:
  </p>
  <table>
    <thead>
      <tr>
        <th style="width:28%">Component</th>
        <th style="width:36%">Owns Locally (Ephemeral UI)</th>
        <th style="width:36%">Receives via Props (Source of Truth)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>App.tsx</code></td>
        <td><code>score</code>, <code>past/future</code>, <code>library</code>, <code>selectedNoteId</code>, <code>slurPickSourceId</code>, modal toggles</td>
        <td>Root orchestrator; wires domain operations and hardware engines</td>
      </tr>
      <tr>
        <td><code>GrandStaffCanvas.tsx</code></td>
        <td><code>hoverPreview</code>, <code>dragState</code>, <code>suppressNextClickRef</code></td>
        <td><code>score</code>, <code>playheadBeat</code>, <code>activeNoteIds</code>, edit callbacks</td>
      </tr>
      <tr>
        <td><code>InfoInspectorPanel.tsx</code></td>
        <td>New-section draft form inputs (<code>secName</code>, <code>secStart</code>)</td>
        <td><code>selectedNote</code>, <code>activeTab</code>, <code>activeGuideTopic</code>, score mutations</td>
      </tr>
      <tr>
        <td><code>MicRecordModal.tsx</code></td>
        <td><code>MicPianoRecorder</code> instance, <code>snapshot</code>, <code>recordedEvents</code>, quantize settings</td>
        <td><code>score</code> (for BPM/time/key context), <code>onApplyTranscription</code></td>
      </tr>
      <tr>
        <td><code>PianoKeyboard.tsx</code></td>
        <td>Pressed key visual feedback, viewport zoom mode (<code>All 88 / Low / Mid / High</code>)</td>
        <td><code>activeMidiNotes</code>, <code>stepInputEnabled</code>, <code>onPressKey</code></td>
      </tr>
    </tbody>
  </table>

  <h2>7.2 Preventing Stale Closures with the <code>scoreRef</code> Mirror Pattern</h2>
  <p>
    In <code>src/App.tsx</code> (lines 123–126), you will see a two-line idiom that solves one of the trickiest bugs in React + TypeScript:
  </p>

  ${codeBlock('Real Production Code — Fresh-State Ref Mirror for Stable Callbacks', 'src/App.tsx (lines 123–126 & 420–428)', `
const scoreRef = useRef(score);
scoreRef.current = score;

const handleUpdateNote = useCallback((noteId: string, patch: Partial<NoteEvent>) => {
  // Always reads the latest score even if invoked from a memoized listener or async event
  const next = updateNoteInScore(scoreRef.current, noteId, patch);
  commitScore(next);
}, [commitScore]);
  `)}

  <p>
    Because <code>handleUpdateNote</code> reads <code>scoreRef.current</code> rather than closing over <code>score</code> directly, its dependency array only needs <code>[commitScore]</code>. That prevents tearing down and re-attaching the global <code>window.addEventListener('keydown', ...)</code> listener on every single note edit!
  </p>

  <h2>7.3 Vector SVG Engraving: Tapered Bezier Ties &amp; Slurs</h2>
  <p>
    Real printed sheet music draws ties and slurs as <strong>calligraphic crescents</strong>—thin at the tips and thicker (<code>~2.6px</code>) at the apex—never uniform-stroke wires! Inside <code>src/components/NotationGlyphs.tsx</code>, <code>buildTieArcPath</code> and <code>buildSlurArcPath</code> construct a closed SVG <code>&lt;path&gt;</code> using <strong>two stacked cubic Bézier curves</strong> (outer curve forward, inner curve back with slightly offset control points):
  </p>

  ${codeBlock('Real Production Code — Calligraphic Tapered Slur Path Generator', 'src/components/NotationGlyphs.tsx', `
export function buildSlurArcPath(
  x1: number, y1: number, x2: number, y2: number,
  curveAbove: boolean, apexY?: number
): string {
  const dx = x2 - x1;
  const dist = Math.hypot(dx, y2 - y1);
  const dir = curveAbove ? -1 : 1;
  const lift = Math.max(13, Math.min(34, dist * 0.14 + 9));
  const thickness = Math.max(2.3, Math.min(3.3, 2.2 + dist * 0.0025));

  const ctrl1X = x1 + dx * 0.28;
  const ctrl2X = x1 + dx * 0.72;
  // Clear intermediate melody noteheads when apexY is provided
  let outerCtrlY = (y1 + y2) / 2 + dir * lift;
  if (apexY !== undefined) {
    outerCtrlY = curveAbove ? Math.min(outerCtrlY, apexY - 12) : Math.max(outerCtrlY, apexY + 12);
  }
  const innerCtrlY = outerCtrlY - dir * thickness;

  return \`M \${x1.toFixed(1)} \${y1.toFixed(1)} \`
    + \`C \${ctrl1X.toFixed(1)} \${outerCtrlY.toFixed(1)}, \${ctrl2X.toFixed(1)} \${outerCtrlY.toFixed(1)}, \${x2.toFixed(1)} \${y2.toFixed(1)} \`
    + \`C \${ctrl2X.toFixed(1)} \${innerCtrlY.toFixed(1)}, \${ctrl1X.toFixed(1)} \${innerCtrlY.toFixed(1)}, \${x1.toFixed(1)} \${y1.toFixed(1)} Z\`;
}
  `)}

  <h2>7.4 Dummy Program 7: Drag-vs-Click Pointer Guard in React + TypeScript</h2>
  <p>
    On an interactive SVG canvas like <code>GrandStaffCanvas.tsx</code>, clicking an empty staff places a note, clicking an existing note selects it, and dragging an existing note repitches it. Without a movement threshold and click-suppression ref, releasing a drag fires a synthetic <code>onClick</code> on the underlying SVG and accidentally places a duplicate note!
  </p>

  ${codeBlock('Dummy Program 7 — Clean Drag-vs-Click Pointer Machine', 'dummy/DraggableSvgDot.tsx', `
import React, { useRef, useState } from 'react';

export function DraggableSvgDot({ onCanvasClick }: { onCanvasClick: (y: number) => void }) {
  const [dotY, setDotY] = useState(80);
  const dragStartY = useRef<number | null>(null);
  const didDrag = useRef(false);
  const suppressNextCanvasClick = useRef(false);

  return (
    <svg
      width={240} height={160}
      onPointerMove={(e) => {
        if (dragStartY.current === null) return;
        if (Math.abs(e.clientY - dragStartY.current) > 4) didDrag.current = true;
        if (didDrag.current) setDotY(e.nativeEvent.offsetY);
      }}
      onPointerUp={() => {
        if (didDrag.current) suppressNextCanvasClick.current = true;
        dragStartY.current = null;
        didDrag.current = false;
      }}
      onClick={(e) => {
        if (suppressNextCanvasClick.current) { suppressNextCanvasClick.current = false; return; }
        onCanvasClick(e.nativeEvent.offsetY);
      }}
    >
      <circle
        cx={120} cy={dotY} r={10}
        onPointerDown={(e) => { e.stopPropagation(); dragStartY.current = e.clientY; }}
        onClick={(e) => e.stopPropagation()} // Selecting the dot never places a new dot!
      />
    </svg>
  );
}
  `)}
</section>

<!-- ==================== CHAPTER 8 ==================== -->
<section class="chapter">
  <div class="chapter-num">Chapter 8</div>
  <h1>Persistence, Automated Testing (<code>node:test</code>) &amp; Build Pipeline</h1>

  ${objectives(
    [
      'Write defensive localStorage repositories that survive corrupted or legacy JSON payloads.',
      'Test decoupled TypeScript modules deterministically with Node.js built-in node:test.',
      'Configure Vite relative asset paths (base: "./") and GitHub Actions for static Pages deployment.',
      'Run type-checking (tsc --noEmit) alongside production bundling as a single quality gate.',
    ],
    [
      'src/music/sketchStore.ts',
      'src/music/*.test.ts',
      'vite.config.ts',
      'tsconfig.json',
      '.github/workflows/deploy-pages.yml',
    ]
  )}

  <h2>8.1 Defensive Persistence in <code>src/music/sketchStore.ts</code></h2>
  <p>
    Data read from <code>window.localStorage</code> is <strong>untrusted external input</strong>—a user may clear storage, hit browser quota limits, or have an older schema from an earlier version of your app. <code>sketchStore.ts</code> wraps every read/write in <code>try / catch</code>, validates that parsed sketches contain non-empty <code>measures</code> arrays, clones scores deeply before saving so in-memory edits never silently mutate saved snapshots, and falls back gracefully to the built-in starter template.
  </p>

  <h2>8.2 Automated Unit Testing Without Heavy Test Frameworks</h2>
  <p>
    Modern Node.js (v20+) ships with a zero-dependency test runner (<code>node:test</code>) and strict assertion library (<code>node:assert/strict</code>). Combined with <code>tsx</code>, Partitura runs <strong>18 unit tests across 5 dedicated test suites</strong> in ~1 second:
  </p>
  <table>
    <thead>
      <tr>
        <th style="width:32%">Test File</th>
        <th style="width:68%">Core Invariants Verified</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>theory.test.ts</code></td>
        <td>Treble/bass staff steps, full 88-key <code>A0–C8</code> ottava rules, key-aware MIDI spelling, SMF MIDI header &amp; chunk integrity.</td>
      </tr>
      <tr>
        <td><code>scoreOperations.test.ts</code></td>
        <td>Immutable edits, cross-barline duration reflow, ties across barlines, multi-note phrase slurs, legato gates, orphan pruning.</td>
      </tr>
      <tr>
        <td><code>sketchStore.test.ts</code></td>
        <td>Saving, switching, creating blank sketches, duplicating, and safe deletion of the last sketch.</td>
      </tr>
      <tr>
        <td><code>pianoSampler.test.ts</code></td>
        <td>All 88 keys map within <code>±1</code> semitone of a real Salamander sample; velocity filter scaling &amp; undamped high treble.</td>
      </tr>
      <tr>
        <td><code>pianoTranscriber.test.ts</code></td>
        <td>Synthetic FFT single-note octave rejection, triads &amp; genuine octaves, onset hysteresis, re-attacks, ties, and legato slurs.</td>
      </tr>
    </tbody>
  </table>

  <h2>8.3 Dummy Program 8: Schema-Safe Storage + <code>node:test</code> Verification</h2>

  ${codeBlock('Dummy Program 8 — Type-Guarded Storage Repository + Unit Test', 'dummy/safeRepo.test.ts', `
import assert from 'node:assert/strict';
import test from 'node:test';

interface Preferences { tempo: number; showKeys: boolean; }
const DEFAULTS: Preferences = { tempo: 96, showKeys: true };

/** Runtime Type Guard: narrows \`unknown\` safely into \`Preferences\`. */
function isPreferences(val: unknown): val is Preferences {
  return (
    typeof val === 'object' && val !== null &&
    typeof (val as Record<string, unknown>).tempo === 'number' &&
    typeof (val as Record<string, unknown>).showKeys === 'boolean'
  );
}

export function parsePreferences(rawJson: string | null): Preferences {
  if (!rawJson) return { ...DEFAULTS };
  try {
    const parsed: unknown = JSON.parse(rawJson);
    return isPreferences(parsed) ? parsed : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

test('parsePreferences falls back safely on malformed or legacy JSON', () => {
  assert.deepEqual(parsePreferences('{"tempo":112,"showKeys":false}'), { tempo: 112, showKeys: false });
  assert.deepEqual(parsePreferences('{"tempo":"fast"}'), DEFAULTS);
  assert.deepEqual(parsePreferences('{corrupted'), DEFAULTS);
});
  `)}

  <h2>8.4 Build &amp; GitHub Pages Deployment Pipeline</h2>
  <p>
    Notice two subtle details in Partitura's build configuration:
  </p>
  <ul>
    <li><strong>Relative Base Path (<code>vite.config.ts</code>)</strong>: Setting <code>base: './'</code> tells Vite to emit relative asset URLs (<code>./assets/index.js</code>) instead of root-absolute paths (<code>/assets/index.js</code>). That allows the exact same <code>dist/</code> build to work both at domain root and on GitHub Pages subpaths (<code>https://user.github.io/partitura/</code>).</li>
    <li><strong>Type-Checking Gate (<code>package.json</code>)</strong>: Vite compiles TypeScript via esbuild for speed, which strips types <em>without</em> type-checking them. Running <code>npm run lint</code> (<code>tsc --noEmit</code>) alongside <code>npm run build</code> guarantees every prop, union, and return type is verified before release.</li>
  </ul>
</section>

<!-- ==================== APPENDIX ==================== -->
<section class="chapter">
  <div class="chapter-num">Appendix A &amp; B</div>
  <h1>Complete Codebase Map &amp; TypeScript Idioms Cheat Sheet</h1>

  <h2>Appendix A · File-by-File Inventory of Partitura</h2>
  <table>
    <thead>
      <tr>
        <th style="width:33%">File Path</th>
        <th style="width:9%">Lines</th>
        <th style="width:17%">Layer</th>
        <th style="width:41%">Primary Responsibility</th>
      </tr>
    </thead>
    <tbody>
      <tr><td><code>src/music/types.ts</code></td><td>118</td><td>Domain</td><td>All unions, <code>NoteEvent</code>, <code>ScoreSlur</code>, <code>ScoreDocument</code></td></tr>
      <tr><td><code>src/music/theory.ts</code></td><td>542</td><td>Domain</td><td>Diatonic geometry, 88-key ottava, key signatures, chords</td></tr>
      <tr><td><code>src/music/scoreOperations.ts</code></td><td>1,163</td><td>Domain</td><td>Immutable edits, barline reflow, ties, slurs, playback compiler</td></tr>
      <tr><td><code>src/music/pianoSampler.ts</code></td><td>141</td><td>Domain</td><td>30-zone Salamander manifest, pitch match, velocity mapping</td></tr>
      <tr><td><code>src/music/pianoTranscriber.ts</code></td><td>915</td><td>Domain</td><td>Polyphonic FFT OMP, octave/chord split, note tracker, tie/slur quantizer</td></tr>
      <tr><td><code>src/music/templates.ts</code></td><td>460</td><td>Domain</td><td>Factory functions for starter piano pieces &amp; blank grand staff</td></tr>
      <tr><td><code>src/music/midiExport.ts</code></td><td>135</td><td>Export</td><td>Binary Standard MIDI File (SMF) generator with VLQ bytes</td></tr>
      <tr><td><code>src/music/audioEngine.ts</code></td><td>846</td><td>Audio I/O</td><td>Yamaha C5 sample preloader, Web Audio lookahead scheduler, reverb</td></tr>
      <tr><td><code>src/music/micRecorder.ts</code></td><td>375</td><td>Audio I/O</td><td>Raw microphone capture, count-in clicks, live FFT polling</td></tr>
      <tr><td><code>src/music/sketchStore.ts</code></td><td>173</td><td>Persistence</td><td>Multi-sketch <code>localStorage</code> library &amp; defensive cloning</td></tr>
      <tr><td><code>src/App.tsx</code></td><td>1,061</td><td>Orchestrator</td><td>Root state, 40-step Undo/Redo, shortcuts, <code>scoreRef</code> pattern</td></tr>
      <tr><td><code>src/components/GrandStaffCanvas.tsx</code></td><td>1,768</td><td>UI / SVG</td><td>Interactive grand staff engraving, ties, slurs, beams, drag/drop</td></tr>
      <tr><td><code>src/components/InfoInspectorPanel.tsx</code></td><td>1,283</td><td>UI</td><td>Inspector, Sections, Notation Guide &amp; Score metadata tabs</td></tr>
      <tr><td><code>src/components/MicRecordModal.tsx</code></td><td>500</td><td>UI</td><td>Mic permission workflow, live waveform/chord readout, review</td></tr>
      <tr><td><code>src/components/NotationPalette.tsx</code></td><td>498</td><td>UI</td><td>Tools, draggable note values, Tie/Slur, 88-key octave register</td></tr>
      <tr><td><code>src/components/NotationGlyphs.tsx</code></td><td>349</td><td>UI / SVG</td><td>Custom SVG noteheads, rests, clefs, tapered tie &amp; slur paths</td></tr>
      <tr><td><code>src/components/TopBar.tsx</code></td><td>348</td><td>UI</td><td>Sketch switcher, Play/Stop/Record transport, BPM, Undo/Redo</td></tr>
      <tr><td><code>src/components/PianoKeyboard.tsx</code></td><td>266</td><td>UI</td><td>Full 88-key interactive keyboard with zoom &amp; step-input mode</td></tr>
      <tr><td><code>src/components/SketchLibraryDrawer.tsx</code></td><td>210</td><td>UI</td><td>Slide-over drawer for saving, switching &amp; duplicating sketches</td></tr>
      <tr><td><code>src/components/ExportModal.tsx</code></td><td>197</td><td>UI</td><td>MIDI download, JSON backup/import &amp; print-to-PDF dialog</td></tr>
      <tr><td><code>src/music/*.test.ts</code> (5 files)</td><td>692</td><td>Tests</td><td>18 deterministic unit tests executed via <code>tsx --test</code></td></tr>
    </tbody>
  </table>

  <h2>Appendix B · High-Leverage TypeScript Idioms Used in Partitura</h2>
  <table>
    <thead>
      <tr>
        <th style="width:30%">Idiom</th>
        <th style="width:70%">When &amp; Why to Reach for It</th>
      </tr>
    </thead>
    <tbody>
      <tr><td><code>import type { ... }</code></td><td>Guarantees type-only imports vanish completely from the JS bundle and avoids circular runtime imports.</td></tr>
      <tr><td><code>Record&lt;Union, T&gt;</code></td><td>Forces compile-time completeness whenever you add a new union member (e.g., <code>DURATION_BEATS</code>).</td></tr>
      <tr><td><code>readonly T[]</code></td><td>Communicates and enforces that a function will not mutate the caller's array in place.</td></tr>
      <tr><td><code>Partial&lt;NoteEvent&gt;</code></td><td>Types patch objects cleanly for immutable updates (<code>updateNoteInScore(score, id, patch)</code>).</td></tr>
      <tr><td><code>as const</code></td><td>Preserves exact literal types in arrays/tuples so unions can be derived via <code>(typeof ARR)[number]</code>.</td></tr>
      <tr><td><code>val is MyType</code></td><td>User-defined type guard that bridges untrusted runtime JSON (<code>unknown</code>) into strict static types.</td></tr>
      <tr><td><code>useRef</code> Mirror</td><td>Keeps event listeners and <code>useCallback</code> handlers free of stale state without constant re-subscription.</td></tr>
    </tbody>
  </table>
</section>

</body>
</html>
`;

fs.mkdirSync('.playwright-cli', { recursive: true });
fs.writeFileSync('.playwright-cli/textbook.html', html, 'utf8');
console.log('Wrote .playwright-cli/textbook.html (' + html.length + ' bytes)');
