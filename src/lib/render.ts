import type { Clip, ShapeData, TextStyleData } from '../types';
import { clamp, hexToRgba } from './utils';

/* ------------------------------------------------------------------ */
/*  Low-level canvas helpers                                          */
/* ------------------------------------------------------------------ */

function makeCanvas(W: number, H: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(W));
  canvas.height = Math.max(2, Math.round(H));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available.');
  return { canvas, ctx };
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function withShadow(ctx: CanvasRenderingContext2D, enabled: boolean, blur: number, ox: number, oy: number, color = 'rgba(0,0,0,0.5)') {
  if (enabled) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = ox;
    ctx.shadowOffsetY = oy;
  } else {
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }
}

function setLetterSpacing(ctx: CanvasRenderingContext2D, px: number) {
  try {
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
  } catch {
    /* older engines */
  }
}

/* ------------------------------------------------------------------ */
/*  Text overlay                                                      */
/* ------------------------------------------------------------------ */

function wrapParagraph(ctx: CanvasRenderingContext2D, paragraph: string, maxWidth: number): string[] {
  if (paragraph.length === 0) return [''];
  const words = paragraph.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  const push = () => {
    if (current) lines.push(current);
    current = '';
  };
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      if (ctx.measureText(candidate).width > maxWidth && !current) {
        // Break an overlong single word into characters
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = candidate;
      }
    } else {
      push();
      current = word;
    }
  }
  push();
  return lines.length ? lines : [''];
}

export function renderTextOverlayDataUrl(style: TextStyleData, W: number, H: number): string {
  const { canvas, ctx } = makeCanvas(W, H);
  const scale = H / 1080;

  const rawText = style.uppercase ? style.text.toUpperCase() : style.text;
  const paragraphs = (rawText || '').replace(/\r/g, '').split('\n');

  const family = `"${(style.fontFamily || 'Segoe UI').replace(/"/g, '')}", "Segoe UI", sans-serif`;
  const fontPx = Math.max(8, style.fontSize * scale);
  const weight = clamp(Math.round(style.fontWeight || 600), 100, 900);
  ctx.font = `${style.italic ? 'italic ' : ''}${weight} ${fontPx}px ${family}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const spacing = style.letterSpacing * scale;
  setLetterSpacing(ctx, spacing);

  const bg = style.background;
  const padX = bg.enabled ? bg.paddingX * scale : 0;
  const padY = bg.enabled ? bg.paddingY * scale : 0;
  const accentOn = style.accent.enabled;
  const accentW = accentOn ? Math.max(2, style.accent.width * scale) : 0;
  const accentGap = accentOn ? 20 * scale : 0;
  const accentTotal = accentOn ? accentW + accentGap : 0;

  const maxTextW = Math.max(40, W * 0.92 - padX * 2 - accentTotal);
  const lines: string[] = [];
  for (const p of paragraphs) {
    const wrapped = wrapParagraph(ctx, p, maxTextW);
    for (const l of wrapped) lines.push(l);
  }

  const lineH = fontPx * clamp(style.lineHeight || 1.2, 0.8, 3);
  let boxW = 0;
  const widths: number[] = [];
  for (const l of lines) {
    const w = ctx.measureText(l).width;
    widths.push(w);
    if (w > boxW) boxW = w;
  }
  const totalH = lines.length * lineH;

  const labelW = boxW + padX * 2 + accentTotal;
  const labelH = totalH + padY * 2;
  const labelLeft = (W - labelW) / 2;
  const labelTop = (H - labelH) / 2;

  const shadowBlur = style.shadow.enabled ? style.shadow.blur * scale : 0;
  const shadowOX = style.shadow.enabled ? style.shadow.offsetX * scale : 0;
  const shadowOY = style.shadow.enabled ? style.shadow.offsetY * scale : 0;
  const shadowColor = style.shadow.enabled ? hexToRgba(style.shadow.color || '#000000', 0.75) : 'transparent';

  // Background plate
  if (bg.enabled && rawText.length > 0) {
    withShadow(ctx, style.shadow.enabled, shadowBlur, shadowOX, shadowOY, shadowColor);
    ctx.fillStyle = hexToRgba(bg.color || '#000000', clamp(bg.opacity, 0, 1));
    rr(ctx, labelLeft, labelTop, labelW, labelH, bg.radius * scale);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }

  // Accent bar
  if (accentOn && rawText.length > 0) {
    const ax = labelLeft + padX;
    const ay = labelTop + padY;
    const ah = Math.max(4, totalH);
    const rad = Math.min(accentW / 2, ah / 2);
    withShadow(ctx, false, 0, 0, 0);
    ctx.fillStyle = style.accent.color || '#7C6CFF';
    rr(ctx, ax, ay, accentW, ah, rad);
    ctx.fill();
  }

  const textLeft = labelLeft + padX + accentTotal;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const rawW = widths[i];
    const visW = Math.max(0, rawW - spacing);
    let x = textLeft;
    if (style.align === 'center') x = textLeft + (boxW - visW) / 2;
    else if (style.align === 'right') x = textLeft + (boxW - visW);
    const y = labelTop + padY + i * lineH + lineH / 2;

    withShadow(ctx, style.shadow.enabled, shadowBlur, shadowOX, shadowOY, shadowColor);
    if (style.outline.enabled && style.outline.width > 0) {
      ctx.strokeStyle = style.outline.color || '#000000';
      ctx.lineWidth = style.outline.width * scale * 2;
      ctx.strokeText(line, x, y);
    }
    ctx.fillStyle = style.color || '#FFFFFF';
    ctx.fillText(line, x, y);
  }
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  setLetterSpacing(ctx, 0);

  return canvas.toDataURL('image/png');
}

/* ------------------------------------------------------------------ */
/*  Shapes & stickers                                                 */
/* ------------------------------------------------------------------ */

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, r: number, points = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = rot + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function renderShapeDataUrl(d: ShapeData, W: number, H: number): string {
  const { canvas, ctx } = makeCanvas(W, H);
  const scale = H / 1080;
  const cx = W / 2;
  const cy = H / 2;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  /* ---------- Emoji sticker ---------- */
  if (d.shape === 'emoji') {
    const sizePx = Math.max(16, H * (d.widthFrac || 0.26));
    const emoji = d.emoji || '⭐';
    ctx.font = `${sizePx}px "Segoe UI Emoji", "Segoe UI Symbol", "Apple Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (d.shadow) withShadow(ctx, true, 22 * scale, 0, 8 * scale, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(emoji, cx, cy + sizePx * 0.03);
    return canvas.toDataURL('image/png');
  }

  const w = Math.max(8, H * (d.widthFrac || 0.3));
  const h = Math.max(8, w / Math.max(0.1, d.aspect || 1));
  const l = cx - w / 2;
  const t = cy - h / 2;
  const r = cx + w / 2;
  const b = cy + h / 2;

  const paintFill = hexToRgba(d.fill || '#7C6CFF', clamp(d.fillOpacity ?? 1, 0, 1));
  const hasStroke = (d.strokeWidth || 0) > 0;
  const strokeW = (d.strokeWidth || 0) * scale;
  const shadowOn = !!d.shadow;
  const shadowBlur = 24 * scale;
  const shadowOY = 8 * scale;

  const fillAndStroke = (fill = true, stroke = hasStroke) => {
    if (fill) {
      withShadow(ctx, shadowOn, shadowBlur, 0, shadowOY, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = paintFill;
      ctx.fill();
    }
    if (stroke) {
      if (fill) withShadow(ctx, false, 0, 0, 0);
      else withShadow(ctx, shadowOn, shadowBlur, 0, shadowOY, 'rgba(0,0,0,0.45)');
      ctx.strokeStyle = d.stroke || '#FFFFFF';
      ctx.lineWidth = strokeW;
      ctx.stroke();
    }
    withShadow(ctx, false, 0, 0, 0);
  };

  switch (d.shape) {
    case 'rectangle': {
      rr(ctx, l, t, w, h, 0);
      fillAndStroke();
      break;
    }
    case 'roundedRect': {
      rr(ctx, l, t, w, h, (d.cornerRadius || 0) * scale);
      fillAndStroke();
      break;
    }
    case 'circle': {
      ctx.beginPath();
      ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
      fillAndStroke();
      break;
    }
    case 'triangle': {
      ctx.beginPath();
      ctx.moveTo(cx, t);
      ctx.lineTo(r, b);
      ctx.lineTo(l, b);
      ctx.closePath();
      fillAndStroke();
      break;
    }
    case 'star': {
      starPath(ctx, cx, cy, Math.min(w, h) / 2, Math.min(w, h) * 0.21, 5);
      fillAndStroke();
      break;
    }
    case 'heart': {
      const topY = t + h * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx, b);
      ctx.bezierCurveTo(l - w * 0.02, t + h * 0.58, l - w * 0.01, t - h * 0.02, cx, topY);
      ctx.bezierCurveTo(r + w * 0.01, t - h * 0.02, r + w * 0.02, t + h * 0.58, cx, b);
      ctx.closePath();
      fillAndStroke();
      break;
    }
    case 'diamond': {
      ctx.beginPath();
      ctx.moveTo(cx, t);
      ctx.lineTo(r, cy);
      ctx.lineTo(cx, b);
      ctx.lineTo(l, cy);
      ctx.closePath();
      fillAndStroke();
      break;
    }
    case 'arrowRight':
    case 'arrowLeft': {
      const mirror = d.shape === 'arrowLeft';
      const pts: [number, number][] = [
        [l, cy - h * 0.17],
        [l + w * 0.6, cy - h * 0.17],
        [l + w * 0.6, t],
        [r, cy],
        [l + w * 0.6, b],
        [l + w * 0.6, cy + h * 0.17],
        [l, cy + h * 0.17],
      ];
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        const x = mirror ? l + r - px : px;
        if (i === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      });
      ctx.closePath();
      fillAndStroke();
      break;
    }
    case 'speechBubble': {
      const bh = h * 0.82;
      rr(ctx, l, t, w, bh, Math.min(w, bh) * 0.22);
      fillAndStroke();
      ctx.beginPath();
      ctx.moveTo(l + w * 0.26, t + bh - 2);
      ctx.lineTo(l + w * 0.14, b);
      ctx.lineTo(l + w * 0.46, t + bh - 2);
      ctx.closePath();
      fillAndStroke(true, hasStroke);
      // Hide the seam between bubble and tail
      ctx.beginPath();
      ctx.rect(l + w * 0.27, t + bh - 2 - strokeW - 2, w * 0.18, Math.max(2, strokeW + 2));
      withShadow(ctx, false, 0, 0, 0);
      ctx.fillStyle = paintFill;
      ctx.fill();
      break;
    }
    case 'pill': {
      rr(ctx, l, t, w, h, h / 2);
      fillAndStroke();
      break;
    }
    case 'ring': {
      const lw = Math.max(3, Math.min(w, h) * 0.14);
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(1, w / 2 - lw / 2), Math.max(1, h / 2 - lw / 2), 0, 0, Math.PI * 2);
      ctx.strokeStyle = paintFill;
      ctx.lineWidth = lw;
      withShadow(ctx, shadowOn, shadowBlur, 0, shadowOY, 'rgba(0,0,0,0.45)');
      ctx.stroke();
      withShadow(ctx, false, 0, 0, 0);
      break;
    }
    case 'line': {
      rr(ctx, l, cy - Math.max(2, h / 2), w, Math.max(4, h), Math.max(2, h / 2));
      withShadow(ctx, shadowOn, shadowBlur, 0, shadowOY, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = paintFill;
      ctx.fill();
      withShadow(ctx, false, 0, 0, 0);
      break;
    }
    case 'check': {
      const lw = Math.max(4, Math.min(w, h) * 0.16);
      ctx.beginPath();
      ctx.moveTo(l + w * 0.06, cy + h * 0.02);
      ctx.lineTo(l + w * 0.38, t + h * 0.78);
      ctx.lineTo(r - w * 0.04, t + h * 0.14);
      ctx.strokeStyle = paintFill;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      withShadow(ctx, shadowOn, shadowBlur, 0, shadowOY, 'rgba(0,0,0,0.45)');
      ctx.stroke();
      withShadow(ctx, false, 0, 0, 0);
      break;
    }
    case 'play': {
      const R = Math.min(w, h) / 2;
      withShadow(ctx, shadowOn, shadowBlur, 0, shadowOY, 'rgba(0,0,0,0.45)');
      ctx.beginPath();
      ctx.ellipse(cx, cy, R, R, 0, 0, Math.PI * 2);
      ctx.fillStyle = paintFill;
      ctx.fill();
      withShadow(ctx, false, 0, 0, 0);
      if (hasStroke) {
        ctx.strokeStyle = d.stroke || '#FFFFFF';
        ctx.lineWidth = strokeW;
        ctx.stroke();
      }
      // Transparent play triangle cut-out
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.28, cy - R * 0.42);
      ctx.lineTo(cx + R * 0.46, cy);
      ctx.lineTo(cx - R * 0.28, cy + R * 0.42);
      ctx.closePath();
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'cross': {
      const arm = Math.min(w, h) * 0.2;
      ctx.save();
      ctx.translate(cx, cy);
      withShadow(ctx, shadowOn, shadowBlur, 0, shadowOY, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = paintFill;
      ctx.rotate(Math.PI / 4);
      rr(ctx, -Math.min(w, h) * 0.5, -arm / 2, Math.min(w, h), arm, arm / 2);
      ctx.fill();
      ctx.rotate(-Math.PI / 2);
      rr(ctx, -Math.min(w, h) * 0.5, -arm / 2, Math.min(w, h), arm, arm / 2);
      ctx.fill();
      ctx.restore();
      withShadow(ctx, false, 0, 0, 0);
      break;
    }
    case 'badge': {
      rr(ctx, l, t, w, h, clamp((d.cornerRadius || 60) * scale, 2, h / 2));
      fillAndStroke();
      const label = (d.label || 'NEW').toString();
      const fs = h * 0.5;
      ctx.font = `800 ${fs}px "Segoe UI", "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      setLetterSpacing(ctx, fs * 0.06);
      ctx.fillStyle = d.fg || '#FFFFFF';
      ctx.fillText(label, cx + fs * 0.03, cy + fs * 0.04);
      setLetterSpacing(ctx, 0);
      break;
    }
    default: {
      rr(ctx, l, t, w, h, 0);
      fillAndStroke();
    }
  }

  return canvas.toDataURL('image/png');
}

/** Renders whatever overlay representation this clip carries into a full-frame RGBA PNG data URL. */
export function renderClipOverlayDataUrl(clip: Clip, W: number, H: number): string | null {
  if (clip.overlayKind === 'text' && clip.textData) return renderTextOverlayDataUrl(clip.textData, W, H);
  if ((clip.overlayKind === 'shape' || clip.overlayKind === 'sticker') && clip.shapeData) {
    return renderShapeDataUrl(clip.shapeData, W, H);
  }
  if (clip.textData) return renderTextOverlayDataUrl(clip.textData, W, H);
  if (clip.shapeData) return renderShapeDataUrl(clip.shapeData, W, H);
  return null;
}
