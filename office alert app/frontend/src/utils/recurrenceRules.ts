import { RecurrenceFrequency, RecurrenceRule } from '../types/reminder';

interface RecurrenceRuleOptions {
  skipWeekends: boolean;
  daysOfWeek: Array<0 | 1 | 2 | 3 | 4 | 5 | 6>;
  dayOfMonth: number;
  preferLastWorkingDay: boolean;
}

export function buildRecurrenceRule(
  frequency: RecurrenceFrequency,
  options: RecurrenceRuleOptions
): RecurrenceRule {
  return {
    frequency,
    interval: 1,
    ...(frequency === 'daily' ? { skipWeekends: options.skipWeekends } : {}),
    ...(frequency === 'weekly' ? { daysOfWeek: options.daysOfWeek } : {}),
    ...(frequency === 'monthly'
      ? {
          dayOfMonth: options.dayOfMonth,
          preferLastWorkingDay: options.preferLastWorkingDay,
        }
      : {}),
  };
}
