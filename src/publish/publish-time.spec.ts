import { publishTime } from './publish-time.js';

// America/Sao_Paulo is UTC-3 all year, so 09:05 local is 12:05 UTC.
const at = (iso: string) => publishTime(new Date(iso)).toISOString();

describe('publishTime', () => {
  it('waits for 09:05 when the episode is ready during the night', () => {
    expect(at('2026-11-23T05:30:00Z')).toBe('2026-11-23T12:05:00.000Z'); // 02:30 local
  });

  it('waits for 09:05 right before the release minute', () => {
    expect(at('2026-11-23T12:04:00Z')).toBe('2026-11-23T12:05:00.000Z'); // 09:04 local
  });

  it('releases at once during the day', () => {
    expect(at('2026-11-23T12:05:00Z')).toBe('2026-11-23T12:05:00.000Z'); // 09:05 local
    expect(at('2026-11-23T16:00:00Z')).toBe('2026-11-23T16:00:00.000Z'); // 13:00 local
    expect(at('2026-11-24T00:59:00Z')).toBe('2026-11-24T00:59:00.000Z'); // 21:59 local
  });

  it('holds an episode that becomes ready after 22:00 until the next morning', () => {
    expect(at('2026-11-24T01:00:00Z')).toBe('2026-11-24T12:05:00.000Z'); // 22:00 local on the 23rd
  });

  it('rolls over the end of a month', () => {
    expect(at('2026-12-01T02:30:00Z')).toBe('2026-12-01T12:05:00.000Z'); // 23:30 local on 30 Nov
  });

  it('uses the local day, not the UTC day', () => {
    expect(at('2026-11-23T02:00:00Z')).toBe('2026-11-23T12:05:00.000Z'); // 23:00 local on the 22nd
  });

  it('honours another time zone', () => {
    const utc = publishTime(new Date('2026-11-23T03:00:00Z'), 'UTC');
    expect(utc.toISOString()).toBe('2026-11-23T09:05:00.000Z');
  });
});
