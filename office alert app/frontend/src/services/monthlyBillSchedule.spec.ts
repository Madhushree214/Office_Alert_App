import { describe, expect, it } from 'vitest';
import { Reminder } from '../types/reminder';
import { getMonthlyBillScheduleUpdate, isMonthlyBillReminder } from './monthlyBillSchedule';

function makeReminder(overrides: Partial<Reminder> = {}): Reminder {
  return {
    id: 'monthly-bill',
    userId: 'admin',
    title: 'Electricity Bill Payment',
    category: 'bills',
    priority: 'medium',
    status: 'pending',
    scheduledAt: '2026-11-10T05:30:00.000Z',
    leadAlertMinutes: 4320,
    isRecurring: true,
    recurrence: {
      frequency: 'monthly',
      interval: 1,
      dayOfMonth: 10,
      preferLastWorkingDay: true,
    },
    notificationConfig: {
      soundEnabled: true,
      vibrate: true,
      sticky: false,
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdByDeviceId: 'device',
    lastUpdatedByDeviceId: 'device',
    version: 1,
    isDeleted: false,
    ...overrides,
  };
}

describe('monthly bill schedule normalization', () => {
  it('moves an incorrectly scheduled bill to the next fifth and keeps its time', () => {
    const update = getMonthlyBillScheduleUpdate(
      makeReminder(),
      new Date('2026-11-30T00:00:00.000Z')
    );

    expect(update?.scheduledAt).toBe('2026-12-05T05:30:00.000Z');
    expect(update?.nextTriggerAt).toBe('2026-12-02T05:30:00.000Z');
    expect(update?.isRecurring).toBe(true);
    expect(update?.status).toBe('pending');
    expect(update?.recurrence).toMatchObject({
      frequency: 'monthly',
      interval: 1,
      dayOfMonth: 5,
      preferLastWorkingDay: false,
      endDate: null,
      occurrencesLimit: null,
    });
  });

  it('leaves a bill already recurring on the exact fifth unchanged', () => {
    expect(
      getMonthlyBillScheduleUpdate(
        makeReminder({
          scheduledAt: '2026-12-05T05:30:00.000Z',
          recurrence: {
            frequency: 'monthly',
            interval: 1,
            dayOfMonth: 5,
            preferLastWorkingDay: false,
            endDate: null,
            occurrencesLimit: null,
          },
        }),
        new Date('2026-11-30T00:00:00.000Z')
      )
    ).toBeNull();
  });

  it('recognizes all four requested bill titles', () => {
    const titles = [
      'Electricity Bill Payment',
      'Internet Bill Payment',
      'Employee Salary Processing / Payment',
      'Office Rent Bill',
    ];
    expect(titles.every((title) => isMonthlyBillReminder(makeReminder({ title })))).toBe(true);
  });
});
