import { Reminder } from '../types/reminder';
import { getReminderDueDate } from './reminderDates';

type ReminderUrgency = Pick<
  Reminder,
  'scheduledAt' | 'dueAt' | 'snoozedUntil' | 'priority'
>;

const PRIORITY_ORDER: Record<Reminder['priority'], number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export function compareRemindersByUrgency(
  first: ReminderUrgency,
  second: ReminderUrgency
): number {
  const dueDifference =
    getReminderDueDate(first).getTime() - getReminderDueDate(second).getTime();

  return dueDifference || PRIORITY_ORDER[first.priority] - PRIORITY_ORDER[second.priority];
}
