import { eachDayOfInterval, endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns';

const FIXED_GOVERNMENT_HOLIDAYS = [
  { month: 1, day: 26, name: 'Republic Day', shortName: 'Republic Day' },
  { month: 3, day: 26, name: 'Good Friday', shortName: 'Good Friday' },
  { month: 4, day: 7, name: 'Ugadi', shortName: 'Ugadi' },
  {
    month: 5,
    day: 17,
    name: 'Bakrid (tentative, subject to moon sighting)',
    shortName: 'Bakrid',
  },
  { month: 9, day: 4, name: 'Ganesh Chaturthi', shortName: 'Ganesh Chaturthi' },
  { month: 10, day: 2, name: 'Mahatma Gandhi Jayanti', shortName: 'Gandhi Jayanti' },
  { month: 10, day: 9, name: 'Dussehra', shortName: 'Dussehra' },
  { month: 10, day: 29, name: 'Diwali/Deepavali', shortName: 'Diwali' },
  { month: 12, day: 25, name: 'Christmas', shortName: 'Christmas' },
] as const;

export interface GovernmentHoliday {
  month: number;
  day: number;
  name: string;
  shortName: string;
  date: Date;
  isWeekend: boolean;
}

export function getGovernmentHolidays(year: number): GovernmentHoliday[] {
  return FIXED_GOVERNMENT_HOLIDAYS.map((holiday) => {
    const date = new Date(year, holiday.month - 1, holiday.day);
    const dayOfWeek = date.getDay();

    return {
      ...holiday,
      date,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    };
  });
}

export function getCalendarDays(month: Date): Date[] {
  const firstDay = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const lastDay = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });

  return eachDayOfInterval({ start: firstDay, end: lastDay });
}
