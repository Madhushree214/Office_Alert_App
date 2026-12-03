import { describe, expect, it } from 'vitest';
import {
  calculateAttendanceSummary,
  isAttendanceDateSelectable,
} from './attendance';

describe('isAttendanceDateSelectable', () => {
  const today = new Date(2026, 11, 1);
  const visibleMonth = new Date(2026, 11, 1);

  it('enables only today in the visible month', () => {
    expect(isAttendanceDateSelectable(today, visibleMonth, today)).toBe(true);
    expect(isAttendanceDateSelectable(new Date(2026, 10, 30), visibleMonth, today)).toBe(false);
    expect(isAttendanceDateSelectable(new Date(2026, 11, 2), visibleMonth, today)).toBe(false);
  });

  it('keeps today disabled while viewing another month', () => {
    expect(
      isAttendanceDateSelectable(today, new Date(2027, 0, 1), today)
    ).toBe(false);
  });
});

describe('calculateAttendanceSummary', () => {
  it('counts half days and approved leave separately from absence', () => {
    const summary = calculateAttendanceSummary(
      [
        { date: '2026-12-01', status: 'present', portion: 0.5 },
        { date: '2026-12-02', status: 'absent', portion: 0.5 },
        { date: '2026-12-03', status: 'absent', portion: 1 },
      ],
      [
        {
          leaveType: 'sick',
          startDate: '2026-12-03',
          endDate: '2026-12-03',
          halfDay: true,
          status: 'Leave Approved',
        },
        {
          leaveType: 'casual',
          startDate: '2026-12-07',
          endDate: '2026-12-08',
          halfDay: false,
          status: 'Leave Approved',
        },
        {
          leaveType: 'sick',
          startDate: '2026-12-09',
          endDate: '2026-12-09',
          halfDay: false,
          status: 'pending',
        },
      ],
      new Date(2026, 11, 1)
    );

    expect(summary).toEqual({
      workdays: 22,
      presentDays: 0.5,
      absentDays: 1,
      sickLeaveDays: 0.5,
      casualLeaveDays: 2,
    });
  });

  it('counts attendance on the remaining half of a half-day leave and ignores non-workdays', () => {
    const summary = calculateAttendanceSummary(
      [
        { date: '2026-12-03', status: 'present', portion: 1 },
        { date: '2026-12-05', status: 'present', portion: 1 },
        { date: '2026-12-25', status: 'present', portion: 1 },
      ],
      [
        {
          leaveType: 'sick',
          startDate: '2026-12-03',
          endDate: '2026-12-03',
          halfDay: true,
          status: 'Leave Approved',
        },
      ],
      new Date(2026, 11, 1)
    );

    expect(summary.presentDays).toBe(0.5);
    expect(summary.sickLeaveDays).toBe(0.5);
  });
});
