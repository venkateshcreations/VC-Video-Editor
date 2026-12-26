import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1B2029"/>
      <stop offset="0.55" stop-color="#101319"/>
      <stop offset="1" stop-color="#080A0E"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.72" cy="0.3" r="0.75">
      <stop offset="0" stop-color="#FF6238" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#FF6238" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="mark" x1="0.15" y1="0.1" x2="0.9" y2="0.95">
      <stop offset="0" stop-color="#FF8A4C"/>
      <stop offset="0.55" stop-color="#FF6238"/>
      <stop offset="1" stop-color="#F23D5B"/>
    </linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.16"/>
      <stop offset="0.4" stop-color="#FFFFFF" stop-opacity="0.03"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0.06"/>
    </linearGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="26" stdDeviation="34" flood-color="#000000" flood-opacity="0.55"/>
    </filter>
  </defs>
  <rect x="32" y="32" width="960" height="960" rx="224" fill="url(#bg)"/>
  <rect x="32" y="32" width="960" height="960" rx="224" fill="url(#glow)"/>
  <rect x="52" y="52" width="920" height="920" rx="206" fill="none" stroke="url(#rim)" stroke-width="4"/>
  <g filter="url(#shadow)">
    <path d="M398 300 C398 274 425 258 448 271 L742 462 C765 476 765 508 742 522 L448 713 C425 726 398 710 398 684 Z"
          fill="url(#mark)" stroke="url(#mark)" stroke-width="52" stroke-linejoin="round"/>
  </g>
  <g fill="#2DD4BF">
    <rect x="252" y="452" width="30" height="80" rx="15"/>
    <rect x="302" y="410" width="30" height="164" rx="15" opacity="0.85"/>
  </g>
  <circle cx="792" cy="312" r="30" fill="#F2F0EA" opacity="0.92"/>
</svg>`;

const outDir = resolve(root, 'scripts');
mkdirSync(outDir, { recursive: true });
const outFile = resolve(outDir, 'app-icon.png');
await sharp(Buffer.from(svg)).resize(1024, 1024).png().toFile(outFile);

const svgOut = resolve(root, 'public', 'icon.svg');
mkdirSync(resolve(root, 'public'), { recursive: true });
await sharp(Buffer.from(svg)).resize(256, 256).png().toFile(resolve(root, 'public', 'favicon.png'));

const { writeFileSync } = await import('node:fs');
writeFileSync(svgOut, svg.trim() + '\n');
console.log('icon written:', outFile);
