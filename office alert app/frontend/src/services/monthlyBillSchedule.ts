import { doc, writeBatch } from 'firebase/firestore';
import { calculateNextMonthly, calculateNextTriggerAt } from './recurrenceEngine';
import { db } from './firebase';
import { Reminder } from '../types/reminder';
import { parseISO } from 'date-fns';

const BILL_LEAD_ALERT_MINUTES = 4320;

export function isMonthlyBillReminder(reminder: Reminder): boolean {
  return /\b(electricity|electric|internet|broadband|salary|payroll|rent)\b/i.test(
    reminder.title
  );
}

export function getMonthlyBillScheduleUpdate(
  reminder: Reminder,
  now: Date
): Partial<Reminder> | null {
  if (!isMonthlyBillReminder(reminder) || reminder.isDeleted) return null;

  const scheduledDate = parseISO(reminder.scheduledAt);
  if (!Number.isFinite(scheduledDate.getTime())) {
    throw new Error(`Bill reminder "${reminder.title}" has an invalid scheduled date.`);
  }

  const recurrence = {
    ...(reminder.recurrence || {}),
    frequency: 'monthly' as const,
    interval: 1,
    dayOfMonth: 5,
    preferLastWorkingDay: false,
    endDate: null,
    occurrencesLimit: null,
  };
  const isAlreadyNormalized =
    reminder.isRecurring &&
    scheduledDate.getDate() === 5 &&
    reminder.recurrence?.frequency === 'monthly' &&
    reminder.recurrence.interval === 1 &&
    reminder.recurrence.dayOfMonth === 5 &&
    reminder.recurrence.preferLastWorkingDay !== true &&
    !reminder.recurrence.endDate &&
    !reminder.recurrence.occurrencesLimit &&
    reminder.status === 'pending';

  if (isAlreadyNormalized) return null;

  const nextScheduledDate = calculateNextMonthly(
    scheduledDate,
    1,
    5,
    false,
    now
  );
  const normalizedReminder: Reminder = {
    ...reminder,
    isRecurring: true,
    recurrence,
    scheduledAt: nextScheduledDate.toISOString(),
    status: 'pending',
  };
  const nextTriggerAt =
    calculateNextTriggerAt(normalizedReminder, now) ||
    nextScheduledDate.toISOString();

  return {
    isRecurring: true,
    recurrence,
    scheduledAt: nextScheduledDate.toISOString(),
    nextTriggerAt,
    status: 'pending',
    snoozedUntil: null,
    completedAt: null,
    updatedAt: now.toISOString(),
    version: Math.max(0, reminder.version || 0) + 1,
  };
}

function createOfficeRentReminder(
  userId: string,
  now: Date,
  deviceId: string
): Reminder {
  const baseDate = new Date(now);
  baseDate.setHours(11, 0, 0, 0);
  const scheduledDate = calculateNextMonthly(baseDate, 1, 5, false, now);
  const nowIso = now.toISOString();
  const reminder: Reminder = {
    id: `seed_office_rent_${userId.slice(0, 5)}`,
    userId,
    title: 'Office Rent Bill',
    description: 'Pay the office rent on the 5th of every month.',
    category: 'bills',
    priority: 'medium',
    status: 'pending',
    scheduledAt: scheduledDate.toISOString(),
    leadAlertMinutes: BILL_LEAD_ALERT_MINUTES,
    isRecurring: true,
    recurrence: {
      frequency: 'monthly',
      interval: 1,
      dayOfMonth: 5,
      preferLastWorkingDay: false,
    },
    notificationConfig: {
      soundEnabled: true,
      soundName: 'bell_chime',
      vibrate: true,
      sticky: false,
      autoDismissTimeoutSec: 45,
    },
    createdAt: nowIso,
    updatedAt: nowIso,
    createdByDeviceId: deviceId,
    lastUpdatedByDeviceId: deviceId,
    version: 1,
    isDeleted: false,
  };
  reminder.nextTriggerAt =
    calculateNextTriggerAt(reminder, now) || scheduledDate.toISOString();
  return reminder;
}

export async function ensureMonthlyBillsOnFifth(
  userId: string,
  reminders: Reminder[],
  now: Date = new Date(),
  deviceId: string = 'monthly_bill_schedule'
): Promise<{ updatedCount: number; createdOfficeRent: boolean }> {
  const batch = writeBatch(db);
  let updatedCount = 0;
  const hasOfficeRent = reminders.some(
    (reminder) => !reminder.isDeleted && /\brent\b/i.test(reminder.title)
  );
  const hasExistingMonthlyBills = reminders.some(
    (reminder) => !reminder.isDeleted && isMonthlyBillReminder(reminder)
  );

  reminders.forEach((reminder) => {
    const update = getMonthlyBillScheduleUpdate(reminder, now);
    if (!update) return;

    batch.update(doc(db, 'users', userId, 'reminders', reminder.id), {
      ...update,
      lastUpdatedByDeviceId: deviceId,
    });
    updatedCount += 1;
  });

  const createdOfficeRent = !hasOfficeRent && hasExistingMonthlyBills;
  if (createdOfficeRent) {
    const rentReminder = createOfficeRentReminder(userId, now, deviceId);
    batch.set(
      doc(db, 'users', userId, 'reminders', rentReminder.id),
      rentReminder,
      { merge: true }
    );
  }

  if (updatedCount > 0 || createdOfficeRent) await batch.commit();
  return { updatedCount, createdOfficeRent };
}
