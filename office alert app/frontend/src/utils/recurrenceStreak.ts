import {
  format,
  isAfter,
  isValid,
  isWeekend,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
  subMonths,
  subWeeks,
  subYears,
} from 'date-fns';
import { RecurrenceRule, Reminder, TaskLog } from '../types/reminder';

export type StreakUnit = 'Day' | 'Week' | 'Month' | 'Year';

export interface ActiveAlertStreak {
  count: number;
  unit: StreakUnit;
}

function periodStart(date: Date, frequency: RecurrenceRule['frequency']): Date | null {
  switch (frequency) {
    case 'daily':
      return startOfDay(date);
    case 'weekly':
      return startOfWeek(date, { weekStartsOn: 1 });
    case 'monthly':
      return startOfMonth(date);
    case 'yearly':
      return startOfYear(date);
    default:
      return null;
  }
}

function periodKey(date: Date, frequency: RecurrenceRule['frequency']): string | null {
  const start = periodStart(date, frequency);
  return start ? format(start, 'yyyy-MM-dd') : null;
}

function previousScheduledPeriod(date: Date, rule: RecurrenceRule): Date | null {
  const interval = Math.max(1, rule.interval || 1);
  switch (rule.frequency) {
    case 'daily': {
      let previous = subDays(date, 1);
      let remaining = interval;
      while (remaining > 0) {
        if (!rule.skipWeekends || !isWeekend(previous)) remaining -= 1;
        if (remaining > 0) previous = subDays(previous, 1);
      }
      return startOfDay(previous);
    }
    case 'weekly':
      return startOfWeek(subWeeks(date, interval), { weekStartsOn: 1 });
    case 'monthly':
      return startOfMonth(subMonths(date, interval));
    case 'yearly':
      return startOfYear(subYears(date, interval));
    default:
      return null;
  }
}

function streakForSchedule(
  completionDates: Date[],
  rule: RecurrenceRule,
  reminder: Reminder,
  referenceDate: Date
): ActiveAlertStreak {
  const unitByFrequency: Partial<Record<RecurrenceRule['frequency'], StreakUnit>> = {
    daily: 'Day',
    weekly: 'Week',
    monthly: 'Month',
    yearly: 'Year',
  };
  const unit = unitByFrequency[rule.frequency];
  if (!unit) return { count: 0, unit: 'Day' };

  const completedPeriods = new Set(
    completionDates
      .map((date) => periodKey(date, rule.frequency))
      .filter((key): key is string => key !== null)
  );
  const currentPeriod = periodStart(referenceDate, rule.frequency);
  if (!currentPeriod) return { count: 0, unit };

  let cursor: Date | null;
  if (completedPeriods.has(format(currentPeriod, 'yyyy-MM-dd'))) {
    cursor = currentPeriod;
  } else {
    const nextDue = parseISO(reminder.nextTriggerAt || reminder.scheduledAt);
    if (!isValid(nextDue) || !isAfter(nextDue, referenceDate)) {
      return { count: 0, unit };
    }
    const duePeriod = periodStart(nextDue, rule.frequency);
    if (!duePeriod) return { count: 0, unit };
    cursor = previousScheduledPeriod(duePeriod, rule);
  }

  let count = 0;
  while (cursor && completedPeriods.has(format(cursor, 'yyyy-MM-dd'))) {
    count += 1;
    cursor = previousScheduledPeriod(cursor, rule);
  }

  return { count, unit };
}

function recurrenceKey(rule: RecurrenceRule): string {
  return JSON.stringify({
    frequency: rule.frequency,
    interval: rule.interval || 1,
    skipWeekends: Boolean(rule.skipWeekends),
    daysOfWeek: rule.daysOfWeek || [],
    dayOfMonth: rule.dayOfMonth || null,
    preferLastWorkingDay: Boolean(rule.preferLastWorkingDay),
  });
}

export function calculateBestActiveAlertStreak(
  reminders: Reminder[],
  taskLogs: TaskLog[],
  referenceDate: Date = new Date()
): ActiveAlertStreak {
  let best: ActiveAlertStreak = { count: 0, unit: 'Day' };

  reminders.forEach((reminder) => {
    if (!reminder.isRecurring || !reminder.recurrence) return;

    const logsByRule = new Map<string, { rule: RecurrenceRule; dates: Date[] }>();
    taskLogs
      .filter((log) => log.action === 'completed' && log.reminderId === reminder.id)
      .forEach((log) => {
        const rule = log.metadata?.recurrence || reminder.recurrence;
        if (!rule) return;

        const completedAt = parseISO(log.metadata?.scheduledAt || log.performedAt);
        if (!isValid(completedAt)) return;

        const key = recurrenceKey(rule);
        const group = logsByRule.get(key) || { rule, dates: [] };
        group.dates.push(completedAt);
        logsByRule.set(key, group);
      });

    if (reminder.status === 'completed' && reminder.completedAt) {
      const completedAt = parseISO(reminder.completedAt);
      if (isValid(completedAt)) {
        const key = recurrenceKey(reminder.recurrence);
        const group = logsByRule.get(key) || {
          rule: reminder.recurrence,
          dates: [],
        };
        group.dates.push(completedAt);
        logsByRule.set(key, group);
      }
    }

    logsByRule.forEach(({ rule, dates }) => {
      const streak = streakForSchedule(dates, rule, reminder, referenceDate);
      if (streak.count > best.count) best = streak;
    });
  });

  return best;
}
