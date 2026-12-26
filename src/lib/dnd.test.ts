import { afterEach, describe, expect, it } from 'vitest';
import { endDrag, hasDragPayload, peekDragPayload, readDragPayload, startDrag, VC_DRAG_MIME } from './dnd';

function fakeDataTransfer(types: string[], data: Record<string, string> = {}): DataTransfer {
  return {
    types,
    effectAllowed: 'none',
    getData: (type: string) => data[type] ?? '',
    setData: (type: string, value: string) => {
      data[type] = value;
    },
  } as unknown as DataTransfer;
}

afterEach(() => {
  endDrag();
});

describe('drag payload', () => {
  it('serializes a media payload and reads it back from the custom MIME type', () => {
    const dt = fakeDataTransfer([], {});
    startDrag({ dataTransfer: dt }, { kind: 'media', mediaId: 'm1' });
    expect(dt.getData(VC_DRAG_MIME)).toBe(JSON.stringify({ kind: 'media', mediaId: 'm1' }));
    expect(dt.getData('text/plain')).toBe('m1');
    expect(peekDragPayload()).toEqual({ kind: 'media', mediaId: 'm1' });
    expect(readDragPayload(fakeDataTransfer([VC_DRAG_MIME], { [VC_DRAG_MIME]: dt.getData(VC_DRAG_MIME) }))).toEqual({
      kind: 'media',
      mediaId: 'm1',
    });
  });

  it('falls back to the in-memory payload when dragover hides transfer data', () => {
    startDrag({ dataTransfer: fakeDataTransfer([], {}) }, { kind: 'effect', effect: 'blur' });
    const empty = fakeDataTransfer([VC_DRAG_MIME, 'text/plain']);
    expect(hasDragPayload(empty)).toBe(true);
    expect(readDragPayload(empty)).toEqual({ kind: 'effect', effect: 'blur' });
    expect(readDragPayload(null)).toEqual({ kind: 'effect', effect: 'blur' });
  });

  it('ignores external file drags even while a stale fallback exists', () => {
    startDrag({ dataTransfer: fakeDataTransfer([], {}) }, { kind: 'transition', transition: 'crossDissolve' });
    const files = fakeDataTransfer(['Files']);
    expect(hasDragPayload(files)).toBe(false);
    expect(readDragPayload(files)).toBeNull();
    expect(peekDragPayload()).not.toBeNull();
  });

  it('parses the legacy media MIME type and clears state on endDrag', () => {
    const legacyJson = fakeDataTransfer(['application/x-vc-media'], { 'application/x-vc-media': '{"mediaId":"m2"}' });
    expect(hasDragPayload(legacyJson)).toBe(true);
    expect(readDragPayload(legacyJson)).toEqual({ kind: 'media', mediaId: 'm2' });
    const legacyString = fakeDataTransfer(['application/x-vc-media'], { 'application/x-vc-media': '"m3"' });
    expect(readDragPayload(legacyString)).toEqual({ kind: 'media', mediaId: 'm3' });
    const bad = fakeDataTransfer(['application/x-vc-media'], { 'application/x-vc-media': 'not-json' });
    expect(readDragPayload(bad)).toBeNull();

    endDrag();
    expect(peekDragPayload()).toBeNull();
    expect(hasDragPayload(fakeDataTransfer(['text/plain']))).toBe(false);
  });
});
