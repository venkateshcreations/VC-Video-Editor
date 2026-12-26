import { describe, expect, it } from 'vitest';
import { createEmptyProject, DEFAULT_APP_SETTINGS } from '../constants';
import { normalizeProject, normalizeSettings } from './normalize';

describe('normalize', () => {
  it('normalizes project structure and preserves valid fields', () => {
    const base = createEmptyProject('Demo', 1280, 720, 24);
    const normalized = normalizeProject(base);
    expect(normalized.name).toBe('Demo');
    expect(normalized.settings.width).toBe(1280);
    expect(normalized.settings.height).toBe(720);
    expect(normalized.settings.fps).toBe(24);
    expect(normalized.tracks.length).toBeGreaterThan(0);
    expect(normalized.markers).toEqual([]);
  });

  it('normalizes project markers and track solo state', () => {
    const base = createEmptyProject('Markers', 1920, 1080, 30);
    base.tracks[0].solo = true;
    base.markers = [{ id: 'm1', time: 2.5, label: 'Intro', color: '#7C6CFF' }];
    const normalized = normalizeProject(base);
    expect(normalized.tracks[0].solo).toBe(true);
    expect(normalized.markers).toHaveLength(1);
    expect(normalized.markers?.[0].label).toBe('Intro');
  });

  it('fills missing settings with defaults', () => {
    const normalized = normalizeSettings({ theme: 'light', uiScale: 1.1 });
    expect(normalized.theme).toBe('light');
    expect(normalized.uiScale).toBe(1.1);
    expect(normalized.autosaveIntervalSec).toBe(DEFAULT_APP_SETTINGS.autosaveIntervalSec);
    expect(normalized.shortcuts.playPause).toBe(DEFAULT_APP_SETTINGS.shortcuts.playPause);
  });
});
