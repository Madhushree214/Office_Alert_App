import { describe, expect, it, vi } from 'vitest';

vi.mock('./firebase', () => ({ db: {} }));

import { countRecentlyActiveDevices } from './devicePresence';

describe('countRecentlyActiveDevices', () => {
  const now = Date.parse('2026-11-23T10:00:00.000Z');

  it('counts unique devices with recent heartbeats', () => {
    expect(
      countRecentlyActiveDevices(
        [
          { deviceId: 'laptop', lastActiveAt: '2026-11-23T09:59:30.000Z' },
          { deviceId: 'laptop', lastActiveAt: '2026-11-23T09:59:45.000Z' },
          { deviceId: 'phone', lastActiveAt: '2026-11-23T09:59:50.000Z' },
        ],
        now
      )
    ).toBe(2);
  });

  it('ignores stale, future, or invalid presence records', () => {
    expect(
      countRecentlyActiveDevices(
        [
          { deviceId: 'old-device', lastActiveAt: '2026-11-23T09:57:00.000Z' },
          { deviceId: 'future-device', lastActiveAt: '2026-11-23T10:00:01.000Z' },
          { deviceId: 'invalid-device', lastActiveAt: 'not-a-date' },
          { lastActiveAt: '2026-11-23T09:59:50.000Z' },
        ],
        now
      )
    ).toBe(0);
  });
});
