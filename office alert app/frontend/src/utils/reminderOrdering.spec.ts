import { describe, expect, it } from 'vitest';
import { compareRemindersByUrgency } from './reminderOrdering';

describe('reminder urgency ordering', () => {
  it('puts the soonest due reminder first and uses priority to break equal due times', () => {
    const sixMonthsAway = {
      scheduledAt: '2027-05-25T10:00:00.000Z',
      priority: 'urgent' as const,
      snoozedUntil: null,
      dueAt: undefined,
    };
    const sixHoursAway = {
      scheduledAt: '2026-11-25T18:00:00.000Z',
      priority: 'medium' as const,
      snoozedUntil: null,
      dueAt: undefined,
    };
    const sixHoursAwayHigh = {
      ...sixHoursAway,
      priority: 'high' as const,
    };

    expect(
      [sixMonthsAway, sixHoursAway, sixHoursAwayHigh].sort(compareRemindersByUrgency)
    ).toEqual([sixHoursAwayHigh, sixHoursAway, sixMonthsAway]);
  });

  it('orders a snoozed reminder by its next snooze time', () => {
    const snoozed = {
      scheduledAt: '2026-11-25T10:00:00.000Z',
      snoozedUntil: '2026-11-25T13:00:00.000Z',
      dueAt: undefined,
      priority: 'urgent' as const,
    };
    const dueSoon = {
      scheduledAt: '2026-11-25T12:00:00.000Z',
      snoozedUntil: null,
      dueAt: undefined,
      priority: 'medium' as const,
    };

    expect([snoozed, dueSoon].sort(compareRemindersByUrgency)).toEqual([
      dueSoon,
      snoozed,
    ]);
  });
});
