import { describe, expect, it } from 'vitest';
import { getLeadAlertOffsets, getPrimaryLeadAlertOffset } from './leadAlerts';

describe('lead alert offsets', () => {
  it('sorts and deduplicates selected alert times from earliest to latest', () => {
    const reminder = {
      leadAlertMinutes: 60,
      leadAlertOffsets: [15, 60, 15, 0],
    };

    expect(getLeadAlertOffsets(reminder)).toEqual([60, 15, 0]);
    expect(getPrimaryLeadAlertOffset(reminder)).toBe(60);
  });

  it('keeps reminders with the legacy single offset working', () => {
    expect(getLeadAlertOffsets({ leadAlertMinutes: 1440 })).toEqual([1440]);
    expect(getLeadAlertOffsets({})).toEqual([0]);
  });
});
