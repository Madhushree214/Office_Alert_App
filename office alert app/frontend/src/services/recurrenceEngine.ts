/**
 * Recurrence & Auto-Rescheduling Engine
 * Pure, unit-testable calculation functions and atomic Firestore completion handlers.
 */

import {
  addDays,
  addWeeks,
  addMonths,
  addMinutes,
  isWeekend,
  isSaturday,
  isSunday,
  subDays,
  lastDayOfMonth,
  setDate,
  setHours,
  setMinutes,
  setSeconds,
  setMilliseconds,
  isAfter,
  isBefore,
  getDay,
  parseISO,
  subMinutes,
} from 'date-fns';
import { doc, runTransaction, collection } from 'firebase/firestore';
import { db } from './firebase';
import {
  Reminder,
  RecurrenceRule,
  TaskLog,
  PlatformType,
  TaskCompletionResult,
} from '../types/reminder';
import { getPrimaryLeadAlertOffset } from '../utils/leadAlerts';
import { getReminderDueDate } from '../utils/reminderDates';

/**
 * Calculates next trigger for Daily recurrence.
 * Handles skip-weekends (Mon-Fri only) and arbitrary interval days.
 */
export function calculateNextDaily(
  baseDate: Date,
  interval: number = 1,
  skipWeekends: boolean = false,
  afterDate: Date = new Date()
): Date {
  let candidate = new Date(baseDate);

  while (!isAfter(candidate, afterDate)) {
    candidate = addDays(candidate, interval);
    if (skipWeekends) {
      const utcDay = candidate.getUTCDay();
      if (utcDay === 6) {
        candidate = addDays(candidate, 2); // Saturday -> Monday
      } else if (utcDay === 0) {
        candidate = addDays(candidate, 1); // Sunday -> Monday
      }
    }
  }

  return candidate;
}

/**
 * Calculates next trigger for Weekly recurrence matching specific days of week.
 * daysOfWeek: 0 = Sun, 1 = Mon, ..., 6 = Sat
 */
export function calculateNextWeekly(
  baseDate: Date,
  interval: number = 1,
  daysOfWeek: Array<0 | 1 | 2 | 3 | 4 | 5 | 6> = [1],
  afterDate: Date = new Date()
): Date {
  if (daysOfWeek.length === 0) {
    daysOfWeek = [baseDate.getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6];
  }

  const sortedDays = [...daysOfWeek].sort((a, b) => a - b);
  let candidate = new Date(baseDate);

  const hours = baseDate.getUTCHours();
  const minutes = baseDate.getUTCMinutes();
  const seconds = baseDate.getUTCSeconds();

  while (!isAfter(candidate, afterDate)) {
    const currentDay = candidate.getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
    const nextDayInWeek = sortedDays.find((d) => d > currentDay);

    if (nextDayInWeek !== undefined) {
      const diff = nextDayInWeek - currentDay;
      candidate = addDays(candidate, diff);
    } else {
      const firstTargetDay = sortedDays[0];
      const daysUntilEndOfWeek = 7 - currentDay;
      const daysFromStartOfWeek = firstTargetDay;
      const additionalWeeksOffset = (interval - 1) * 7;
      const totalDaysToAdd = daysUntilEndOfWeek + daysFromStartOfWeek + additionalWeeksOffset;
      candidate = addDays(candidate, totalDaysToAdd);
    }

    candidate.setUTCHours(hours, minutes, seconds, 0);
  }

  return candidate;
}

/**
 * Adjusts a target day to the last valid working day (Friday if weekend).
 */
export function adjustToLastWorkingDay(date: Date): Date {
  const day = date.getUTCDay();
  if (day === 6) {
    return subDays(date, 1); // Move to Friday
  }
  if (day === 0) {
    return subDays(date, 2); // Move to Friday
  }
  return date;
}

/**
 * Calculates next trigger for Monthly recurrence.
 * Handles edge cases like 31st (months with 28/29/30 days) and last working day adjustments.
 */
export function calculateNextMonthly(
  baseDate: Date,
  interval: number = 1,
  targetDayOfMonth: number = 1,
  preferLastWorkingDay: boolean = false,
  afterDate: Date = new Date()
): Date {
  let candidateMonth = new Date(baseDate);
  const hours = baseDate.getUTCHours();
  const minutes = baseDate.getUTCMinutes();
  const seconds = baseDate.getUTCSeconds();

  const getCandidateForMonth = (monthCursor: Date): Date => {
    const year = monthCursor.getUTCFullYear();
    const month = monthCursor.getUTCMonth();
    const maxDaysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const clampedDay = Math.min(targetDayOfMonth, maxDaysInMonth);
    let resolvedDate = new Date(Date.UTC(year, month, clampedDay, hours, minutes, seconds, 0));

    if (preferLastWorkingDay) {
      resolvedDate = adjustToLastWorkingDay(resolvedDate);
    }
    return resolvedDate;
  };

  let candidate = getCandidateForMonth(candidateMonth);

  while (!isAfter(candidate, afterDate)) {
    candidateMonth = addMonths(candidateMonth, interval);
    candidate = getCandidateForMonth(candidateMonth);
  }

  return candidate;
}

/**
 * Master calculation function to determine the next ISO 8601 trigger timestamp.
 * Returns null if the reminder is non-recurring or has expired past its limit/end date.
 */
export function calculateNextTriggerAt(
  reminder: Pick<Reminder, 'scheduledAt' | 'isRecurring' | 'recurrence' | 'leadAlertMinutes' | 'leadAlertOffsets'>,
  referenceDate: Date = new Date()
): string | null {
  const leadAlertMinutes = getPrimaryLeadAlertOffset(reminder);
  if (!reminder.isRecurring || !reminder.recurrence) {
    const scheduled = parseISO(reminder.scheduledAt);
    return isAfter(scheduled, referenceDate)
      ? subMinutes(scheduled, leadAlertMinutes).toISOString()
      : null;
  }

  const { recurrence } = reminder;
  const baseDate = parseISO(reminder.scheduledAt);

  // Check end conditions
  if (recurrence.endDate && isAfter(referenceDate, parseISO(recurrence.endDate))) {
    return null;
  }

  if (
    recurrence.occurrencesLimit &&
    recurrence.currentOccurrence &&
    recurrence.currentOccurrence >= recurrence.occurrencesLimit
  ) {
    return null;
  }

  let nextScheduledDate: Date;

  switch (recurrence.frequency) {
    case 'today':
      if (!isAfter(baseDate, referenceDate)) return null;
      nextScheduledDate = baseDate;
      break;

    case 'daily':
      nextScheduledDate = calculateNextDaily(
        baseDate,
        recurrence.interval || 1,
        Boolean(recurrence.skipWeekends),
        referenceDate
      );
      break;

    case 'weekly':
      nextScheduledDate = calculateNextWeekly(
        baseDate,
        recurrence.interval || 1,
        recurrence.daysOfWeek || [1],
        referenceDate
      );
      break;

    case 'monthly':
      nextScheduledDate = calculateNextMonthly(
        baseDate,
        recurrence.interval || 1,
        recurrence.dayOfMonth || baseDate.getDate(),
        Boolean(recurrence.preferLastWorkingDay),
        referenceDate
      );
      break;

    case 'yearly':
      let yearlyCandidate = addMonths(baseDate, 12 * (recurrence.interval || 1));
      while (!isAfter(yearlyCandidate, referenceDate)) {
        yearlyCandidate = addMonths(yearlyCandidate, 12 * (recurrence.interval || 1));
      }
      nextScheduledDate = yearlyCandidate;
      break;

    default:
      return null;
  }

  // Calculate actual trigger timestamp taking lead alert into account
  const actualTriggerDate = leadAlertMinutes > 0
    ? subMinutes(nextScheduledDate, leadAlertMinutes)
    : nextScheduledDate;

  return actualTriggerDate.toISOString();
}

export function calculateScheduledAtFromTrigger(
  triggerAt: string,
  leadAlertMinutes: number
): string {
  return addMinutes(parseISO(triggerAt), leadAlertMinutes).toISOString();
}

/**
 * Checks whether a reminder is overdue.
 * An alert is overdue if current time is past its scheduled/snoozed/trigger time and not finished.
 */
export function isOverdue(reminder: Reminder, referenceDate: Date = new Date()): boolean {
  if (reminder.status === 'completed' || reminder.status === 'dismissed' || reminder.isDeleted) {
    return false;
  }

  return isBefore(getReminderDueDate(reminder), referenceDate);
}

/**
 * Atomically marks a task complete.
 * - Writes immutable log to users/{userId}/task_logs
 * - Clears snooze state
 * - Advances recurring tasks to the next cycle or marks one-time tasks as 'completed'
 */
export async function completeTaskInstance(
  userId: string,
  reminderId: string,
  deviceId: string = 'system_client',
  platform: PlatformType = 'web',
  userNote?: string
): Promise<TaskCompletionResult> {
  const reminderRef = doc(db, 'users', userId, 'reminders', reminderId);
  const taskLogRef = doc(collection(db, 'users', userId, 'task_logs'));

  return await runTransaction(db, async (transaction) => {
    const reminderSnap = await transaction.get(reminderRef);

    if (!reminderSnap.exists()) {
      throw new Error(`Reminder with ID "${reminderId}" does not exist.`);
    }

    const data = reminderSnap.data() as Reminder;
    const now = new Date();
    const nowIso = now.toISOString();

    // 1. Prepare append-only audit log
    const taskLog: TaskLog = {
      id: taskLogRef.id,
      userId,
      reminderId,
      reminderTitle: data.title,
      category: data.category,
      action: 'completed',
      performedAt: nowIso,
      deviceId,
      platform,
      metadata: {
        userNote: userNote || 'Task instance completed.',
        scheduledAt: data.scheduledAt,
        delayFromScheduledSeconds: Math.floor(
          (now.getTime() - parseISO(data.scheduledAt).getTime()) / 1000
        ),
        ...(data.isRecurring && data.recurrence
          ? { recurrence: data.recurrence }
          : {}),
      },
    };

    // 2. Compute next cycle if recurring
    let nextScheduledAt: string | null = null;
    let nextTriggerAt: string | null = null;
    let updatedStatus: Reminder['status'] = 'completed';
    let newOccurrenceCount = (data.recurrence?.currentOccurrence || 0) + 1;

    if (data.isRecurring && data.recurrence) {
      const recurrenceReferenceDate = new Date(
        Math.max(now.getTime(), parseISO(data.scheduledAt).getTime())
      );
      nextTriggerAt = calculateNextTriggerAt(data, recurrenceReferenceDate);

      if (nextTriggerAt) {
        // Compute the corresponding primary scheduledAt
        const lead = getPrimaryLeadAlertOffset(data);
        nextScheduledAt = calculateScheduledAtFromTrigger(nextTriggerAt, lead);
        updatedStatus = 'pending';
      }
    }

    // 3. Atomically write log and update reminder
    transaction.set(taskLogRef, taskLog);

    if (updatedStatus === 'pending' && nextScheduledAt) {
      transaction.update(reminderRef, {
        scheduledAt: nextScheduledAt,
        nextTriggerAt: nextTriggerAt || nextScheduledAt,
        status: 'pending',
        snoozedUntil: null,
        completedAt: null,
        updatedAt: nowIso,
        lastUpdatedByDeviceId: deviceId,
        version: (data.version || 1) + 1,
        'recurrence.currentOccurrence': newOccurrenceCount,
      });

      return {
        success: true,
        nextScheduledAt,
        isCompleted: false,
      };
    } else {
      transaction.update(reminderRef, {
        status: 'completed',
        completedAt: nowIso,
        snoozedUntil: null,
        updatedAt: nowIso,
        lastUpdatedByDeviceId: deviceId,
        version: (data.version || 1) + 1,
      });

      return {
        success: true,
        nextScheduledAt: null,
        isCompleted: true,
      };
    }
  });
}
