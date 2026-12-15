# Partitura

A minimalist, monochrome piano composition studio for engraving grand-staff sheet music, auditioning on an 88-key acoustic grand piano, and exporting MIDI or printable scores directly in the browser.

![Partitura Interactive Demo](docs/demo.gif)

<details>
<summary>View full-resolution static screenshot</summary>

![Partitura Studio Screenshot](docs/preview.png)

</details>

## Highlights

- **Interactive Grand Staff Engraving**: Place, drag-and-drop, repitch, and edit notes and rests across Treble and Bass clefs with automatic barline reflow when changing note durations.
- **Ties & Phrase Slurs**: Connect repeated notes with sustained ties (`T`) or sweep multi-note legato phrase slurs (`S` / `Shift+S`) across barlines and system breaks, with custom endpoint picking and arc flipping.
- **Live Microphone Piano Recording**: Record an acoustic or digital piano directly through your microphone (with explicit browser permission) to automatically transcribe single notes, chords, octaves, cross-barline ties, and legato phrase slurs onto the Grand Staff.
- **Full 88-Key Concert Grand Piano (A0–C8)**: Multi-sampled Yamaha C5 acoustic concert grand piano recordings (Salamander Grand Piano) with velocity-sensitive tone shaping, authentic damper release and sustain pedal resonance, automatic `8va`/`15ma`/`8vb`/`15mb` ottava notation, live key highlighting, and step-input recording.
- **Multi-Sketch Library**: Save, switch, duplicate, and start fresh sketches locally in the browser.
- **Structured Composition Panels**: Dedicated tabs for **Inspector**, **Sections** (rehearsal marks and form playback), **Guide** (notation reference & keyboard shortcuts), and **Score** (key/time signatures, tempo, and templates).
- **Export**: Standard MIDI (`.mid`) preserving ties, slurs, dynamics, and pedal, JSON project export/import, and clean print-to-PDF engraving.

## Documentation & Engineering PDFs

This repository includes three companion PDFs inside `docs/`:

- **TypeScript & Code Structuring Textbook**: [`docs/Partitura_TypeScript_Architecture_Guide.pdf`](docs/Partitura_TypeScript_Architecture_Guide.pdf) — Android-Developer-Guide-inspired textbook covering every module with architecture diagrams and 8 standalone dummy-program labs.
- **Piano Enhancement Playbook**: [`docs/Partitura_Piano_Enhancement_Playbook.pdf`](docs/Partitura_Piano_Enhancement_Playbook.pdf) — Visual roadmap of 14 piano upgrades with an impact/effort matrix, exact files to edit, copy-paste prompts, and a quick-edit map.
- **Complete File Directory**: [`docs/Partitura_Complete_File_Directory.pdf`](docs/Partitura_Complete_File_Directory.pdf) — Exhaustive reference defining every file in the repository, its exports, connections, and exact responsibility.

## Live Demo on GitHub Pages

This repository includes a ready-to-run GitHub Pages workflow (`.github/workflows/deploy-pages.yml`). To publish a live interactive version on GitHub:

1. Push this repository to GitHub.
2. Open **Settings → Pages** in your repository.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.

Once the workflow finishes, your live demo will be available at `https://<your-username>.github.io/<your-repo>/`.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / Pause |
| `N` / `R` / `V` / `E` | Note / Rest / Select / Erase tool |
| `1` – `5` | Whole, Half, Quarter, Eighth, Sixteenth |
| `.` | Toggle dotted rhythm |
| `T` | Toggle tie to next note |
| `S` / `Shift+S` | Toggle phrase slur / Extend slur |
| `↑` / `↓` | Move selected note pitch up / down |
| `Cmd/Ctrl + Z` | Undo |

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.
