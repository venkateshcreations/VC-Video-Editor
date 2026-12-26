import { describe, expect, it } from 'vitest';
import { formatSrt, formatSrtTimestamp, parseSrt } from './srt';

describe('srt parser and formatter', () => {
  it('parses SRT and VTT blocks', () => {
    const sample = `1
00:00:01,500 --> 00:00:04,000
Hello world

2
00:00:05.250 --> 00:00:07.500
Second line
with wrap`;
    const cues = parseSrt(sample);
    expect(cues).toHaveLength(2);
    expect(cues[0]).toEqual({ index: 1, start: 1.5, end: 4, text: 'Hello world' });
    expect(cues[1].start).toBe(5.25);
    expect(cues[1].text).toBe('Second line\nwith wrap');
  });

  it('formats cues back into valid SRT', () => {
    expect(formatSrtTimestamp(65.25)).toBe('00:01:05,250');
    const out = formatSrt([
      { start: 2, end: 5, text: 'Second' },
      { start: 0.5, end: 1.5, text: 'First' },
    ]);
    expect(out).toContain('1\n00:00:00,500 --> 00:00:01,500\nFirst');
    expect(out).toContain('2\n00:00:02,000 --> 00:00:05,000\nSecond');
  });
});
