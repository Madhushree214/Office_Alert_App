import { describe, expect, it } from 'vitest';
import { getCalendarDays } from './governmentHolidays';
import { getPublicBirthdayData, getReminderCalendarEvents } from './reminderCalendar';
import { Reminder } from '../types/reminder';

function makeReminder(overrides: Partial<Reminder>): Reminder {
  return {
    id: 'reminder',
    userId: 'user',
    title: 'Office Rent Bill',
    category: 'bills',
    priority: 'medium',
    status: 'pending',
    scheduledAt: '2026-11-05T05:30:00.000Z',
    isRecurring: true,
    recurrence: { frequency: 'monthly', interval: 1, dayOfMonth: 5 },
    notificationConfig: {
      soundEnabled: true,
      vibrate: true,
      sticky: false,
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdByDeviceId: 'device',
    lastUpdatedByDeviceId: 'device',
    version: 1,
    isDeleted: false,
    ...overrides,
  };
}

describe('reminder calendar events', () => {
  it('creates a sanitized public birthday record without reminder details', () => {
    const birthday = makeReminder({
      id: 'birthday',
      title: 'Birthday: Maya',
      category: 'birthday',
      scheduledAt: '1998-11-12T09:00:00.000Z',
      description: 'Private reminder details',
    });

    expect(getPublicBirthdayData(birthday)).toEqual({
      title: 'Maya',
      month: 11,
      day: 12,
    });
  });

  it('does not publish non-birthday or invalid-date reminders', () => {
    expect(getPublicBirthdayData(makeReminder({ category: 'meeting' }))).toBeNull();
    expect(
      getPublicBirthdayData(
        makeReminder({
          category: 'birthday',
          scheduledAt: 'not-a-date',
        })
      )
    ).toBeNull();
  });

  it('shows monthly bill reminders on the 5th even when the saved day is wrong', () => {
    const days = getCalendarDays(new Date(2026, 10, 1));
    const events = getReminderCalendarEvents(
      [
        makeReminder({
          scheduledAt: '2026-11-10T05:30:00.000Z',
          recurrence: {
            frequency: 'monthly',
            interval: 1,
            dayOfMonth: 10,
            preferLastWorkingDay: true,
          },
        }),
      ],
      days
    );

    expect(
      events.some(
        (event) =>
          event.kind === 'monthly_bill' &&
          event.date.getFullYear() === 2026 &&
          event.date.getMonth() === 10 &&
          event.date.getDate() === 5
      )
    ).toBe(true);
    expect(
      events.some(
        (event) =>
          event.kind === 'monthly_bill' &&
          event.date.getFullYear() === 2026 &&
          event.date.getMonth() === 10 &&
          event.date.getDate() === 10
      )
    ).toBe(false);
  });

  it('recognizes the four requested monthly bill reminders', () => {
    const days = getCalendarDays(new Date(2026, 10, 1));
    const titles = [
      'Office Rent Bill',
      'Electricity Bill Payment',
      'Internet Bill Payment',
      'Employee Salary Processing / Payment',
    ];
    const reminders = titles.map((title, index) =>
      makeReminder({
        id: `bill-${index}`,
        title,
      })
    );

    const events = getReminderCalendarEvents(reminders, days);
    const novemberBillEvents = events.filter(
      (event) =>
        event.kind === 'monthly_bill' &&
        event.date.getFullYear() === 2026 &&
        event.date.getMonth() === 10
    );

    expect(novemberBillEvents).toHaveLength(4);
    expect(novemberBillEvents.every((event) => event.date.getDate() === 5)).toBe(true);
    expect(novemberBillEvents.map((event) => event.label).sort()).toEqual([
      'E bill',
      'I bill',
      'OR bill',
      'Salary',
    ]);
  });

  it('shows birthday reminders in pink calendar event data every year', () => {
    const days = getCalendarDays(new Date(2026, 10, 1));
    const birthday = makeReminder({
      id: 'birthday',
      title: 'Birthday: Maya',
      category: 'birthday',
      isRecurring: false,
      recurrence: null,
      scheduledAt: '1998-11-12T09:00:00.000Z',
    });

    const events = getReminderCalendarEvents([birthday], days);

    expect(
      events.some(
        (event) =>
          event.kind === 'birthday' &&
          event.date.getFullYear() === 2026 &&
          event.date.getMonth() === 10 &&
          event.date.getDate() === 12
      )
    ).toBe(true);
  });

  it('ignores deleted reminders and unrelated categories', () => {
    const days = getCalendarDays(new Date(2026, 10, 1));
    const events = getReminderCalendarEvents(
      [
        makeReminder({ id: 'deleted', isDeleted: true }),
        makeReminder({
          id: 'meeting',
          title: 'Team meeting',
          category: 'meeting',
        }),
      ],
      days
    );

    expect(events).toHaveLength(0);
  });
});
