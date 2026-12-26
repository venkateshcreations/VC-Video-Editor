import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClipDefaults, createEmptyProject } from '../constants';
import type { Clip, Project } from '../types';
import { normalizeClip } from './normalize';
import { useEditor } from './useEditor';

function videoClip(id: string, start: number, duration = 4, trackId = 'track-video'): Clip {
  return normalizeClip(
    {
      ...createClipDefaults('video'),
      id,
      trackId,
      name: id,
      start,
      duration,
    },
    trackId
  );
}

function setup(clips: Clip[], tweak?: (project: Project) => void): void {
  const project = createEmptyProject('Cuts', 1280, 720, 30);
  project.clips = clips;
  tweak?.(project);
  useEditor.setState({
    screen: 'home',
    project,
    exporting: false,
    dirty: false,
    selection: [],
    selectedTrackId: null,
    past: [],
    future: [],
    toasts: [],
  });
}

function clip(id: string): Clip {
  const found = useEditor.getState().project?.clips.find((c) => c.id === id);
  if (!found) throw new Error(`missing clip ${id}`);
  return found;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  useEditor.setState({ project: null, toasts: [] });
  vi.useRealTimers();
});

describe('cut transitions', () => {
  it('overlaps the incoming clip and ripples later clips, then restores on remove', () => {
    setup([videoClip('a', 0), videoClip('b', 4), videoClip('c', 8)]);

    expect(useEditor.getState().applyTransitionAtCut('a', 'b', 'crossDissolve', 1)).toBe(true);
    expect(clip('a').transitionOut).toBeNull();
    expect(clip('b').start).toBe(3);
    expect(clip('b').transitionIn).toEqual({ type: 'crossDissolve', duration: 1 });
    expect(clip('c').start).toBe(7);

    expect(useEditor.getState().applyTransitionAtCut('a', 'b', 'wipeLeft', 0.5)).toBe(true);
    expect(clip('b').start).toBe(3.5);
    expect(clip('b').transitionIn).toEqual({ type: 'wipeLeft', duration: 0.5 });
    expect(clip('c').start).toBe(7.5);

    expect(useEditor.getState().applyTransitionAtCut('a', 'b', null)).toBe(true);
    expect(clip('b').start).toBe(4);
    expect(clip('b').transitionIn).toBeNull();
    expect(clip('c').start).toBe(8);
  });

  it('refuses a gap or a locked track', () => {
    setup([videoClip('a', 0), videoClip('b', 4.5)]);
    expect(useEditor.getState().applyTransitionAtCut('a', 'b', 'fade', 0.5)).toBe(false);
    expect(clip('b').start).toBe(4.5);
    expect(clip('b').transitionIn).toBeNull();
    expect(useEditor.getState().toasts.some((t) => t.title === 'Close the gap first')).toBe(true);

    setup([videoClip('a', 0), videoClip('b', 4)], (project) => {
      const track = project.tracks.find((t) => t.id === 'track-video');
      if (track) track.locked = true;
    });
    expect(useEditor.getState().applyTransitionAtCut('a', 'b', 'fade', 0.5)).toBe(false);
    expect(clip('b').start).toBe(4);
    expect(clip('b').transitionIn).toBeNull();
    expect(useEditor.getState().toasts.some((t) => t.title === 'Track is locked')).toBe(true);
  });

  it('applies a transition to every touching cut and repairs overlap when cleared', () => {
    setup([videoClip('a', 0), videoClip('b', 4), videoClip('c', 8)]);

    expect(useEditor.getState().applyTransitionToAllCuts('wipeLeft', 0.5)).toBe(2);
    expect(clip('b').start).toBe(3.5);
    expect(clip('c').start).toBe(7);
    expect(clip('b').transitionIn).toEqual({ type: 'wipeLeft', duration: 0.5 });
    expect(clip('c').transitionIn).toEqual({ type: 'wipeLeft', duration: 0.5 });

    useEditor.getState().updateClip('b', { transitionIn: null });
    expect(clip('b').start).toBe(4);
    expect(clip('b').transitionIn).toBeNull();
    expect(clip('c').start).toBe(7.5);
    expect(clip('c').transitionIn).toEqual({ type: 'wipeLeft', duration: 0.5 });
  });
});

describe('dropped effects', () => {
  it('adds an effect once, selects the clip, and ignores duplicates', () => {
    setup([videoClip('a', 0)]);
    expect(useEditor.getState().applyEffectToClip('a', 'blur')).toBe(true);
    expect(clip('a').effects.map((e) => e.type)).toEqual(['blur']);
    expect(useEditor.getState().selection).toEqual(['a']);

    expect(useEditor.getState().applyEffectToClip('a', 'blur')).toBe(false);
    expect(clip('a').effects).toHaveLength(1);
    expect(useEditor.getState().toasts.some((t) => t.title === 'Effect already applied')).toBe(true);
  });
});
