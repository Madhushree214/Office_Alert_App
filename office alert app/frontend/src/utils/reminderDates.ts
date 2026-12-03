import { parseISO } from 'date-fns';
import { Reminder } from '../types/reminder';

type ReminderSchedule = Pick<Reminder, 'scheduledAt' | 'dueAt' | 'snoozedUntil'>;

export function getReminderDueDate(reminder: ReminderSchedule): Date {
  return parseISO(reminder.snoozedUntil || reminder.dueAt || reminder.scheduledAt);
}
