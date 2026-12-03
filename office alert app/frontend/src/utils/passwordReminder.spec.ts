import { describe, expect, it } from 'vitest';
import {
  isPasswordReminderDue,
  PASSWORD_REMINDER_DELAY_MS,
  PASSWORD_REMINDER_REPEAT_MS,
} from './passwordReminder';

const changedAt = new Date('2026-01-01T12:00:00.000Z');

describe('isPasswordReminderDue', () => {
  it('does not remind before 90 days and becomes due on day 90', () => {
    expect(
      isPasswordReminderDue(
        changedAt,
        null,
        new Date(changedAt.getTime() + PASSWORD_REMINDER_DELAY_MS - 1)
      )
    ).toBe(false);
    expect(
      isPasswordReminderDue(
        changedAt,
        null,
        new Date(changedAt.getTime() + PASSWORD_REMINDER_DELAY_MS)
      )
    ).toBe(true);
  });

  it('repeats weekly after the first reminder', () => {
    const firstReminder = new Date(
      changedAt.getTime() + PASSWORD_REMINDER_DELAY_MS
    );
    expect(
      isPasswordReminderDue(
        changedAt,
        firstReminder,
        new Date(firstReminder.getTime() + PASSWORD_REMINDER_REPEAT_MS - 1)
      )
    ).toBe(false);
    expect(
      isPasswordReminderDue(
        changedAt,
        firstReminder,
        new Date(firstReminder.getTime() + PASSWORD_REMINDER_REPEAT_MS)
      )
    ).toBe(true);
  });
});
