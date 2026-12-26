import sharp from 'sharp';
import fs from 'node:fs/promises';

const root = 'webpage';
const shotsDir = `${root}/assets/screenshots`;
const filmDir = `${root}/assets/film`;
await fs.mkdir(shotsDir, { recursive: true });
await fs.mkdir(filmDir, { recursive: true });

const shots = [
  ['hero', '_capture-hero.png', 2400, 1500],
  ['home', '_capture-home.png', 2160, 1350],
  ['text', '_capture-text.png', 2400, 1500],
  ['transitions', '_capture-transitions.png', 2400, 1500],
  ['effects', '_capture-effects.png', 2400, 1500],
  ['audio', '_capture-audio.png', 2400, 1500],
  ['export', '_capture-export.png', 2400, 1500],
  ['stickers', '_capture-stickers.png', 2400, 1500],
  ['shapes', '_capture-shapes.png', 2400, 1500],
  ['filters', '_capture-filters.png', 2400, 1500],
];

const report = [];
for (const [name, file] of shots) {
  const out = `${shotsDir}/${name}.webp`;
  await sharp(`${root}/${file}`).webp({ quality: 86, effort: 6 }).toFile(out);
  const st = await fs.stat(out);
  report.push([`screenshots/${name}.webp`, st.size]);
}

// Timeline detail crop from the hero capture
{
  const out = `${shotsDir}/timeline.webp`;
  await sharp(`${root}/_capture-hero.png`)
    .extract({ left: 0, top: 1004, width: 2400, height: 496 })
    .webp({ quality: 88, effort: 6 })
    .toFile(out);
  const st = await fs.stat(out);
  report.push(['screenshots/timeline.webp', st.size]);
}

// Film frames (1920x1080 composed frames)
for (const [name, file] of [
  ['title', '_preview-title.jpg'],
  ['location', '_preview-location.jpg'],
]) {
  const out = `${filmDir}/${name}.webp`;
  await sharp(`${root}/${file}`).webp({ quality: 86, effort: 6 }).toFile(out);
  const st = await fs.stat(out);
  report.push([`film/${name}.webp`, st.size]);
}

// Source film stills, resized for the chapter rows / strip
for (const [name, file] of [
  ['still-aurora', 'aurora.jpg'],
  ['still-coast', 'coast.jpg'],
  ['still-forest', 'forest.jpg'],
  ['still-ocean', 'ocean.jpg'],
  ['still-night', 'night.jpg'],
]) {
  const out = `${filmDir}/${name}.webp`;
  await sharp(`${root}/_capture-assets/${file}`).resize({ width: 1200 }).webp({ quality: 84, effort: 6 }).toFile(out);
  const st = await fs.stat(out);
  report.push([`film/${name}.webp`, st.size]);
}

let total = 0;
for (const [name, size] of report) {
  total += size;
  console.log(name.padEnd(38), `${(size / 1024).toFixed(0)} KB`);
}
console.log('total'.padEnd(38), `${(total / 1024 / 1024).toFixed(2)} MB`);
