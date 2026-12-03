import React from 'react';
import { format, isSameDay } from 'date-fns';
import { Reminder } from '../../types/reminder';
import {
  getCalendarDays,
  getGovernmentHolidays,
} from '../../utils/governmentHolidays';
import { getReminderCalendarEvents } from '../../utils/reminderCalendar';
import { PublicBirthday } from '../../types/publicBirthday';

interface CalendarDateDetailsProps {
  date: Date;
  reminders: Reminder[];
  sharedBirthdays?: PublicBirthday[];
}

export const CalendarDateDetails: React.FC<CalendarDateDetailsProps> = ({
  date,
  reminders,
  sharedBirthdays = [],
}) => {
  const holidays = getGovernmentHolidays(date.getFullYear()).filter((holiday) =>
    isSameDay(holiday.date, date)
  );
  const events = getReminderCalendarEvents(reminders, getCalendarDays(date)).filter(
    (event) => isSameDay(event.date, date)
  );
  const birthdays = sharedBirthdays.filter(
    (birthday) =>
      birthday.month === date.getMonth() + 1 &&
      Math.min(birthday.day, new Date(date.getFullYear(), birthday.month, 0).getDate()) ===
        date.getDate()
  );
  const isWeekend = date.getDay() === 0 || date.getDay() === 6;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
        Calendar details
      </h2>
      {isWeekend || holidays.length > 0 || events.length > 0 || birthdays.length > 0 ? (
        <ul className="space-y-2">
          {isWeekend && (
            <li className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 dark:border-emerald-950 dark:bg-emerald-950/30">
              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                Weekend
              </span>
              <span className="whitespace-nowrap text-[11px] text-emerald-700 dark:text-emerald-300">
                Saturday or Sunday
              </span>
            </li>
          )}
          {holidays.map((holiday) => (
            <li
              key={`holiday-${holiday.month}-${holiday.day}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 dark:border-red-950 dark:bg-red-950/30"
            >
              <span className="text-xs font-semibold text-red-800 dark:text-red-200">
                {holiday.name}
              </span>
              <span className="whitespace-nowrap text-[11px] text-red-700 dark:text-red-300">
                Government holiday
              </span>
            </li>
          ))}
          {birthdays.map((birthday) => (
            <li
              key={`birthday-${birthday.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-pink-200 bg-pink-50 px-3 py-2 dark:border-pink-950 dark:bg-pink-950/30"
            >
              <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                {birthday.title}
              </span>
              <span className="whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-300">
                Birthday
              </span>
            </li>
          ))}
          {events.map((event) => (
            <li
              key={`${event.reminder.id}-${event.kind}-${event.date.toISOString()}`}
              className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
                event.kind === 'birthday'
                  ? 'border-pink-200 bg-pink-50 dark:border-pink-950 dark:bg-pink-950/30'
                  : 'border-yellow-200 bg-yellow-50 dark:border-yellow-950 dark:bg-yellow-950/30'
              }`}
            >
              <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                {event.reminder.title}
              </span>
              <span className="whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-300">
                {event.kind === 'birthday' ? 'Birthday' : 'Monthly bill'}
                {' · '}
                {format(event.date, 'h:mm a')}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          No calendar events for this date.
        </p>
      )}
    </section>
  );
};
