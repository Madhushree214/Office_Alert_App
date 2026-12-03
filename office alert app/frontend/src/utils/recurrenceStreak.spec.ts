import { describe, expect, it } from 'vitest';
import { RecurrenceRule, Reminder, TaskLog } from '../types/reminder';
import { calculateBestActiveAlertStreak } from './recurrenceStreak';

const weeklyRule: RecurrenceRule = {
  frequency: 'weekly',
  interval: 1,
  daysOfWeek: [5],
};

function createReminder(
  recurrence: RecurrenceRule,
  nextTriggerAt: string
): Reminder {
  return {
    id: 'weekly-report',
    userId: 'user-1',
    title: 'Weekly report',
    category: 'reporting',
    priority: 'medium',
    status: 'pending',
    scheduledAt: nextTriggerAt,
    nextTriggerAt,
    isRecurring: true,
    recurrence,
    notificationConfig: { soundEnabled: true, vibrate: true, sticky: false },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdByDeviceId: 'device-1',
    lastUpdatedByDeviceId: 'device-1',
    version: 1,
    isDeleted: false,
  };
}

function createCompletionLog(performedAt: string): TaskLog {
  return {
    id: performedAt,
    userId: 'user-1',
    reminderId: 'weekly-report',
    reminderTitle: 'Weekly report',
    action: 'completed',
    performedAt,
    deviceId: 'device-1',
    platform: 'web',
    metadata: {
      scheduledAt: performedAt,
      recurrence: weeklyRule,
    },
  };
}

describe('calculateBestActiveAlertStreak', () => {
  it('counts one occurrence per week for a weekly one-day alert', () => {
    const reminder = createReminder(weeklyRule, '2026-11-27T16:00:00');
    const logs = [
      createCompletionLog('2026-11-06T16:00:00'),
      createCompletionLog('2026-11-13T16:00:00'),
      createCompletionLog('2026-11-20T16:00:00'),
    ];

    expect(
      calculateBestActiveAlertStreak(
        [reminder],
        logs,
        new Date('2026-11-23T12:00:00')
      )
    ).toEqual({ count: 3, unit: 'Week' });
  });

  it('resets the weekly streak when a scheduled week is missed', () => {
    const reminder = createReminder(weeklyRule, '2026-11-27T16:00:00');
    const logs = [
      createCompletionLog('2026-11-06T16:00:00'),
      createCompletionLog('2026-11-20T16:00:00'),
    ];

    expect(
      calculateBestActiveAlertStreak(
        [reminder],
        logs,
        new Date('2026-11-23T12:00:00')
      )
    ).toEqual({ count: 1, unit: 'Week' });
  });

  it('keeps the previous weekly streak active until the next due day', () => {
    const reminder = createReminder(weeklyRule, '2026-11-27T16:00:00');
    const logs = [createCompletionLog('2026-11-20T16:00:00')];

    expect(
      calculateBestActiveAlertStreak(
        [reminder],
        logs,
        new Date('2026-11-23T12:00:00')
      )
    ).toEqual({ count: 1, unit: 'Week' });
  });
});
