import React from 'react';
import { addDays, format, isSameDay, startOfDay } from 'date-fns';
import { Reminder } from '../../types/reminder';
import { getReminderDueDate } from '../../utils/reminderDates';

interface DailyAlertSectionsProps {
  reminders: Reminder[];
  onSelectDate: (date: Date) => void;
}

interface DailyAlertCardProps {
  title: string;
  date: Date;
  reminders: Reminder[];
  onOpen: () => void;
}

const DailyAlertCard: React.FC<DailyAlertCardProps> = ({
  title,
  date,
  reminders,
  onOpen,
}) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <div className="mb-3 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {format(date, 'EEEE, MMMM d')}
        </p>
      </div>
      <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
        {reminders.length}
      </span>
    </div>

    {reminders.length > 0 ? (
      <ul className="space-y-2">
        {reminders.slice(0, 4).map((reminder) => (
          <li key={reminder.id}>
            <button
              type="button"
              onClick={onOpen}
              className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 text-left transition hover:border-indigo-300 hover:bg-indigo-50 dark:border-slate-800 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/30"
            >
              <span className="min-w-0 truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                {reminder.title}
              </span>
              <span className="whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">
                {format(getReminderDueDate(reminder), 'h:mm a')}
              </span>
            </button>
          </li>
        ))}
        {reminders.length > 4 && (
          <li className="px-3 text-[11px] text-slate-500 dark:text-slate-400">
            +{reminders.length - 4} more alerts
          </li>
        )}
      </ul>
    ) : (
      <p className="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
        No alerts scheduled.
      </p>
    )}

    <button
      type="button"
      onClick={onOpen}
      className="mt-3 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
    >
      View day’s schedule →
    </button>
  </section>
);

export const DailyAlertSections: React.FC<DailyAlertSectionsProps> = ({
  reminders,
  onSelectDate,
}) => {
  const today = startOfDay(new Date());
  const nextDay = addDays(today, 1);
  const activeReminders = reminders.filter(
    (reminder) =>
      !reminder.isDeleted &&
      (reminder.status === 'pending' || reminder.status === 'snoozed')
  );
  const todayReminders = activeReminders.filter((reminder) =>
    isSameDay(getReminderDueDate(reminder), today)
  );
  const nextDayReminders = activeReminders.filter((reminder) =>
    isSameDay(getReminderDueDate(reminder), nextDay)
  );

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <DailyAlertCard
        title="Today’s Alerts"
        date={today}
        reminders={todayReminders}
        onOpen={() => onSelectDate(today)}
      />
      <DailyAlertCard
        title="Next-Day Alerts"
        date={nextDay}
        reminders={nextDayReminders}
        onOpen={() => onSelectDate(nextDay)}
      />
    </div>
  );
};
