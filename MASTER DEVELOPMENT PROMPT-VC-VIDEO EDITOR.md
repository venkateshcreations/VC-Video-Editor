MASTER DEVELOPMENT PROMPT: VC-VIDEO EDITOR

Act as a world-class desktop application architect, senior Windows software engineer, video editing engine developer, UX/UI designer, and multimedia processing specialist.

Your mission is to DESIGN, DEVELOP, TEST, AND DELIVER a complete, functional Windows desktop video editing application called:

VC-Video Editor

This must be a real, usable desktop video editor, not a prototype, mockup, UI-only design, or demonstration application.

The application should combine a lightweight architecture with a premium professional editing experience.

==================================================

CORE PRODUCT VISION

Build a Windows-based lightweight video editing application that allows users to edit videos locally without requiring any online services.

NON-NEGOTIABLE REQUIREMENTS:

No signup.
No login.
No user accounts.
No internet requirement.
No cloud storage.
No online activation.
No subscription.
No forced registration.
No telemetry or tracking.
No advertisements.
No background network connections.
No external API dependencies.
No online project synchronization.

The application must work completely offline after installation.

All editing, rendering, media processing, project management, and exporting must happen locally on the user's computer.

Users must be able to launch the application and immediately start editing.

==================================================

RECOMMENDED TECHNOLOGY STACK

Build using a lightweight, maintainable Windows desktop architecture.

Preferred stack:

Desktop framework: Tauri 2.
Frontend: React + TypeScript.
UI: Tailwind CSS.
Icons: Lucide.
Backend: Rust.
Video processing: FFmpeg / FFprobe.
Timeline rendering: Custom React-based timeline.
Local persistence: SQLite or local JSON project files.
State management: Zustand.
Media preview: Native video playback with optimized preview handling.
Packaging: Windows MSI and portable executable where practical.

Use locally bundled dependencies.

Do not depend on CDN-hosted libraries, online fonts, remote APIs, or cloud services.

FFmpeg and FFprobe must be properly bundled or distributed through a legally compliant local installation strategy.

Ensure the software and its dependencies have appropriate licensing for redistribution.

Prioritize low memory usage, fast startup, responsive controls, and efficient rendering.

==================================================

PREMIUM UI/UX DESIGN SYSTEM

Create an ultra-premium, modern, professional video editing interface.

Design inspiration:

Professional desktop creative software.
Premium cinematic editing suites.
Modern productivity applications.
Minimalist dark studio environments.

Visual style:

Default dark theme.
Deep charcoal and graphite backgrounds.
Subtle borders and separators.
Elegant purple/blue accent colors.
Beautiful gradients used sparingly.
Modern typography.
Rounded corners.
Subtle shadows.
Smooth transitions.
Premium tooltips.
Consistent iconography.
Excellent spacing and alignment.

Avoid:

Cheap-looking UI.
Excessive gradients.
Oversized buttons.
Cluttered toolbars.
Excessive animations.
Unnecessary decorative elements.

Application layout:

A. TOP HEADER

VC-Video Editor branding.
Project name.
New Project.
Open Project.
Save.
Undo.
Redo.
Export.
Settings.
Window controls.

B. LEFT SIDEBAR

Create an icon-based navigation sidebar containing:

Media Library.
Audio.
Text.
Transitions.
Effects.
Filters.
Stickers and Shapes.
Project Assets.

C. MEDIA PANEL

Include:

Import media.
Drag-and-drop file import.
Video thumbnails.
Image thumbnails.
Audio waveforms.
Media search.
File information.
Duration.
Resolution.
Frame rate.
File type.
Local media organization.

D. CENTRAL PREVIEW MONITOR

Include:

Large video preview.
Play/pause.
Previous frame.
Next frame.
Timeline timecode.
Playback progress.
Fullscreen preview.
Aspect ratio selection.
Preview quality selection.
Fit-to-screen and zoom controls.

E. RIGHT INSPECTOR PANEL

Show contextual properties depending on the selected timeline item.

Include:

Position.
Scale.
Rotation.
Opacity.
Volume.
Speed.
Crop.
Color settings.
Text settings.
Animation settings.

F. BOTTOM MULTITRACK TIMELINE

Create a professional multitrack timeline.

Include:

Video tracks.
Audio tracks.
Text tracks.
Overlay tracks.
Image tracks.
Multiple clip support.
Drag-and-drop clips.
Clip trimming.
Split.
Ripple delete.
Track locking.
Track hiding.
Track muting.
Track naming.
Timeline zoom.
Timeline scrolling.
Snapping.
Playhead.
Waveforms.
Thumbnail strips.
Clip selection.
Multi-selection.
Undo and redo.

The interface must be resizable, responsive, and usable on standard Windows desktop displays.

==================================================

VIDEO EDITING FEATURES

Implement actual working functionality.

VIDEO IMPORT:

MP4.
MOV.
MKV.
AVI.
WEBM.
M4V.
Other formats supported by the bundled media engine.

IMAGE IMPORT:

PNG.
JPG.
JPEG.
WEBP.
BMP.

AUDIO IMPORT:

MP3.
WAV.
AAC.
FLAC.
M4A.
OGG.

CORE EDITING:

Cut.
Trim.
Split.
Crop.
Rotate.
Resize.
Duplicate.
Delete.
Move.
Reorder.
Freeze frame.
Reverse.
Speed adjustment.
Slow motion.
Fast motion.
Volume adjustment.
Audio fade in.
Audio fade out.
Video fade in.
Video fade out.
Opacity adjustment.
Aspect ratio adjustment.

Support precise editing with frame-level playhead navigation.

==================================================

PROFESSIONAL TIMELINE SYSTEM

The timeline is one of the most important parts of this application.

Build a responsive, multitrack editing timeline.

Required functionality:

Multiple video clips on different tracks.
Multiple audio tracks.
Overlay tracks.
Text tracks.
Drag-and-drop positioning.
Clip snapping.
Timeline ruler.
Frame-level precision.
Playhead scrubbing.
Zoom in/out.
Horizontal scrolling.
Track resizing.
Clip trimming handles.
Split at playhead.
Clip duplication.
Clip deletion.
Track locking.
Track muting.
Track visibility.
Waveform rendering.
Thumbnail previews.
Undo/redo history.

Implement timeline interactions carefully.

Do not allow clips to disappear unexpectedly or become incorrectly positioned.

Maintain consistent timeline time calculations and frame-rate handling.

==================================================

TEXT AND TITLE EDITOR

Build a professional text editing module.

Features:

Add text.
Add titles.
Add subtitles.
Custom fonts.
Font size.
Font weight.
Text alignment.
Text color.
Background color.
Outline.
Shadow.
Letter spacing.
Line spacing.
Text positioning.
Text rotation.
Text opacity.
Text duration.
Text animation presets.

Provide attractive built-in title styles:

Cinematic Title.
Minimal Title.
Modern Subtitle.
Bold Headline.
Social Media Caption.
Lower Third.
Intro Title.
End Credits.

All text should be editable directly through the inspector.

==================================================

TRANSITIONS AND EFFECTS

Implement practical, locally processed transitions.

Transitions:

Fade.
Cross Dissolve.
Wipe.
Slide.
Zoom.
Push.
Blur Transition.
Dip to Black.
Dip to White.

Video effects:

Blur.
Sharpen.
Vignette.
Glow.
Grain.
Black and White.
Sepia.
Saturation.
Contrast.
Brightness.
Hue.
Exposure.

Provide effect intensity controls.

Support applying, adjusting, disabling, and removing effects.

==================================================

COLOR CORRECTION

Build a basic professional color correction panel.

Include:

Brightness.
Contrast.
Saturation.
Temperature.
Tint.
Highlights.
Shadows.
Exposure.
Gamma.
Vibrance.
Hue.

Provide:

Before/after preview.
Reset controls.
Preset filters.
Real-time preview where performance permits.

==================================================

AUDIO EDITING

Include:

Background music.
Multiple audio tracks.
Audio trimming.
Volume adjustment.
Fade in/out.
Audio waveform display.
Mute.
Audio synchronization.
Basic audio mixing.
Audio extraction from video.
Audio replacement.
Voiceover recording, if supported reliably.

Support audio peak visualization and basic clipping warnings.

==================================================

EXPORT SYSTEM

Build a reliable local export engine using FFmpeg.

Export formats:

MP4.
MOV where supported.
WebM.

Export resolutions:

480p.
720p.
1080p.
1440p.
4K.

Export frame rates:

24 FPS.
25 FPS.
30 FPS.
50 FPS.
60 FPS.

Include:

Quality presets.
Bitrate settings.
Video codec selection where supported.
Audio codec selection.
Audio bitrate.
Output folder selection.
Export progress.
Estimated remaining time.
Cancel export.
Export completion notification.

Prioritize H.264 MP4 as the default export format for compatibility.

Use hardware encoding when supported by the system, with software encoding fallback.

Export must use the actual timeline state, not simply copy the original video.

Ensure audio/video synchronization and correct handling of different source frame rates.

==================================================

PROJECT MANAGEMENT

Implement local project management.

Features:

New Project.
Open Project.
Save Project.
Save As.
Autosave.
Recent Projects.
Project recovery.
Project settings.
Timeline settings.
Custom project frame rate.
Project resolution.
Aspect ratio selection.

Use a documented, versioned project format.

Projects must preserve:

Media references.
Timeline positions.
Clip trims.
Effects.
Transitions.
Audio settings.
Text settings.
Track structure.
Export settings.

Warn users if source files are missing.

Provide relinking functionality.

Never silently delete user project data.

==================================================

PROJECT START SCREEN

Create an elegant application launch screen.

Include:

VC-Video Editor logo.
New Project button.
Open Existing Project.
Recent Projects.
Import Media.
Project thumbnails.
Application version.
Settings.

Do not display signup, login, account creation, or cloud options.

Users should be able to start editing immediately.

==================================================

APPLICATION SETTINGS

Include:

Dark theme.
Light theme.
UI scaling.
Preview quality.
Default export location.
Default project location.
Autosave interval.
Cache management.
Hardware acceleration.
Proxy media settings.
Keyboard shortcuts.
Reset preferences.
Application information.

All settings must work offline.

==================================================

PERFORMANCE OPTIMIZATION

The application must be lightweight and optimized.

Priorities:

Fast startup.
Low idle memory consumption.
Efficient media decoding.
Responsive timeline.
Asynchronous media processing.
Thumbnail caching.
Lazy loading.
Proxy editing for demanding footage.
Efficient waveform generation.
Optimized preview rendering.
Background rendering.
Memory cleanup.
Hardware acceleration where available.

Never freeze the entire interface during imports, thumbnail generation, or exports.

Use background processing and progress indicators.

If the hardware is insufficient for high-resolution real-time playback, automatically offer lower-resolution preview or proxy workflows.

==================================================

SECURITY AND PRIVACY

The application must be completely local-first.

Requirements:

No authentication infrastructure.
No remote databases.
No tracking scripts.
No analytics.
No remote configuration.
No cloud APIs.
No online activation.
No hidden network communication.

Store application data locally.

Validate imported files and handle corrupted or unsupported media safely.

Avoid executing imported files as programs.

Do not expose unnecessary filesystem access to the frontend.

==================================================

KEYBOARD SHORTCUTS

Implement professional shortcuts:

Ctrl + N: New Project.
Ctrl + O: Open Project.
Ctrl + S: Save Project.
Ctrl + Shift + S: Save As.
Ctrl + Z: Undo.
Ctrl + Y: Redo.
Space: Play/Pause.
Delete: Delete Selected Clip.
S: Split at Playhead.
Ctrl + C: Copy.
Ctrl + V: Paste.
Ctrl + D: Duplicate.
Home: Go to Timeline Start.
End: Go to Timeline End.
Arrow Left: Previous Frame.
Arrow Right: Next Frame.

Allow shortcut customization in settings.

==================================================

ERROR HANDLING

Handle all common failures:

Unsupported media.
Corrupted video.
Missing media files.
Insufficient disk space.
Export failure.
Out-of-memory situations.
FFmpeg errors.
Missing codecs.
Invalid project files.
Application crashes.

Show clear, user-friendly error messages.

Do not silently fail.

Protect projects through autosave and recovery mechanisms.

==================================================

SOFTWARE ARCHITECTURE

Organize the code into clean modules.

Suggested structure:

src/ components/ Header/ Sidebar/ MediaLibrary/ Preview/ Timeline/ Inspector/ Export/ Dialogs/

features/ media/ timeline/ audio/ video/ text/ effects/ transitions/ color/ projects/ settings/

stores/ hooks/ services/ utils/ types/ styles/

src-tauri/ src/ commands/ media/ rendering/ projects/ export/ filesystem/ performance/

capabilities/ tauri.conf.json

Use clear boundaries between UI, project state, timeline logic, media processing, and export operations.

==================================================

DEVELOPMENT EXECUTION PLAN

Do not attempt to create every feature as a superficial implementation.

Develop in phases.

PHASE 1:

Project setup.
Windows desktop shell.
Premium UI.
Application home screen.
Media import.
Media library.
Video preview.

PHASE 2:

Timeline engine.
Multiple tracks.
Drag-and-drop.
Trimming.
Splitting.
Playback and scrubbing.
Undo and redo.

PHASE 3:

Audio editing.
Text editor.
Titles.
Transitions.
Video effects.
Color correction.

PHASE 4:

FFmpeg rendering pipeline.
Export settings.
Export progress.
Hardware acceleration.
Audio/video synchronization.

PHASE 5:

Project saving.
Project recovery.
Autosave.
Settings.
Performance optimization.

PHASE 6:

Complete application testing.
Windows installer.
Portable build.
Offline verification.
Final quality assurance.

==================================================

QUALITY ASSURANCE

Test all major features with real video, audio, and image files.

Verify:

Application launches without internet.
Application works without any account.
Media import works.
Video preview works.
Timeline interactions work.
Editing operations work.
Undo/redo works.
Project saving works.
Project reopening works.
Export creates valid video files.
Audio remains synchronized.
Export cancellation works.
Missing-media handling works.
Application remains responsive.

Do not mark a feature as complete until it has been implemented and tested.

==================================================

FINAL DELIVERY

Deliver a fully functional Windows desktop application.

Required deliverables:

Complete source code.
Working Windows application.
Windows installer.
Portable executable where practical.
Bundled multimedia dependencies.
Application icon.
README documentation.
Build instructions.
Offline installation instructions.
Basic user guide.

Application name must appear consistently as:

VC-Video Editor

The final product must look premium, feel responsive, and work reliably.

==================================================

FINAL DEVELOPMENT INSTRUCTION

Start by inspecting the development environment.

Then create the application architecture and implement Phase 1.

Do not stop after generating a plan or designing the interface.

Write the actual source code, run the application, test it, fix errors, and continue implementing the phases.

If a feature is too complex for the initial version, create a properly structured, functional implementation rather than a fake button or placeholder.

Never claim that a feature works unless it actually works.

The ultimate objective is to deliver a lightweight, private, completely offline Windows video editor that users can install, open, and use immediately without signing up or logging in.

PRODUCT: VC-Video Editor PLATFORM: Windows 10 / Windows 11 MODE: 100% Offline DESIGN: Ultra-Premium Professional PRIORITY: Lightweight + Reliable + Functional