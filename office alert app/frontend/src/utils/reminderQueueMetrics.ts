import { Reminder } from '../types/reminder';
import { getLeadAlertOffsets } from './leadAlerts';

export function getReminderQueueMetrics(reminders: Reminder[]) {
  const activeReminders = reminders.filter(
    (reminder) =>
      !reminder.isDeleted &&
      (reminder.status === 'pending' || reminder.status === 'snoozed')
  );

  return {
    pendingQueueCount: activeReminders.length,
    recurringRuleCount: activeReminders.filter(
      (reminder) => reminder.isRecurring && reminder.recurrence?.frequency !== 'today'
    ).length,
    remindersWithLeadAlertsCount: activeReminders.filter((reminder) =>
      getLeadAlertOffsets(reminder).some((offset) => offset > 0)
    ).length,
  };
}
