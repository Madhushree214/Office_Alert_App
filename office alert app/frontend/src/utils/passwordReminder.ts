const DAY_MS = 24 * 60 * 60 * 1000;
export const PASSWORD_REMINDER_DELAY_MS = 90 * DAY_MS;
export const PASSWORD_REMINDER_REPEAT_MS = 7 * DAY_MS;

export function isPasswordReminderDue(
  passwordChangedAt: Date,
  lastReminderAt: Date | null,
  now: Date
): boolean {
  const firstReminderAt =
    passwordChangedAt.getTime() + PASSWORD_REMINDER_DELAY_MS;
  return (
    now.getTime() >= firstReminderAt &&
    (!lastReminderAt ||
      now.getTime() - lastReminderAt.getTime() >= PASSWORD_REMINDER_REPEAT_MS)
  );
}
