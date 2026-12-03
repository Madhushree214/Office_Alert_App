import { describe, expect, it } from 'vitest';
import { buildRecurrenceRule } from './recurrenceRules';

describe('buildRecurrenceRule', () => {
  it('creates a one-time today rule without recurring options', () => {
    expect(buildRecurrenceRule('today', options)).toEqual({
      frequency: 'today',
      interval: 1,
    });
  });

  const options = {
    skipWeekends: true,
    daysOfWeek: [1, 3, 5] as Array<0 | 1 | 2 | 3 | 4 | 5 | 6>,
    dayOfMonth: 15,
    preferLastWorkingDay: true,
  };

  it('only includes daily recurrence fields', () => {
    expect(buildRecurrenceRule('daily', options)).toEqual({
      frequency: 'daily',
      interval: 1,
      skipWeekends: true,
    });
  });

  it('only includes weekly recurrence fields', () => {
    expect(buildRecurrenceRule('weekly', options)).toEqual({
      frequency: 'weekly',
      interval: 1,
      daysOfWeek: [1, 3, 5],
    });
  });

  it('only includes monthly recurrence fields', () => {
    expect(buildRecurrenceRule('monthly', options)).toEqual({
      frequency: 'monthly',
      interval: 1,
      dayOfMonth: 15,
      preferLastWorkingDay: true,
    });
  });

  it('creates a yearly recurrence using the selected reminder date', () => {
    expect(buildRecurrenceRule('yearly', options)).toEqual({
      frequency: 'yearly',
      interval: 1,
    });
  });
});
