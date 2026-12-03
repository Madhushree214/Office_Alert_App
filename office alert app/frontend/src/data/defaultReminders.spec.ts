import { describe, expect, it } from 'vitest';
import { getDefaultOfficeReminders } from './defaultReminders';

describe('default monthly bill reminders', () => {
  it('creates all four bill reminders with recurring dates fixed to the fifth', () => {
    const bills = getDefaultOfficeReminders('admin').filter(
      (reminder) => reminder.category === 'bills'
    );

    expect(bills.map((reminder) => reminder.title).sort()).toEqual([
      'Electricity Bill Payment',
      'Employee Salary Processing / Payment',
      'Internet Bill Payment',
      'Office Rent Bill',
    ]);
    expect(
      bills.every(
        (reminder) =>
          reminder.isRecurring &&
          reminder.recurrence?.frequency === 'monthly' &&
          reminder.recurrence.dayOfMonth === 5 &&
          reminder.recurrence.preferLastWorkingDay === false &&
          new Date(reminder.scheduledAt).getUTCDate() === 5
      )
    ).toBe(true);
  });
});
