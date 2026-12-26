import { chromium } from 'playwright-core';

const executablePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1.5 });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
page.on('console', (m) => {
  if (m.type() === 'error') console.log('CONSOLE:', m.text().slice(0, 300));
});
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);

await page.evaluate(async () => {
  const { useEditor } = await import('/src/store/useEditor.ts');
  const C = await import('/src/constants.ts');
  const A = '/webpage/_capture-assets';

  const project = C.createEmptyProject('Solstice — A Short Film', 1920, 1080, 30);
  project.exportSettings = { ...project.exportSettings, fileName: 'Solstice — Final Cut', fps: '30', quality: 'high', crf: 17 };

  const img = (id, name, file) => ({
    id, path: `${A}/${file}`, name, kind: 'image', duration: 5, width: 1920, height: 1080, fps: 30,
    videoCodec: '', audioCodec: '', container: 'image', hasAudio: false, hasVideo: true, fileSize: 0,
    bitrate: 0, sampleRate: 0, channels: 0, webPlayable: true, rotation: 0,
  });
  project.media = [
    img('m1', '01 · First Light', 'aurora.jpg'),
    img('m2', '02 · Alpine Lake', 'coast.jpg'),
    img('m3', '03 · Pine Valley', 'forest.jpg'),
    img('m4', '04 · Golden Coast', 'ocean.jpg'),
    img('m5', '05 · After Dark', 'night.jpg'),
    {
      id: 'm-audio', path: `${A}/solstice-score.wav`, name: 'Solstice — Original Score', kind: 'audio',
      duration: 27.6, width: 0, height: 0, fps: 0, videoCodec: '', audioCodec: 'pcm_s16le', container: 'wav',
      hasAudio: true, hasVideo: false, fileSize: 0, bitrate: 1411, sampleRate: 48000, channels: 2,
      webPlayable: true, rotation: 0,
    },
  ];

  const clip = (id, trackId, kind, name, start, duration, extra = {}) => {
    const base = C.createClipDefaults(kind);
    return { ...base, id, trackId, name, start, duration, ...extra, color: { ...base.color, ...(extra.color || {}) } };
  };

  const titleStyle = {
    ...C.TEXT_PRESETS[0].style,
    text: 'SOLSTICE',
    fontFamily: 'Georgia',
    fontSize: 150,
    fontWeight: 700,
    italic: false,
    color: '#FBF7EF',
    align: 'center',
    lineHeight: 1.1,
    letterSpacing: 26,
    uppercase: true,
  };

  const grade1 = { contrast: 18, saturation: 10, temperature: 16, vibrance: 18, shadows: -14, highlights: -10, exposure: 6 };
  const grade4 = { contrast: 12, saturation: 12, temperature: 14, vibrance: 14, highlights: -8 };

  project.clips = [
    clip('c1', 'track-video', 'image', 'First Light', 0, 6.0, {
      mediaId: 'm1', color: grade1, fadeIn: 0.6,
      effects: [
        { id: 'fx-v1', type: 'vignette', intensity: 46, enabled: true },
        { id: 'fx-g1', type: 'grain', intensity: 16, enabled: true },
        { id: 'fx-l1', type: 'glow', intensity: 18, enabled: true },
      ],
    }),
    clip('c2', 'track-video', 'image', 'Alpine Lake', 5.5, 6.0, { mediaId: 'm2', transitionIn: { type: 'crossDissolve', duration: 0.5 } }),
    clip('c3', 'track-video', 'image', 'Pine Valley', 11.0, 6.0, { mediaId: 'm3', transitionIn: { type: 'wipeRight', duration: 0.5 } }),
    clip('c4', 'track-video', 'image', 'Golden Coast', 16.5, 6.0, {
      mediaId: 'm4', transitionIn: { type: 'zoom', duration: 0.5 }, color: grade4,
      effects: [{ id: 'fx-v4', type: 'vignette', intensity: 35, enabled: true }],
    }),
    clip('c5', 'track-video', 'image', 'After Dark', 22.0, 6.0, { mediaId: 'm5', transitionIn: { type: 'dipBlack', duration: 0.6 } }),

    clip('t1', 'track-text', 'text', 'Title — Solstice', 0.8, 3.8, {
      overlayKind: 'text', textData: titleStyle, textOverlayPath: `${A}/overlay-title.png`,
      muted: true, volume: 0, fadeIn: 0.7, fadeOut: 0.5,
    }),
    clip('t2', 'track-text', 'text', 'Caption — Alpine Lake', 6.4, 4.2, {
      overlayKind: 'text', textOverlayPath: `${A}/overlay-location.png`,
      muted: true, volume: 0, fadeIn: 0.5, fadeOut: 0.5,
      textData: { ...titleStyle, text: 'Where the water holds the sky.', fontFamily: 'Georgia', fontSize: 46, fontWeight: 400, italic: true, letterSpacing: 0, uppercase: false, align: 'left' },
    }),
    clip('t3', 'track-text', 'text', 'Closing Line', 22.6, 4.6, {
      overlayKind: 'text', textOverlayPath: `${A}/overlay-quote.png`,
      muted: true, volume: 0, fadeIn: 0.8, fadeOut: 0.8,
      textData: { ...titleStyle, text: 'Every ending is another first light.', fontFamily: 'Georgia', fontSize: 52, fontWeight: 400, italic: true, letterSpacing: 0, uppercase: false, align: 'center' },
    }),

    clip('o1', 'track-overlay', 'text', 'Cinemascope Frame', 0, 5.5, {
      overlayKind: 'shape', muted: true, volume: 0, textOverlayPath: `${A}/overlay-bars.png`,
      shapeData: C.makeShapeData('rectangle', { fill: '#04050A', fillOpacity: 1, widthFrac: 0.99, aspect: 16 / 9 }),
    }),
    clip('o2', 'track-overlay', 'text', 'Film Badge', 11.6, 5.6, {
      overlayKind: 'shape', muted: true, volume: 0, textOverlayPath: `${A}/overlay-badge.png`,
      shapeData: C.makeShapeData('badge', { fill: '#0B0E16', fillOpacity: 1, widthFrac: 0.14, aspect: 6, label: 'A SHORT FILM · 2026', fg: '#D9B97C' }),
    }),

    clip('a1', 'track-audio', 'audio', 'Solstice — Original Score', 0, 27.6, {
      mediaId: 'm-audio', volume: 0.85, fadeIn: 1.2, fadeOut: 2.4,
    }),
  ];

  project.markers = [
    { id: 'mk1', time: 0.6, label: 'First Light', color: '#F5C15A' },
    { id: 'mk2', time: 5.8, label: 'Alpine Lake', color: '#5EEAD4' },
    { id: 'mk3', time: 11.2, label: 'Pine Valley', color: '#86EFAC' },
    { id: 'mk4', time: 16.8, label: 'Golden Coast', color: '#FDBA74' },
    { id: 'mk5', time: 22.4, label: 'After Dark', color: '#A5B4FC' },
  ];

  const N = 900;
  const wave = Array.from({ length: N }, (_, i) => {
    const x = i / (N - 1);
    const t = x * 27.6;
    const env = Math.pow(Math.sin(Math.PI * x), 0.42) * (0.62 + 0.25 * Math.sin(t * 0.42));
    const pulse = 0.52 + 0.24 * Math.sin(t * 2.1 + 0.5) + 0.16 * Math.sin(t * 5.3 + 1.3) + 0.1 * Math.sin(t * 9.1);
    const jitter = 0.6 + 0.4 * Math.abs(Math.sin(i * 12.9898) * Math.cos(i * 4.1414));
    return Math.max(0.05, Math.min(1, env * pulse * jitter));
  });

  const thumbs = {};
  for (const m of project.media) if (m.kind === 'image') thumbs[m.id] = m.path;

  useEditor.setState({
    booted: true,
    screen: 'editor',
    project,
    projectPath: null,
    dirty: false,
    past: [],
    future: [],
    selection: ['c1'],
    selectedTrackId: 'track-video',
    selectedMediaId: 'm1',
    time: 2.8,
    playing: false,
    pps: 46,
    timelineHeight: 342,
    leftTab: 'media',
    thumbs,
    waveforms: { 'm-audio': wave },
    overlayPending: false,
    modal: null,
    toasts: [],
    importingCount: 0,
    busyLabel: null,
    exporting: false,
    exportProgress: null,
    exportDone: null,
    previewOriginal: false,
    previewFullscreen: false,
    recent: [],
    autosaves: [],
  });
});

async function settle(ms = 700) {
  await page.waitForTimeout(ms);
  await page.evaluate(async () => {
    await Promise.all(
      Array.from(document.images)
        .filter((img) => !img.complete)
        .map((img) => new Promise((res) => { img.onload = img.onerror = res; }))
    );
  });
  await page.waitForTimeout(300);
}

async function setState(patch) {
  await page.evaluate(async (p) => {
    const { useEditor } = await import('/src/store/useEditor.ts');
    useEditor.setState(p);
  }, patch);
  await page.waitForTimeout(450);
}

async function setSection(title, open) {
  const changed = await page.evaluate(({ title, open }) => {
    const insp = Array.from(document.querySelectorAll('aside')).at(-1);
    if (!insp) return 'no-inspector';
    const btn = Array.from(insp.querySelectorAll('button')).find(
      (b) => b.textContent.trim().replace(/\s+/g, ' ').toLowerCase() === title.toLowerCase()
    );
    if (!btn) return 'no-button';
    const sec = btn.closest('section');
    const isOpen = sec.children.length > 1;
    if (isOpen !== open) btn.click();
    return isOpen !== open ? 'clicked' : 'already';
  }, { title, open });
  if (changed === 'no-button' || changed === 'no-inspector') throw new Error(`section ${title}: ${changed}`);
  await page.waitForTimeout(350);
}

async function shot(name) {
  await settle(350);
  await page.screenshot({ path: `webpage/_capture-${name}.png` });
  console.log('shot', name);
}

/* ---------- 1. HERO: colour grading ---------- */
await setState({ selection: ['c1'], selectedTrackId: 'track-video', time: 2.8, leftTab: 'media', modal: null });
await setSection('Timing & Speed', false);
await setSection('Color & Tone', true);
await settle(1200);
await shot('hero');

/* ---------- 2. TEXT & TITLES ---------- */
await setState({ selection: ['t1'], selectedTrackId: 'track-text', time: 2.8, leftTab: 'text' });
await settle(900);
await shot('text');

/* ---------- 3. TRANSITIONS ---------- */
await setState({ selection: ['c2'], selectedTrackId: 'track-video', time: 5.75, leftTab: 'transitions' });
await page.evaluate(() => {
  const left = document.querySelectorAll('aside')[0];
  const chip = Array.from(left.querySelectorAll('button')).find((b) => b.textContent.includes('First Light') && b.textContent.includes('Alpine Lake'));
  if (!chip) throw new Error('before chip not found');
  chip.click();
});
await page.waitForTimeout(350);
await page.evaluate(async () => {
  const { useEditor } = await import('/src/store/useEditor.ts');
  useEditor.setState({ time: 5.75 });
});
await settle(900);
await setSection('Timing & Speed', false);
await setSection('Transitions', true);
await shot('transitions');

/* ---------- 4. EFFECTS ---------- */
await setState({ selection: ['c1'], selectedTrackId: 'track-video', time: 3.4, leftTab: 'effects' });
await settle(900);
await setSection('Timing & Speed', false);
await setSection('Color & Tone', false);
await setSection('Effects', true);
await shot('effects');

/* ---------- 5. AUDIO ---------- */
await setState({ selection: ['a1'], selectedTrackId: 'track-audio', time: 8.4, leftTab: 'audio' });
await settle(900);
await setSection('Timing & Speed', false);
await setSection('Transitions', false);
await shot('audio');

/* ---------- 6. EXPORT MODAL ---------- */
await setState({ selection: ['c4'], selectedTrackId: 'track-video', time: 19.2, leftTab: 'media', modal: { type: 'export' } });
await settle(900);
await shot('export');

/* ---------- 7. STICKERS ---------- */
await setState({ selection: ['c3'], selectedTrackId: 'track-video', time: 13.2, leftTab: 'stickers', modal: null });
await settle(900);
await shot('stickers');

/* ---------- 8. SHAPES ---------- */
await setState({ selection: ['o2'], selectedTrackId: 'track-overlay', time: 13.2, leftTab: 'assets' });
await settle(900);
await shot('shapes');

/* ---------- 9. COLOR / FILTERS ---------- */
await setState({ selection: ['c4'], selectedTrackId: 'track-video', time: 19.2, leftTab: 'filters' });
await settle(900);
await shot('filters');

await browser.close();
