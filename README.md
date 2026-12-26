<div align="center">
  <img src="webpage/assets/favicon.svg" width="92" height="92" alt="VC-Video Editor logo" />
  <h1>VC-Video Editor</h1>
  <p><strong>Make something worth watching.</strong></p>
  <p>A fast, focused, <strong>100% offline</strong> Windows desktop video editor for trimming, layering, styling and exporting video &mdash; with a real color grade, titles that hold up on a big screen, and every frame kept on your computer.</p>

  <p>
    <a href="https://www.microsoft.com/windows"><img src="https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Platform: Windows 10 and 11" /></a>
    <img src="https://img.shields.io/badge/Version-1.0.0-8C7BFF?style=flat-square" alt="Version 1.0.0" />
    <img src="https://img.shields.io/badge/License-MIT-2EA44F?style=flat-square" alt="License: MIT" />
    <img src="https://img.shields.io/badge/100%25%20Offline-No%20Telemetry-E11D48?style=flat-square" alt="100% offline, no telemetry" />
    <a href="https://venkateshcreations.github.io/portfolio/"><img src="https://img.shields.io/badge/Author-Venkatesh%20Ammireddy-00E5FF?style=flat-square" alt="Author: Venkatesh Ammireddy" /></a>
  </p>
  <p>
    <a href="https://v2.tauri.app/"><img src="https://img.shields.io/badge/Tauri-2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri 2" /></a>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=000000" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.9" />
    <img src="https://img.shields.io/badge/Vite-7-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 7" />
    <img src="https://img.shields.io/badge/Tailwind%20CSS-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3" />
    <img src="https://img.shields.io/badge/Engine-Rust%20%2B%20FFmpeg-DEA584?style=flat-square&logo=rust&logoColor=white" alt="Rust and FFmpeg engine" />
  </p>
  <p>
    <a href="https://venkateshcreations.github.io/VC-Video-Editor/"><img src="https://img.shields.io/badge/Website-Live%20Landing%20Page-F5B942?style=flat-square&logo=githubpages&logoColor=000000" alt="Live landing page" /></a>
    <a href="https://github.com/venkateshcreations/VC-Video-Editor/actions/workflows/deploy-pages.yml"><img src="https://github.com/venkateshcreations/VC-Video-Editor/actions/workflows/deploy-pages.yml/badge.svg" alt="Deploy Webpage to GitHub Pages status" /></a>
    <a href="https://github.com/venkateshcreations/VC-Video-Editor/issues"><img src="https://img.shields.io/badge/PRs-Welcome-FF69B4?style=flat-square&logo=git&logoColor=white" alt="Pull requests welcome" /></a>
  </p>

  <p>
    <a href="https://venkateshcreations.github.io/VC-Video-Editor/"><strong>Landing Page</strong></a>
    &nbsp;&middot;&nbsp;
    <a href="docs/USER_GUIDE.md"><strong>User Guide</strong></a>
    &nbsp;&middot;&nbsp;
    <a href="https://venkateshcreations.github.io/portfolio/"><strong>Creator Portfolio</strong></a>
  </p>
</div>

![VC-Video Editor with the Solstice demo film open: the Color &amp; Tone inspector on the right and four dedicated timeline tracks below](webpage/assets/screenshots/hero.webp)

<p align="center"><em>The Solstice demo film open in VC-Video Editor &mdash; preview, Color &amp; Tone inspector and four dedicated tracks.</em></p>

---

## Overview

**VC-Video Editor** is a production-quality, privacy-first Windows video editor built with **Tauri 2**, **React 19**, **TypeScript**, **Tailwind CSS**, **Zustand** and a **Rust + FFmpeg** backend. It is engineered to feel instant on ordinary hardware and to stay completely yours:

- **No account, no login, no telemetry, no cloud sync, no internet connection required.**
- Media probing, thumbnails, waveforms, proxy generation, project persistence, autosave recovery and video/audio exporting all run **locally on your machine**.
- Your footage is referenced from where it already lives on your drive; projects and autosave snapshots are written to your own disk &mdash; and sent nowhere else, because there is nowhere else.

### By the numbers

| Edit | Style | Deliver |
| :---: | :---: | :---: |
| **4** dedicated tracks | **6** film looks | **3** containers |
| **11-band** color grade | **12** effects | **3** codecs |
| **8** title presets | **13** transitions | **4K** export presets |
| **0.25&ndash;4&times;** clip speed | **17** shapes | **Hardware** encoders |
| **SRT** captions | **8** stickers + 40 emoji | **AAC** audio |

---

## Screenshots

### Timeline and workspace

![Timeline with 11 clips across Text, Overlay, Video and Audio tracks and colored markers along the ruler](webpage/assets/screenshots/timeline.webp)

<p align="center"><em>Eleven clips across four dedicated tracks &mdash; Text, Overlay, Video and Audio &mdash; with colored beat markers along the ruler.</em></p>

| Color &amp; Filters | Text &amp; Titles |
| :---: | :---: |
| ![Color and Filters panel with film looks and manual color sliders grading the Golden Coast clip](webpage/assets/screenshots/filters.webp) | ![Text and Titles panel with presets and a Cinematic title mid-edit](webpage/assets/screenshots/text.webp) |
| *Six film looks above eleven manual bands, from temperature and tint to vibrance and hue.* | *Eight ready-made presets, fifteen typefaces and full typography control.* |

| Transitions | Effects |
| :---: | :---: |
| ![Cross Dissolve placed between First Light and Alpine Lake, previewed mid-blend](webpage/assets/screenshots/transitions.webp) | ![Vignette, Film Grain and Dream Glow stacked on the First Light clip](webpage/assets/screenshots/effects.webp) |
| *Cross Dissolve between First Light and Alpine Lake, with before-and-after cut selectors.* | *Vignette, Film Grain and Dream Glow stacked, each with its own intensity and toggle.* |

| Shapes &amp; Stickers | Audio |
| :---: | :---: |
| ![Shapes panel with seventeen shapes and a film badge overlay on the Pine Valley forest preview](webpage/assets/screenshots/shapes.webp) | ![Audio panel showing the original score waveform with volume, fade in and fade out controls](webpage/assets/screenshots/audio.webp) |
| *Seventeen shapes, badge stickers and emoji, with fill, stroke, label and transform controls.* | *The original score as a waveform, with volume, fades, Voice Enhance and Normalize.* |

| Export | Home |
| :---: | :---: |
| ![Export dialog with quick presets, MP4, H.264, 30 fps and an estimated size of about 25 MB](webpage/assets/screenshots/export.webp) | ![Home screen with a 100% offline badge, recent projects and autosave recovery](webpage/assets/screenshots/home.webp) |
| *Quick presets, container, codec, resolution, frame rate, quality and estimated size.* | *Recent projects and autosave recovery &mdash; kept on your computer.* |

### A short film, cut in the editor

Every frame below was finished in VC-Video Editor: the five scenes of **Solstice** &mdash; a VC Original Film &mdash; graded with the built-in film looks and titled with the Cinematic preset.

<p align="center">
  <img src="webpage/assets/film/title.webp" width="49%" alt="Solstice opening title card: a VC Original Film" />
  <img src="webpage/assets/film/location.webp" width="49%" alt="Alpine Lake location card: Where the water holds the sky" />
</p>
<p align="center">
  <img src="webpage/assets/film/still-aurora.webp" width="19%" alt="First Light: dawn breaking over the mountains above a sea of clouds" />
  <img src="webpage/assets/film/still-coast.webp" width="19%" alt="Alpine Lake: boats drift across water that holds the sky" />
  <img src="webpage/assets/film/still-forest.webp" width="19%" alt="Pine Valley: a sunlit path through the pines" />
  <img src="webpage/assets/film/still-ocean.webp" width="19%" alt="Golden Coast: slow surf and warm light at the water's edge" />
  <img src="webpage/assets/film/still-night.webp" width="19%" alt="After Dark: the Milky Way and a single streak of light" />
</p>

---

## Features

### Timeline &amp; Editing

- **Four dedicated tracks** &mdash; Text, Overlay, Video and Audio &mdash; keep the edit legible.
- Drag-and-drop clips, snapping, trimming, splitting (`Ctrl+B`), ripple delete (`Shift+Delete`), duplicate, copy/paste, track mute / hide / lock and zoom.
- **Keyframes**, colored beat **markers**, and **0.25&ndash;4&times; speed** controls with **reverse** and **freeze frame**.
- Record a **voiceover** or **screen recording** right inside the project, without leaving the editor.

### Color, Effects &amp; Transitions

- **11-band Color &amp; Tone grading** &mdash; temperature, tint, vibrance, hue and more.
- **Six film looks** and **twelve effects** including Vignette, Film Grain and Dream Glow, each with intensity and toggle.
- **Thirteen transitions** with before-and-after cut selectors and mid-blend preview.

### Titles, Shapes &amp; Captions

- **Eight title presets** and **fifteen typefaces** in six weights, with tracking, leading, case, outline, background box and shadow controls.
- **Seventeen shapes**, badge **stickers** and **40 emoji**, styled with fill, stroke, label and transform.
- Import or export **SRT captions** &mdash; restyle them like any other title.

### Audio

- Music and narration as visible waveforms: volume, independent fade in / fade out, **Detach Audio**.
- Polish dialogue with **Voice Enhance** or one-click **Normalize**.

### Export

- Render **MP4, MOV or WebM** with **H.264, HEVC or VP9** and **AAC** audio.
- Quick presets &mdash; YouTube 1080p, **4K Master**, Fast Share and WebM Compact &mdash; plus resolution, frame rate and quality (**CRF 15 / 18 / 21**) controls with live size estimates.
- **Hardware encoder detection**: NVIDIA NVENC, Intel Quick Sync and AMD AMF with CPU fallback.

### Projects, Privacy &amp; Craft

- Local **JSON project files**, configurable **autosave** with crash recovery on the Home screen, and **missing-media relinking**.
- **Proxy generation** and preview quality switching (`Auto`, `Full`, `Proxy`).
- **Undo / redo**, configurable **keyboard shortcuts**, themes and a focused, distraction-free workspace.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Desktop Shell** | Tauri 2 (Rust) with `protocol-asset` media serving |
| **UI** | React 19, TypeScript 5.9, Tailwind CSS 3, Lucide icons |
| **State** | Zustand 5 stores with history snapshots |
| **Build** | Vite 7, `@tauri-apps/cli` 2, Vitest 3 |
| **Media Engine** | Rust backend + bundled FFmpeg / FFprobe sidecars |

---

## Getting Started

### Prerequisites

- **Windows 10 / 11**
- **Node.js 20+**
- **Rust** stable toolchain (`cargo`, `rustc`) with the MSVC or GNU Windows toolchain
- **FFmpeg &amp; FFprobe** &mdash; see the note below

> **FFmpeg binaries:** the bundled `src-tauri/resources/ffmpeg/ffmpeg.exe` and `ffprobe.exe` are excluded from this repository because they exceed GitHub's 100 MB file size limit. Place both executables (Windows builds from [ffmpeg.org](https://ffmpeg.org/download.html)) in `src-tauri/resources/ffmpeg/` before launching or building the app. Your local copy already has them in place.

### Clone &amp; Run

```bash
# 1. Clone the repository
git clone https://github.com/venkateshcreations/VC-Video-Editor.git

# 2. Enter the project
cd VC-Video-Editor

# 3. Install dependencies
npm install

# 4. Launch the desktop app in development
npm run tauri:dev
```

### Build the Windows installer

```bash
npm run tauri:build
```

The build helper (`scripts/tauri.mjs`) redirects Cargo output to a space-free target directory (`%USERPROFILE%\.vcve-cargo-target`) so the GNU toolchain can handle project paths containing spaces. Installers and executables are written to `%USERPROFILE%\.vcve-cargo-target\release\bundle\`.

### All commands

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Start the Vite development server for the UI |
| `npm run typecheck` | Run the TypeScript compiler check (`tsc --noEmit`) |
| `npm run test` | Run the Vitest unit test suite |
| `npm run build` | Typecheck and build the Vite production bundle |
| `npm run tauri:dev` | Launch the Tauri desktop app in dev mode |
| `npm run tauri:build` | Build the Windows installer and executable |

See [docs/USER_GUIDE.md](docs/USER_GUIDE.md) for a complete editing walkthrough and shortcut reference.

---

## Default Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| **New Project** | `Ctrl+N` |
| **Open Project** | `Ctrl+O` |
| **Save Project** | `Ctrl+S` |
| **Save Project As** | `Ctrl+Shift+S` |
| **Import Media** | `Ctrl+I` |
| **Export Video** | `Ctrl+E` |
| **Undo / Redo** | `Ctrl+Z` / `Ctrl+Y` |
| **Play / Pause** | `Space` |
| **Split at Playhead** | `Ctrl+B` |
| **Delete / Ripple Delete** | `Delete` / `Shift+Delete` |
| **Duplicate / Copy / Paste** | `Ctrl+D` / `Ctrl+C` / `Ctrl+V` |
| **Zoom Timeline In / Out** | `Ctrl+=` / `Ctrl+-` |

All shortcuts can be customized in **Settings &rarr; Shortcuts**.

---

## Project Structure

```text
src/                     React UI — components, stores, services, styles, types
src-tauri/               Rust backend — FFmpeg export, media probing, project I/O
  resources/ffmpeg/      Bundled FFmpeg + FFprobe executables (added locally)
webpage/                 Marketing landing page (deployed to GitHub Pages)
  assets/screenshots/    Captured app screenshots used in this README and the site
  assets/film/           Stills from the Solstice demo film
scripts/                 Build helper and screenshot tooling
docs/USER_GUIDE.md       Editing walkthrough and shortcut reference
.github/workflows/       GitHub Pages deployment workflow
```

---

## Landing Page

The marketing site lives in [`webpage/`](webpage/) and is published at **[venkateshcreations.github.io/VC-Video-Editor](https://venkateshcreations.github.io/VC-Video-Editor/)**.

- Pure static HTML, CSS and JS &mdash; no framework, no build step.
- Deployed automatically by [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) on every push to `main` that touches `webpage/`, or manually via **workflow_dispatch**.

---

## Creator &amp; Author

<div align="center">
  <p><strong>Venkatesh Ammireddy</strong><br />Creative UX Director &middot; AI-Native UX Architect &middot; Design Director</p>
  <p>
    <a href="https://venkateshcreations.github.io/portfolio/"><img src="https://img.shields.io/badge/Portfolio-venkateshcreations-8C7BFF?style=flat-square&logo=googlechrome&logoColor=white" alt="Portfolio" /></a>
    <a href="https://github.com/venkateshcreations"><img src="https://img.shields.io/badge/GitHub-venkateshcreations-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub profile" /></a>
  </p>
</div>

---

## License

Released under the **MIT License** &mdash; free to use, modify and share.
