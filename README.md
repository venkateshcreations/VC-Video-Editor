# VC-Video Editor

A lightweight, fast, **100% offline** Windows desktop video editor built with **Tauri 2**, **React**, **TypeScript**, **Tailwind CSS**, **Zustand**, and **Rust + FFmpeg**.

- **No account, no login, no telemetry, no cloud sync, no internet required.**
- All media probing, thumbnails, waveforms, proxy generation, project persistence, autosave recovery, and video/audio exporting run locally on your machine.

## Features

- **Multi-Track Timeline**: Video, Audio, Text, and Overlay tracks with drag-and-drop, snapping, trimming, splitting (`Ctrl+B`), ripple delete (`Shift+Delete`), duplicate, copy/paste, track mute/hide/lock, and zoom.
- **Real-Time Preview**: Multi-layer compositing with transforms, cropping, color adjustments, effects, transitions, text overlays, shapes, and stickers.
- **Inspector**: Per-clip timing, speed, opacity, text typography, shape styling, transform, crop, 11-band color & tone grading, effects, transitions, audio volume/fades, reverse clip, freeze frame, and audio detach.
- **Offline FFmpeg Export**: Export to MP4, MOV, or WebM with H.264, HEVC, or VP9, resolution & FPS scaling, quality/CRF presets, and hardware encoder detection (NVENC, QSV, AMF).
- **Resilient Persistence**: Local JSON project files, configurable autosave with crash recovery on the Home screen, missing-media relinking, and customizable keyboard shortcuts.

## Development

### Prerequisites

- Node.js 20+
- Rust toolchain (`cargo`, `rustc`) + Windows GNU/MSVC toolchain
- Bundled FFmpeg & FFprobe in `src-tauri/resources/ffmpeg/`

### Commands

```bash
npm install
npm run typecheck   # Run TypeScript compiler check
npm run test        # Run Vitest unit tests
npm run build       # Typecheck and build Vite production bundle
npm run tauri:dev   # Launch Tauri desktop app in dev mode
npm run tauri:build # Build Windows installer / executable
```

See [docs/USER_GUIDE.md](docs/USER_GUIDE.md) for a complete editing walkthrough and keyboard shortcut reference.
