import { describe, expect, it } from 'vitest';
import {
  calcExportDimensions,
  calcExportFps,
  clamp,
  comboFromEvent,
  formatBytes,
  formatClock,
  formatCombo,
  normalizeCombo,
  projectDuration,
  sanitizeFileName,
  snapTime,
} from './utils';
import { createEmptyProject } from '../constants';

describe('utils', () => {
  it('clamps values within range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(42, 0, 10)).toBe(10);
  });

  it('formats clocks and bytes', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(65.4)).toBe('1:05');
    expect(formatClock(3661)).toBe('1:01:01');
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
  });

  it('sanitizes file names', () => {
    expect(sanitizeFileName('My:Video*File?')).toBe('MyVideoFile');
    expect(sanitizeFileName('   ')).toBe('Untitled');
  });

  it('normalizes and formats key combos', () => {
    expect(normalizeCombo('ctrl+shift+s')).toBe('Ctrl+Shift+S');
    expect(normalizeCombo('Space')).toBe('Space');
    expect(formatCombo('Ctrl+Space')).toContain('Ctrl');
    const ev = {
      key: 's',
      ctrlKey: true,
      metaKey: false,
      shiftKey: true,
      altKey: false,
    } as KeyboardEvent;
    expect(comboFromEvent(ev)).toBe('Ctrl+Shift+S');
  });

  it('snaps time to nearby targets when enabled', () => {
    const res = snapTime(4.98, [0, 5, 10], 100, true, 8);
    expect(res.snapped).toBe(true);
    expect(res.time).toBe(5);

    const off = snapTime(4.98, [0, 5, 10], 100, false, 8);
    expect(off.snapped).toBe(false);
    expect(off.time).toBe(4.98);
  });

  it('computes project duration and export dimensions', () => {
    const project = createEmptyProject('Test', 1920, 1080, 30);
    expect(projectDuration(project)).toBe(0);
    expect(calcExportDimensions(project, 'source')).toEqual({ width: 1920, height: 1080 });
    expect(calcExportDimensions(project, '720p')).toEqual({ width: 1280, height: 720 });
    expect(calcExportFps(project, 'source')).toBe(30);
    expect(calcExportFps(project, '60')).toBe(60);
  });
});
