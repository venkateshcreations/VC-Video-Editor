import { describe, expect, it } from 'vitest';
import { sampleKeyframes } from './previewMath';

describe('previewMath keyframes', () => {
  it('returns fallback when no keyframes exist', () => {
    expect(sampleKeyframes(undefined, 1.5, 0.8)).toBe(0.8);
    expect(sampleKeyframes([], 1.5, 0.8)).toBe(0.8);
  });

  it('clamps before first and after last keyframe', () => {
    const kfs = [
      { id: '1', time: 1, value: 0.2, easing: 'linear' as const },
      { id: '2', time: 3, value: 1.0, easing: 'linear' as const },
    ];
    expect(sampleKeyframes(kfs, 0, 0.5)).toBe(0.2);
    expect(sampleKeyframes(kfs, 5, 0.5)).toBe(1.0);
  });

  it('interpolates linearly and with easeInOut', () => {
    const linear = [
      { id: '1', time: 0, value: 0, easing: 'linear' as const },
      { id: '2', time: 2, value: 100, easing: 'linear' as const },
    ];
    expect(sampleKeyframes(linear, 0.5, 0)).toBe(25);
    expect(sampleKeyframes(linear, 1.0, 0)).toBe(50);

    const eased = [
      { id: '1', time: 0, value: 0, easing: 'easeInOut' as const },
      { id: '2', time: 2, value: 100, easing: 'easeInOut' as const },
    ];
    expect(sampleKeyframes(eased, 1.0, 0)).toBe(50);
    expect(sampleKeyframes(eased, 0.5, 0)).toBeLessThan(25);
  });
});
