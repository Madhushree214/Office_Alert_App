/**
 * Automated Unit Test Suite for Recurrence & Auto-Rescheduling Engine
 * Framework: Vitest
 */

import { describe, it, expect } from 'vitest';
import {
  calculateNextDaily,
  calculateNextWeekly,
  calculateNextMonthly,
  adjustToLastWorkingDay,
  calculateNextTriggerAt,
  calculateScheduledAtFromTrigger,
  isOverdue,
} from './recurrenceEngine';
import { Reminder } from '../types/reminder';
import { parseISO } from 'date-fns';

describe('Recurrence Engine - Weekday Daily Scheduling (Server ON/OFF & Standup)', () => {
  it('advances Monday morning to Tuesday morning with skipWeekends=true', () => {
    // Monday Nov 9, 2026 at 08:30 UTC
    const monday = new Date('2026-11-09T08:30:00.000Z');
    const nextDay = calculateNextDaily(monday, 1, true, monday);

    expect(nextDay.getUTCDay()).toBe(2); // Tuesday
    expect(nextDay.getUTCDate()).toBe(10);
    expect(nextDay.getUTCHours()).toBe(8);
    expect(nextDay.getUTCMinutes()).toBe(30);
  });

  it('skips Saturday and Sunday: advances Friday evening Server OFF to Monday evening', () => {
    // Friday Nov 13, 2026 at 19:30 UTC
    const friday = new Date('2026-11-13T19:30:00.000Z');
    const nextRun = calculateNextDaily(friday, 1, true, friday);

    expect(nextRun.getUTCDay()).toBe(1); // Monday
    expect(nextRun.getUTCDate()).toBe(16); // 13 + 3 = 16
    expect(nextRun.getUTCHours()).toBe(19);
    expect(nextRun.getUTCMinutes()).toBe(30);
  });

  it('jumps directly to Monday if evaluated while currently on a Saturday or Sunday', () => {
    // Saturday Nov 14, 2026 at 12:00 UTC
    const saturday = new Date('2026-11-14T12:00:00.000Z');
    const baseDaily = new Date('2026-11-13T08:30:00.000Z'); // Previous Friday 8:30
    const nextRun = calculateNextDaily(baseDaily, 1, true, saturday);

    expect(nextRun.getUTCDay()).toBe(1); // Monday
    expect(nextRun.getUTCDate()).toBe(16);
    expect(nextRun.getUTCHours()).toBe(8);
    expect(nextRun.getUTCMinutes()).toBe(30);
  });
});

describe('Recurrence Engine - Weekly Status Report Rollover', () => {
  it('schedules for upcoming Friday 16:00 when evaluated on Wednesday', () => {
    // Wednesday Nov 11, 2026 at 14:00 UTC
    const wednesday = new Date('2026-11-11T14:00:00.000Z');
    const baseFriday = new Date('2026-11-06T16:00:00.000Z'); // Previous Friday 16:00

    const nextRun = calculateNextWeekly(baseFriday, 1, [5], wednesday);

    expect(nextRun.getUTCDay()).toBe(5); // Friday
    expect(nextRun.getUTCDate()).toBe(13);
    expect(nextRun.getUTCHours()).toBe(16);
    expect(nextRun.getUTCMinutes()).toBe(0);
  });

  it('rolls over to NEXT Friday when evaluated 1 minute after Friday deadline (16:01)', () => {
    // Friday Nov 13, 2026 at 16:01 UTC (just passed deadline)
    const justPastFriday = new Date('2026-11-13T16:01:00.000Z');
    const baseFriday = new Date('2026-11-13T16:00:00.000Z');

    const nextRun = calculateNextWeekly(baseFriday, 1, [5], justPastFriday);

    expect(nextRun.getUTCDay()).toBe(5); // Next Friday
    expect(nextRun.getUTCDate()).toBe(20); // Nov 13 + 7 = Nov 20
    expect(nextRun.getUTCHours()).toBe(16);
    expect(nextRun.getUTCMinutes()).toBe(0);
  });
});

describe('Recurrence Engine - Monthly Edge Cases (Feb 28/29, 31st, Payroll)', () => {
  it('clamps 31st to 30th on 30-day months (April, June, Sept, Nov)', () => {
    // March 31, 2026
    const march31 = new Date('2026-03-31T11:00:00.000Z');
    const aprilRun = calculateNextMonthly(march31, 1, 31, false, march31);

    expect(aprilRun.getUTCMonth()).toBe(3); // April (0-indexed: 3)
    expect(aprilRun.getUTCDate()).toBe(30); // Clamped to 30
  });

  it('clamps 31st to 28th in February on non-leap year (2027)', () => {
    // Jan 31, 2027
    const jan31 = new Date('2027-01-31T11:00:00.000Z');
    const febRun = calculateNextMonthly(jan31, 1, 31, false, jan31);

    expect(febRun.getUTCFullYear()).toBe(2027);
    expect(febRun.getUTCMonth()).toBe(1); // February
    expect(febRun.getUTCDate()).toBe(28); // Clamped to 28
  });

  it('clamps 31st to 29th in February on leap year (2028)', () => {
    // Jan 31, 2028 (2028 is a leap year)
    const jan31Leap = new Date('2028-01-31T11:00:00.000Z');
    const febRun = calculateNextMonthly(jan31Leap, 1, 31, false, jan31Leap);

    expect(febRun.getUTCFullYear()).toBe(2028);
    expect(febRun.getUTCMonth()).toBe(1); // February
    expect(febRun.getUTCDate()).toBe(29); // Clamped to 29 in leap year
  });

  it('adjusts payroll to preceding Friday when 28th falls on Sunday (Feb 28, 2027 -> Feb 26)', () => {
    const feb28Sunday = new Date('2027-02-28T10:00:00.000Z');
    expect(feb28Sunday.getUTCDay()).toBe(0); // Sunday

    const adjusted = adjustToLastWorkingDay(feb28Sunday);

    expect(adjusted.getUTCDay()).toBe(5); // Friday
    expect(adjusted.getUTCDate()).toBe(26);
  });

  it('adjusts payroll to preceding Friday when 28th falls on Saturday (Nov 28, 2026 -> Nov 27)', () => {
    const nov28Saturday = new Date('2026-11-28T10:00:00.000Z');
    expect(nov28Saturday.getUTCDay()).toBe(6); // Saturday

    const adjusted = adjustToLastWorkingDay(nov28Saturday);

    expect(adjusted.getUTCDay()).toBe(5); // Friday
    expect(adjusted.getUTCDate()).toBe(27);
  });

  it('preserves exact date when 28th falls on a weekday (Wednesday Oct 28, 2026)', () => {
    const oct28Wed = new Date('2026-10-28T10:00:00.000Z');
    expect(oct28Wed.getUTCDay()).toBe(3); // Wednesday

    const adjusted = adjustToLastWorkingDay(oct28Wed);

    expect(adjusted.getUTCDay()).toBe(3);
    expect(adjusted.getUTCDate()).toBe(28);
  });
});

describe('Recurrence Engine - Lead-Time Advance Calculation', () => {
  it('restores the scheduled time correctly from a minute-based lead alert', () => {
    expect(
      calculateScheduledAtFromTrigger('2026-11-26T09:00:00.000Z', 60)
    ).toBe('2026-11-26T10:00:00.000Z');
    expect(
      calculateScheduledAtFromTrigger('2026-11-26T10:00:00.000Z', 15)
    ).toBe('2026-11-26T10:15:00.000Z');
  });

  it('calculates 10-minute lead trigger for Server Turn ON (8:30 -> 8:20)', () => {
    const reminder: Pick<Reminder, 'scheduledAt' | 'isRecurring' | 'recurrence' | 'leadAlertMinutes'> = {
      scheduledAt: '2026-11-12T08:30:00.000Z',
      isRecurring: true,
      leadAlertMinutes: 10,
      recurrence: {
        frequency: 'daily',
        interval: 1,
        skipWeekends: true,
      },
    };

    const ref = new Date('2026-11-12T07:00:00.000Z');
    const triggerIso = calculateNextTriggerAt(reminder, ref);

    expect(triggerIso).not.toBeNull();
    const triggerDate = parseISO(triggerIso!);
    expect(triggerDate.getUTCHours()).toBe(8);
    expect(triggerDate.getUTCMinutes()).toBe(20);
  });

  it('calculates 3-day lead trigger for Electricity Bill (10th 11:00 -> 7th 11:00)', () => {
    const reminder: Pick<Reminder, 'scheduledAt' | 'isRecurring' | 'recurrence' | 'leadAlertMinutes'> = {
      scheduledAt: '2026-11-10T11:00:00.000Z',
      isRecurring: true,
      leadAlertMinutes: 4320, // 3 days = 3 * 24 * 60 = 4320 mins
      recurrence: {
        frequency: 'monthly',
        interval: 1,
        dayOfMonth: 10,
      },
    };

    const ref = new Date('2026-11-01T00:00:00.000Z');
    const triggerIso = calculateNextTriggerAt(reminder, ref);

    expect(triggerIso).not.toBeNull();
    const triggerDate = parseISO(triggerIso!);
    expect(triggerDate.getUTCDate()).toBe(7); // 10 - 3 = 7
    expect(triggerDate.getUTCHours()).toBe(11);
  });

  it('uses the earliest selected alert for the next recurring trigger', () => {
    const reminder: Pick<
      Reminder,
      'scheduledAt' | 'isRecurring' | 'recurrence' | 'leadAlertMinutes' | 'leadAlertOffsets'
    > = {
      scheduledAt: '2026-11-12T08:30:00.000Z',
      isRecurring: true,
      leadAlertMinutes: 60,
      leadAlertOffsets: [60, 15],
      recurrence: {
        frequency: 'daily',
        interval: 1,
        skipWeekends: true,
      },
    };

    const triggerIso = calculateNextTriggerAt(reminder, new Date('2026-11-12T09:00:00.000Z'));

    expect(triggerIso).toBe('2026-11-13T07:30:00.000Z');
  });

  it('calculates the next yearly reminder on the same calendar date', () => {
    const reminder: Pick<
      Reminder,
      'scheduledAt' | 'isRecurring' | 'recurrence' | 'leadAlertMinutes' | 'leadAlertOffsets'
    > = {
      scheduledAt: '2026-11-25T10:00:00.000Z',
      isRecurring: true,
      leadAlertMinutes: 0,
      recurrence: { frequency: 'yearly', interval: 1 },
    };

    expect(
      calculateNextTriggerAt(reminder, new Date('2026-11-25T10:01:00.000Z'))
    ).toBe('2027-11-25T10:00:00.000Z');
  });

  it('does not schedule another occurrence for a today-only reminder after completion', () => {
    const reminder: Pick<
      Reminder,
      'scheduledAt' | 'isRecurring' | 'recurrence' | 'leadAlertMinutes' | 'leadAlertOffsets'
    > = {
      scheduledAt: '2026-11-25T10:00:00.000Z',
      isRecurring: true,
      leadAlertMinutes: 0,
      recurrence: { frequency: 'today', interval: 1 },
    };

    expect(
      calculateNextTriggerAt(reminder, new Date('2026-11-25T10:01:00.000Z'))
    ).toBeNull();
  });

  it('keeps the single today trigger available before its scheduled time', () => {
    const reminder: Pick<
      Reminder,
      'scheduledAt' | 'isRecurring' | 'recurrence' | 'leadAlertMinutes' | 'leadAlertOffsets'
    > = {
      scheduledAt: '2026-11-25T10:00:00.000Z',
      isRecurring: true,
      leadAlertMinutes: 15,
      recurrence: { frequency: 'today', interval: 1 },
    };

    expect(
      calculateNextTriggerAt(reminder, new Date('2026-11-25T09:00:00.000Z'))
    ).toBe('2026-11-25T09:45:00.000Z');
  });
});

describe('Recurrence Engine - Overdue State Transitions', () => {
  const baseMock: Reminder = {
    id: 'test_overdue_1',
    userId: 'user_qa',
    title: 'QA Review',
    category: 'general',
    priority: 'high',
    status: 'pending',
    scheduledAt: '2026-11-12T10:00:00.000Z',
    nextTriggerAt: '2026-11-12T10:00:00.000Z',
    isRecurring: false,
    notificationConfig: { soundEnabled: true, vibrate: true, sticky: false },
    createdAt: '2026-11-12T09:00:00.000Z',
    updatedAt: '2026-11-12T09:00:00.000Z',
    createdByDeviceId: 'dev_1',
    lastUpdatedByDeviceId: 'dev_1',
    version: 1,
    isDeleted: false,
  };

  it('marks pending task as overdue when current time is after scheduled time', () => {
    const currentTime = new Date('2026-11-12T10:01:00.000Z'); // 1 minute past
    expect(isOverdue(baseMock, currentTime)).toBe(true);
  });

  it('does NOT mark pending task as overdue when current time is before scheduled time', () => {
    const currentTime = new Date('2026-11-12T09:59:00.000Z'); // 1 minute before
    expect(isOverdue(baseMock, currentTime)).toBe(false);
  });

  it('does NOT mark completed task as overdue even if scheduled time is in the past', () => {
    const completedMock: Reminder = {
      ...baseMock,
      status: 'completed',
      completedAt: '2026-11-12T09:55:00.000Z',
    };
    const currentTime = new Date('2026-11-12T11:00:00.000Z');
    expect(isOverdue(completedMock, currentTime)).toBe(false);
  });

  it('does NOT mark snoozed task as overdue while within active snooze window', () => {
    const snoozedMock: Reminder = {
      ...baseMock,
      status: 'snoozed',
      snoozedUntil: '2026-11-12T10:30:00.000Z', // Snoozed until 10:30
    };
    const currentTime = new Date('2026-11-12T10:15:00.000Z'); // Inside snooze window
    expect(isOverdue(snoozedMock, currentTime)).toBe(false);
  });

  it('marks snoozed task as overdue once snooze time expires', () => {
    const snoozedMock: Reminder = {
      ...baseMock,
      status: 'snoozed',
      snoozedUntil: '2026-11-12T10:30:00.000Z',
    };
    const currentTime = new Date('2026-11-12T10:31:00.000Z'); // 1 minute past snooze
    expect(isOverdue(snoozedMock, currentTime)).toBe(true);
  });
});
