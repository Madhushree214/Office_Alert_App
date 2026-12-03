import { getDaysInMonth, parseISO, startOfMonth } from 'date-fns';
import { Reminder } from '../types/reminder';
import { PublicBirthdayData } from '../types/publicBirthday';

export type ReminderCalendarEventKind = 'monthly_bill' | 'birthday';

export interface ReminderCalendarEvent {
  reminder: Reminder;
  date: Date;
  kind: ReminderCalendarEventKind;
  label: string;
}

function getReminderKind(reminder: Reminder): ReminderCalendarEventKind | null {
  if (
    reminder.category === 'birthday' ||
    /birthday/i.test(`${reminder.title} ${reminder.description || ''}`)
  ) {
    return 'birthday';
  }

  return /\b(rent|electricity|electric|internet|broadband|salary|payroll)\b/i.test(
    reminder.title
  )
    ? 'monthly_bill'
    : null;
}

function getReminderLabel(
  reminder: Reminder,
  kind: ReminderCalendarEventKind
): string {
  if (kind === 'birthday') {
    return (
      reminder.title
        .replace(/^birthday(?:\s+celebration)?\s*[:\-]?\s*/i, '')
        .trim() || 'Birthday'
    );
  }

  const title = reminder.title.toLowerCase();
  if (/\b(electricity|electric)\b/.test(title)) return 'E bill';
  if (/\b(internet|broadband)\b/.test(title)) return 'I bill';
  if (/\brent\b/.test(title)) return 'OR bill';
  return 'Salary';
}

export function getPublicBirthdayData(
  reminder: Reminder
): PublicBirthdayData | null {
  if (getReminderKind(reminder) !== 'birthday') return null;

  const date = parseISO(reminder.scheduledAt);
  if (!Number.isFinite(date.getTime())) return null;

  return {
    title: getReminderLabel(reminder, 'birthday'),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

function createMonthlyDate(month: Date, dayOfMonth: number, sourceDate: Date, adjustToWorkday: boolean): Date {
  const day = Math.min(dayOfMonth, getDaysInMonth(month));
  const date = new Date(
    month.getFullYear(),
    month.getMonth(),
    day,
    sourceDate.getHours(),
    sourceDate.getMinutes(),
    sourceDate.getSeconds(),
    sourceDate.getMilliseconds()
  );

  if (adjustToWorkday && date.getDay() === 6) {
    date.setDate(date.getDate() - 1);
  } else if (adjustToWorkday && date.getDay() === 0) {
    date.setDate(date.getDate() - 2);
  }

  return date;
}

export function getReminderCalendarEvents(
  reminders: Reminder[],
  calendarDays: Date[]
): ReminderCalendarEvent[] {
  const months = Array.from(
    new Map(
      calendarDays.map((date) => {
        const month = startOfMonth(date);
        return [`${month.getFullYear()}-${month.getMonth()}`, month] as const;
      })
    ).values()
  );
  const visibleDayKeys = new Set(
    calendarDays.map(
      (date) =>
        `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
    )
  );
  const events: ReminderCalendarEvent[] = [];

  reminders.forEach((reminder) => {
    if (reminder.isDeleted) return;

    const kind = getReminderKind(reminder);
    if (!kind) return;
    const label = getReminderLabel(reminder, kind);

    const scheduledDate = parseISO(reminder.scheduledAt);
    if (!Number.isFinite(scheduledDate.getTime())) return;

    if (kind === 'birthday') {
      months.forEach((month) => {
        if (month.getMonth() !== scheduledDate.getMonth()) return;

        events.push({
          reminder,
          date: createMonthlyDate(
            month,
            scheduledDate.getDate(),
            scheduledDate,
            false
          ),
          kind,
          label,
        });
      });
      return;
    }

    if (kind === 'monthly_bill') {
      months.forEach((month) => {
        events.push({
          reminder,
          date: createMonthlyDate(month, 5, scheduledDate, false),
          kind,
          label,
        });
      });
      return;
    }

    const scheduledDayKey = `${scheduledDate.getFullYear()}-${scheduledDate.getMonth()}-${scheduledDate.getDate()}`;
    if (visibleDayKeys.has(scheduledDayKey)) {
      events.push({ reminder, date: scheduledDate, kind, label });
    }
  });

  return events;
}
