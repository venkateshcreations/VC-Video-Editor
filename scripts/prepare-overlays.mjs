import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const OUT = 'webpage/_capture-assets';
await mkdir(OUT, { recursive: true });

const W = 1920;
const H = 1080;
const GOLD = '#D9B97C';
const CREAM = '#FBF7EF';

const shadow = (id, blur = 14, dy = 6, opacity = 0.65) => `
  <filter id="${id}" x="-20%" y="-20%" width="140%" height="150%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="b"/>
    <feOffset in="b" dx="0" dy="${dy}" result="o"/>
    <feComponentTransfer in="o" result="d"><feFuncA type="linear" slope="${opacity}"/></feComponentTransfer>
    <feMerge><feMergeNode in="d"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;

async function render(name, svg) {
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(`${OUT}/${name}`);
  console.log('wrote', name);
}

function frame(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${shadow('sh', 16, 8, 0.62)}${shadow('shS', 8, 3, 0.6)}</defs>${inner}</svg>`;
}

/* 1. Cinemascope bars (2.39:1) */
await render(
  'overlay-bars.png',
  frame(`<rect x="0" y="0" width="${W}" height="138" fill="#04050A"/><rect x="0" y="942" width="${W}" height="138" fill="#04050A"/>`)
);

/* 2. Main title overlay — sits inside the picture area, credit sits on the bottom bar */
await render(
  'overlay-title.png',
  frame(`
    <g filter="url(#shS)">
      <text x="966" y="424" text-anchor="middle" font-family="Segoe UI" font-size="21" font-weight="600" letter-spacing="11" fill="#F3E7D0" opacity="0.94">A VC ORIGINAL FILM</text>
    </g>
    <line x1="898" y1="456" x2="1022" y2="456" stroke="${GOLD}" stroke-width="2" opacity="0.9"/>
    <rect x="955" y="451" width="10" height="10" fill="${GOLD}" transform="rotate(45 960 456)"/>
    <g filter="url(#sh)">
      <text x="975" y="640" text-anchor="middle" font-family="Georgia" font-size="164" font-weight="bold" letter-spacing="30" fill="${CREAM}">SOLSTICE</text>
    </g>
    <g filter="url(#shS)">
      <text x="963" y="716" text-anchor="middle" font-family="Segoe UI" font-size="22" font-weight="500" letter-spacing="6.6" fill="#F6F1E8" opacity="0.95">A JOURNEY FROM FIRST LIGHT TO NIGHTFALL</text>
    </g>
    <text x="963" y="1019" text-anchor="middle" font-family="Segoe UI" font-size="15" font-weight="600" letter-spacing="5.6" fill="#CFC4B2" opacity="0.78">A FILM BY VENKATESH AMMIREDDY</text>
  `)
);

/* 3. Location caption — lower-left of picture area */
await render(
  'overlay-location.png',
  frame(`
    <g filter="url(#sh)">
      <rect x="112" y="786" width="3" height="92" fill="${GOLD}" opacity="0.95"/>
      <text x="138" y="814" font-family="Segoe UI" font-size="17" font-weight="700" letter-spacing="6.4" fill="#F3E7D0" opacity="0.96">02 &#8212; ALPINE LAKE</text>
      <text x="136" y="874" font-family="Georgia" font-size="46" font-style="italic" fill="${CREAM}">Where the water holds the sky.</text>
    </g>
  `)
);

/* 4. Closing line — lower-center of picture area */
await render(
  'overlay-quote.png',
  frame(`
    <line x1="916" y1="776" x2="1004" y2="776" stroke="${GOLD}" stroke-width="2" opacity="0.9"/>
    <g filter="url(#sh)">
      <text x="961" y="862" text-anchor="middle" font-family="Georgia" font-size="52" font-style="italic" fill="${CREAM}">Every ending is another first light.</text>
    </g>
    <g filter="url(#shS)">
      <text x="963" y="908" text-anchor="middle" font-family="Segoe UI" font-size="16" font-weight="600" letter-spacing="7" fill="#F3E7D0" opacity="0.9">SOLSTICE &#183; A SHORT FILM</text>
    </g>
  `)
);

/* 5. Small badge — top-right of picture area */
await render(
  'overlay-badge.png',
  frame(`
    <g filter="url(#shS)">
      <rect x="1552" y="176" width="276" height="46" rx="23" fill="#0B0E16" fill-opacity="0.62" stroke="${GOLD}" stroke-opacity="0.85" stroke-width="1.5"/>
      <circle cx="1580" cy="199" r="5" fill="${GOLD}"/>
      <text x="1600" y="205" font-family="Segoe UI" font-size="15" font-weight="700" letter-spacing="4.6" fill="${CREAM}">A SHORT FILM &#183; 2026</text>
    </g>
  `)
);
