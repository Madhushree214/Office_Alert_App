import { isSameDay, parseISO, subDays } from 'date-fns';

export type HistoryRange = 'all' | 'month' | 'today';

export function isDateInHistoryRange(
  date: string,
  range: HistoryRange,
  referenceDate: Date = new Date()
): boolean {
  if (range === 'all') return true;

  const parsedDate = parseISO(date);
  if (range === 'today') return isSameDay(parsedDate, referenceDate);

  const cutoff = subDays(referenceDate, 30);
  return parsedDate >= cutoff && parsedDate <= referenceDate;
}
