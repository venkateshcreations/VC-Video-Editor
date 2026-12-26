# VC-Video Editor — User Guide

Welcome to **VC-Video Editor**, a private, 100% offline desktop video editor for Windows.

## 1. Getting Started

When you launch VC-Video Editor, you start on the **Home** screen:

- **New Project**: Choose a canvas preset (1080p Landscape, 9:16 Vertical, 1:1 Square, 4K, etc.) and frame rate (`24`, `25`, `30`, `50`, or `60` fps).
- **Open Project**: Open an existing `.vcve` project file from your computer.
- **Import Media**: Pick video, audio, or image files directly—VC-Video Editor automatically creates a matching project and places them on the timeline.
- **Recent Projects & Autosave Recovery**: Reopen recent projects or restore unsaved work from local autosaves.

## 2. Workspace Overview

- **Top Toolbar**: Return Home, create/open/save projects, Undo/Redo, import media, switch preview quality (`Auto`, `Full`, `Proxy`), view shortcuts, open Settings, or Export.
- **Left Library Panel**:
  - **Media & Audio**: Import and manage project assets, generate proxies, or relink missing files.
  - **Text, Stickers & Shapes**: Add styled text presets, emojis, badges, and vector shapes.
  - **Transitions, Effects & Filters**: Apply transitions, visual effects, and color presets to selected clips.
- **Center Preview**: Real-time playback canvas with transport controls, frame stepping, volume/mute, original-vs-graded comparison toggle, and fullscreen mode.
- **Right Inspector**:
  - When **no clip is selected**: Edit project name, canvas resolution, frame rate, and background color.
  - When **a clip is selected**: Adjust timing, speed, opacity, text typography, shape fill/stroke, transform, crop, color grading, effects, transitions, audio volume/fades, or run **Reverse**, **Freeze Frame**, and **Detach Audio**.
- **Bottom Timeline**: Drag clips across tracks, trim edges, split at the playhead, toggle snapping, and manage track visibility/mute/lock.

## 3. Exporting Video

Click **Export** in the top-right toolbar (or press `Ctrl+E`) to open the Export modal:

1. Choose **Container Format** (`MP4`, `MOV`, `WebM`) and **Video Codec** (`H.264`, `HEVC`, `VP9`).
2. Select **Resolution**, **Frame Rate**, **Quality Preset**, and **Hardware Acceleration** (`Auto`, `NVENC`, `QSV`, `AMF`, or `Software`).
3. Click **Export** to render locally with FFmpeg. You can monitor live progress, FPS, speed, and ETA, or cancel at any time.

## 4. Default Keyboard Shortcuts

| Action | Shortcut |
| --- | --- |
| New Project | `Ctrl+N` |
| Open Project | `Ctrl+O` |
| Save Project | `Ctrl+S` |
| Save Project As | `Ctrl+Shift+S` |
| Import Media | `Ctrl+I` |
| Export Video | `Ctrl+E` |
| Undo / Redo | `Ctrl+Z` / `Ctrl+Y` |
| Play / Pause | `Space` |
| Previous / Next Frame | `Left` / `Right` |
| Go to Start / End | `Home` / `End` |
| Split at Playhead | `Ctrl+B` |
| Delete / Ripple Delete | `Delete` / `Shift+Delete` |
| Duplicate / Copy / Paste | `Ctrl+D` / `Ctrl+C` / `Ctrl+V` |
| Zoom Timeline In / Out | `Ctrl+=` / `Ctrl+-` |
| Toggle Snapping | `N` |

All shortcuts can be customized in **Settings → Shortcuts**.
