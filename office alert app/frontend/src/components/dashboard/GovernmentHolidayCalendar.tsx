import React, { useEffect, useState } from 'react';
import {
  addDays,
  addMonths,
  format,
  getDaysInMonth,
  isSameDay,
  isSameMonth,
  startOfDay,
  subMonths,
} from 'date-fns';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  getCalendarDays,
  getGovernmentHolidays,
} from '../../utils/governmentHolidays';
import {
  getReminderCalendarEvents,
  ReminderCalendarEvent,
} from '../../utils/reminderCalendar';
import { Reminder } from '../../types/reminder';
import { PublicBirthday } from '../../types/publicBirthday';

function useTodayDate(): Date {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const tomorrow = startOfDay(addDays(new Date(), 1));
    const timer = window.setTimeout(
      () => setToday(new Date()),
      tomorrow.getTime() - Date.now()
    );

    return () => window.clearTimeout(timer);
  }, [today]);

  return today;
}

interface GovernmentHolidayMiniCardProps {
  onOpen: () => void;
  onSelectDate: (date: Date) => void;
  reminders: Reminder[];
}

export const GovernmentHolidayMiniCard: React.FC<GovernmentHolidayMiniCardProps> = ({
  onOpen,
  onSelectDate,
  reminders,
}) => {
  const today = useTodayDate();
  const [visibleMonth, setVisibleMonth] = useState(() =>
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const days = getCalendarDays(visibleMonth);
  const holidays = getGovernmentHolidays(visibleMonth.getFullYear());
  const reminderEvents = getReminderCalendarEvents(reminders, days);

  return (
    <div className="w-52 rounded-xl border border-white/20 bg-slate-950/45 p-3 text-white shadow-lg backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wide text-white">
          Office Calendar
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setVisibleMonth((month) => subMonths(month, 1))}
            className="rounded p-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setVisibleMonth((month) => addMonths(month, 1))}
            className="rounded p-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="mb-2 text-xs font-semibold text-slate-200">
        {format(visibleMonth, 'MMMM yyyy')}
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[9px]">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
          <span key={`${day}-${index}`} className="text-slate-400">{day}</span>
        ))}
        {days.map((date) => {
          const holiday = holidays.find((item) => isSameDay(item.date, date));
          const visibleHoliday = isSameMonth(date, visibleMonth) ? holiday : undefined;
          const dateEvents = reminderEvents.filter((event) => isSameDay(event.date, date));
          const hasBirthday = dateEvents.some((event) => event.kind === 'birthday');
          const hasMonthlyBill = dateEvents.some((event) => event.kind === 'monthly_bill');
          const isWeekend = date.getDay() === 0 || date.getDay() === 6;
          const isTodayDate = isSameDay(date, today);
          const eventNames = dateEvents.map((event) => event.reminder.title);
          return (
            <button
              type="button"
              key={date.toISOString()}
              title={[visibleHoliday?.name, ...eventNames].filter(Boolean).join(' · ')}
              aria-label={`View schedule for ${format(date, 'EEEE, MMMM d, yyyy')}`}
              aria-current={isTodayDate ? 'date' : undefined}
              onClick={() => onSelectDate(date)}
              className={`relative mx-auto flex h-5 w-5 items-center justify-center rounded-full ${
                visibleHoliday
                  ? 'bg-red-500 font-bold text-white'
                  : hasBirthday
                    ? 'bg-pink-500 font-bold text-white'
                  : hasMonthlyBill
                    ? 'bg-yellow-400 font-bold text-yellow-950'
                  : isTodayDate
                    ? 'bg-white font-extrabold text-indigo-950 ring-2 ring-indigo-300'
                  : isSameMonth(date, visibleMonth) && isWeekend
                    ? 'bg-emerald-500/20 font-semibold text-emerald-200'
                  : isSameMonth(date, visibleMonth)
                    ? 'text-slate-200'
                    : 'text-slate-600'
              } transition hover:ring-2 hover:ring-indigo-300`}
            >
              {format(date, 'd')}
              {(hasBirthday || hasMonthlyBill) && (
                <span
                  aria-hidden="true"
                  className={`absolute -bottom-0.5 h-1 w-1 rounded-full ${
                    hasBirthday ? 'left-0 bg-pink-300' : 'left-1/2 -translate-x-1/2 bg-yellow-300'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open office and holiday calendar for ${format(visibleMonth, 'MMMM yyyy')}`}
        className="mt-2 block text-left text-[10px] font-semibold text-indigo-200 hover:text-white"
      >
        View full calendar →
      </button>
    </div>
  );
};

interface ReminderEventListProps {
  title: string;
  events: Array<{ id: string; title: string; date: Date }>;
  kind: 'monthly_bill' | 'birthday';
}

const ReminderEventList: React.FC<ReminderEventListProps> = ({ title, events, kind }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
      {title}
      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {events.length}
      </span>
    </h2>
    {events.length > 0 ? (
      <ul className="space-y-2">
        {events.map(({ id, title: eventTitle, date }) => (
          <li
            key={`${id}-${date.toISOString()}`}
            className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
              kind === 'birthday'
                ? 'border-pink-200 bg-pink-50 dark:border-pink-950 dark:bg-pink-950/30'
                : 'border-yellow-200 bg-yellow-50 dark:border-yellow-950 dark:bg-yellow-950/30'
            }`}
          >
            <span
              className={`truncate text-xs font-semibold ${
                kind === 'birthday'
                  ? 'text-pink-800 dark:text-pink-200'
                  : 'text-yellow-900 dark:text-yellow-200'
              }`}
            >
              {eventTitle}
            </span>
            <span className="whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-300">
              {format(date, 'EEE, MMM d')}
            </span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        No {kind === 'birthday' ? 'birthdays' : 'bill reminders'} this month.
      </p>
    )}
  </section>
);

interface GovernmentHolidayCalendarProps {
  onBack: () => void;
  onSelectDate: (date: Date) => void;
  reminders: Reminder[];
  sharedBirthdays?: PublicBirthday[];
  employeeView?: boolean;
}

export const GovernmentHolidayCalendar: React.FC<GovernmentHolidayCalendarProps> = ({
  onBack,
  onSelectDate,
  reminders,
  sharedBirthdays = [],
  employeeView = false,
}) => {
  const today = useTodayDate();
  const [visibleMonth, setVisibleMonth] = useState(() => new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1
  ));
  const year = visibleMonth.getFullYear();
  const holidays = getGovernmentHolidays(year);
  const calendarDays = getCalendarDays(visibleMonth);
  const reminderEvents = getReminderCalendarEvents(reminders, calendarDays).map((event) => ({
    id: event.reminder.id,
    title: event.reminder.title,
    date: event.date,
    kind: event.kind,
    label: event.label,
  }));
  const publicBirthdayEvents = sharedBirthdays
    .filter((birthday) => birthday.month === visibleMonth.getMonth() + 1)
    .map((birthday) => ({
      id: birthday.id,
      title: birthday.title,
      date: new Date(
        year,
        birthday.month - 1,
        Math.min(birthday.day, getDaysInMonth(visibleMonth))
      ),
      kind: 'birthday' as const,
      label: birthday.title,
    }));
  const calendarEvents = [...reminderEvents, ...publicBirthdayEvents];
  const monthCalendarEvents = calendarEvents.filter((event) =>
    isSameMonth(event.date, visibleMonth)
  );
  const weekdayHolidays = holidays.filter((holiday) => !holiday.isWeekend);
  const weekendHolidays = holidays.filter((holiday) => holiday.isWeekend);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </button>
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Office & Holiday Calendar
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {employeeView
              ? 'Holidays, weekends, and birthdays are marked by color.'
              : 'Holidays, monthly bill reminders, and birthdays are marked by color.'}
          </p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Monthly View
              </p>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {format(visibleMonth, 'MMMM yyyy')}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setVisibleMonth((month) => subMonths(month, 1))}
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setVisibleMonth((month) => addMonths(month, 1))}
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wide">
            <span className="col-span-5 rounded-t-lg bg-slate-100 py-2 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Weekdays
            </span>
            <span className="col-span-2 rounded-t-lg bg-emerald-100 py-2 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
              Weekends
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1 py-1 text-center text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <span key={day} className="py-1">{day}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((date) => {
              const holiday = holidays.find((item) => isSameDay(item.date, date));
              const dateEvents = calendarEvents.filter((event) =>
                isSameDay(event.date, date)
              );
              const birthdays = dateEvents.filter((event) => event.kind === 'birthday');
              const monthlyBills = dateEvents.filter((event) => event.kind === 'monthly_bill');
              const inMonth = isSameMonth(date, visibleMonth);
              const isTodayDate = isSameDay(date, today);
              const isWeekend = date.getDay() === 0 || date.getDay() === 6;
              const eventNames = dateEvents.map((event) => event.title);
              const cellTitle = [
                isTodayDate ? 'Today' : '',
                isWeekend ? 'Weekend' : '',
                holiday?.name || '',
                ...eventNames,
                format(date, 'EEEE, MMMM d'),
              ].filter(Boolean).join(' — ');

              return (
                <button
                  type="button"
                  key={date.toISOString()}
                  title={cellTitle}
                  aria-label={`View schedule for ${format(date, 'EEEE, MMMM d, yyyy')}`}
                  aria-current={isTodayDate ? 'date' : undefined}
                  onClick={() => onSelectDate(date)}
                  className={`flex min-h-12 flex-col items-center justify-center rounded-lg border p-1 text-xs sm:min-h-16 sm:text-sm ${
                    holiday
                      ? `border-red-300 bg-red-100 font-bold text-red-800 dark:border-red-900 dark:bg-red-950/70 dark:text-red-200 ${
                          isTodayDate ? 'ring-2 ring-white ring-offset-1 ring-offset-red-500 shadow-md' : ''
                        }`
                      : birthdays.length > 0
                        ? `border-pink-300 bg-pink-100 font-bold text-pink-900 dark:border-pink-800 dark:bg-pink-950/70 dark:text-pink-200 ${
                            isTodayDate ? 'ring-2 ring-indigo-500 shadow-md' : ''
                          }`
                      : monthlyBills.length > 0
                        ? `border-yellow-300 bg-yellow-100 font-bold text-yellow-950 dark:border-yellow-800 dark:bg-yellow-950/70 dark:text-yellow-200 ${
                            isTodayDate ? 'ring-2 ring-indigo-500 shadow-md' : ''
                          }`
                      : isTodayDate
                        ? 'border-white bg-white font-extrabold text-indigo-950 shadow-lg ring-2 ring-indigo-500 dark:border-white dark:bg-white dark:text-indigo-950'
                      : isWeekend
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : 'border-slate-100 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                  } ${inMonth ? '' : 'opacity-40'} transition hover:ring-2 hover:ring-indigo-400`}
                >
                  <span>{format(date, 'd')}</span>
                  {isTodayDate && (
                    <span className="mt-0.5 hidden max-w-full truncate text-[8px] font-bold uppercase sm:block">
                      Today
                    </span>
                  )}
                  {!isTodayDate && holiday && (
                    <span className="mt-0.5 hidden max-w-full truncate text-[8px] font-semibold sm:block">
                      {holiday.shortName}
                    </span>
                  )}
                  {!isTodayDate && isWeekend && !holiday && (
                    <span className="mt-0.5 hidden max-w-full truncate text-[8px] font-semibold sm:block">
                      Weekend
                    </span>
                  )}
                  {dateEvents.length > 0 && (
                    <span className="mt-1 flex max-w-full flex-wrap justify-center gap-x-1 gap-y-0.5">
                      {dateEvents.map((event) => (
                        <span
                          key={event.id}
                          className={`text-[7px] font-semibold leading-tight sm:text-[8px] ${
                            event.kind === 'birthday'
                              ? 'text-pink-700 dark:text-pink-300'
                              : 'text-yellow-800 dark:text-yellow-300'
                          }`}
                        >
                          {event.label}
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-200 pt-4 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-white ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700" />
              Weekday
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-emerald-400 dark:bg-emerald-700" />
              Weekend
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-red-500" />
              Government holiday
            </span>
            {!employeeView && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm bg-yellow-400" />
                Monthly bill
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-pink-500" />
              Birthday
            </span>
          </div>
        </section>

        <aside className="space-y-4">
          <HolidayList
            title="Weekday Holidays"
            holidays={weekdayHolidays}
          />
          <HolidayList
            title="Weekend Holidays"
            holidays={weekendHolidays}
            weekend
          />
          {!employeeView && (
            <ReminderEventList
              title="Monthly Bill Reminders"
              events={monthCalendarEvents
                .filter((event) => event.kind === 'monthly_bill')
                .map(({ id, title, date }) => ({ id, title, date }))}
              kind="monthly_bill"
            />
          )}
          <ReminderEventList
            title="Birthdays"
            events={monthCalendarEvents
              .filter((event) => event.kind === 'birthday')
              .map(({ id, title, date }) => ({ id, title, date }))}
            kind="birthday"
          />
        </aside>
      </div>
    </div>
  );

};

interface HolidayListProps {
  title: string;
  holidays: ReturnType<typeof getGovernmentHolidays>;
  weekend?: boolean;
}

const HolidayList: React.FC<HolidayListProps> = ({ title, holidays, weekend = false }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
      {title}
      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {holidays.length}
      </span>
    </h2>
    {holidays.length > 0 ? (
      <ul className="space-y-2">
        {holidays.map((holiday) => (
          <li
            key={`${holiday.month}-${holiday.day}`}
            className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
              weekend
                ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-950 dark:bg-emerald-950/30'
                : 'border-red-100 bg-red-50 dark:border-red-950 dark:bg-red-950/30'
            }`}
          >
            <span className="text-xs font-semibold text-red-800 dark:text-red-200">
              {holiday.name}
            </span>
            <span className="whitespace-nowrap text-[11px] text-red-700 dark:text-red-300">
              {format(holiday.date, 'EEE, MMM d')}
            </span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        No holidays in this category for the selected year.
      </p>
    )}
  </section>
);
