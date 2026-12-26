import type { EffectType, ShapeData, TransitionType } from '../types';

export const VC_DRAG_MIME = 'application/x-vc-drag';

export type DragPayload =
  | { kind: 'media'; mediaId: string }
  | { kind: 'textPreset'; presetId: string }
  | { kind: 'sticker'; data: ShapeData; name: string }
  | { kind: 'shape'; data: ShapeData; name: string }
  | { kind: 'transition'; transition: TransitionType; duration?: number }
  | { kind: 'effect'; effect: EffectType };

let fallback: DragPayload | null = null;

export function startDrag(e: { dataTransfer: DataTransfer | null }, payload: DragPayload): void {
  fallback = payload;
  const dt = e.dataTransfer;
  if (!dt) return;
  try {
    dt.setData(VC_DRAG_MIME, JSON.stringify(payload));
    dt.setData('text/plain', payload.kind === 'media' ? payload.mediaId : payload.kind);
    dt.effectAllowed = 'copy';
  } catch {
    /* ignore */
  }
}

export function endDrag(): void {
  fallback = null;
}

export function peekDragPayload(): DragPayload | null {
  return fallback;
}

const isInternalType = (types: string[]) =>
  types.includes(VC_DRAG_MIME) || types.includes('application/x-vc-media');

export function hasDragPayload(dt: DataTransfer | null): boolean {
  const types = Array.from(dt?.types ?? []);
  if (dt && types.includes('Files') && !isInternalType(types)) return false;
  return !!fallback || isInternalType(types);
}

export function readDragPayload(dt: DataTransfer | null): DragPayload | null {
  if (dt) {
    const types = Array.from(dt.types ?? []);
    if (types.includes('Files') && !isInternalType(types)) return null;
    try {
      const raw = dt.getData(VC_DRAG_MIME);
      if (raw) {
        const parsed = JSON.parse(raw) as DragPayload;
        if (parsed && typeof parsed === 'object' && 'kind' in parsed) return parsed;
      }
    } catch {
      /* fall through */
    }
    try {
      const legacy = dt.getData('application/x-vc-media');
      if (legacy) {
        const parsed = JSON.parse(legacy) as { mediaId?: string } | string;
        const id = typeof parsed === 'string' ? parsed : parsed?.mediaId;
        if (id) return { kind: 'media', mediaId: id };
      }
    } catch {
      /* ignore */
    }
  }
  return fallback;
}
