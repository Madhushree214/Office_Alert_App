import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';
import { getGovernmentHolidays } from './governmentHolidays';

describe('government holiday calendar', () => {
  it('uses the supplied month/day holidays and classifies their 2021 weekdays', () => {
    const holidays = getGovernmentHolidays(2021);

    expect(holidays.map(({ month, day, date }) => [
      month,
      day,
      format(date, 'EEEE'),
      holidays.find((holiday) => holiday.month === month && holiday.day === day)?.name,
    ])).toEqual([
      [1, 26, 'Tuesday', 'Republic Day'],
      [3, 26, 'Friday', 'Good Friday'],
      [4, 7, 'Wednesday', 'Ugadi'],
      [5, 17, 'Monday', 'Bakrid (tentative, subject to moon sighting)'],
      [9, 4, 'Saturday', 'Ganesh Chaturthi'],
      [10, 2, 'Saturday', 'Mahatma Gandhi Jayanti'],
      [10, 9, 'Saturday', 'Dussehra'],
      [10, 29, 'Friday', 'Diwali/Deepavali'],
      [12, 25, 'Saturday', 'Christmas'],
    ]);

    expect(holidays.find((holiday) => holiday.name === 'Republic Day')?.isWeekend).toBe(false);
    expect(holidays.find((holiday) => holiday.month === 9)?.isWeekend).toBe(true);
  });

  it('keeps holidays on the same month/day while weekday classification changes annually', () => {
    const republicDay = getGovernmentHolidays(2026)[0];

    expect(format(republicDay.date, 'yyyy-MM-dd')).toBe('2026-01-26');
    expect(format(republicDay.date, 'EEEE')).toBe('Monday');
  });
});
