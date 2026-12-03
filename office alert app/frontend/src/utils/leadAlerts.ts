import { Reminder } from '../types/reminder';

type LeadAlertSettings = Pick<Reminder, 'leadAlertMinutes' | 'leadAlertOffsets'>;

export function getLeadAlertOffsets(reminder: LeadAlertSettings): number[] {
  const offsets = reminder.leadAlertOffsets?.length
    ? reminder.leadAlertOffsets
    : [reminder.leadAlertMinutes || 0];

  return [...new Set(offsets.filter((offset) => Number.isFinite(offset) && offset >= 0))]
    .sort((a, b) => b - a);
}

export function getPrimaryLeadAlertOffset(reminder: LeadAlertSettings): number {
  return Math.max(...getLeadAlertOffsets(reminder));
}
