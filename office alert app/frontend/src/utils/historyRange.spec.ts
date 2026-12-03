import { describe, expect, it } from 'vitest';
import { isDateInHistoryRange } from './historyRange';

describe('isDateInHistoryRange', () => {
  const referenceDate = new Date(2025, 0, 30, 12);

  it('includes all completed records for the all-time range', () => {
    expect(isDateInHistoryRange('2020-01-01T10:00:00.000Z', 'all', referenceDate)).toBe(true);
  });

  it('limits the month range to the last 30 days', () => {
    expect(isDateInHistoryRange(new Date(2024, 11, 30, 12).toISOString(), 'month', referenceDate)).toBe(false);
    expect(isDateInHistoryRange(new Date(2025, 0, 1, 12).toISOString(), 'month', referenceDate)).toBe(true);
  });

  it('includes only records from the current local day in the today range', () => {
    expect(isDateInHistoryRange(new Date(2025, 0, 30, 8).toISOString(), 'today', referenceDate)).toBe(true);
    expect(isDateInHistoryRange(new Date(2025, 0, 29, 12).toISOString(), 'today', referenceDate)).toBe(false);
  });
});
