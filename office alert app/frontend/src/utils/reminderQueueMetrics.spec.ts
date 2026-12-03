import { describe, expect, it } from 'vitest';
import { Reminder } from '../types/reminder';
import { getReminderQueueMetrics } from './reminderQueueMetrics';

function makeReminder(
  id: string,
  overrides: Partial<Reminder> = {}
): Reminder {
  return {
    id,
    userId: 'user',
    title: `Reminder ${id}`,
    category: 'general',
    priority: 'medium',
    status: 'pending',
    scheduledAt: '2026-11-25T10:00:00.000Z',
    leadAlertMinutes: 0,
    leadAlertOffsets: [0],
    isRecurring: false,
    recurrence: null,
    notificationConfig: {
      soundEnabled: true,
      vibrate: true,
      sticky: false,
    },
    createdAt: '2026-11-25T09:00:00.000Z',
    updatedAt: '2026-11-25T09:00:00.000Z',
    createdByDeviceId: 'device',
    lastUpdatedByDeviceId: 'device',
    version: 1,
    isDeleted: false,
    ...overrides,
  };
}

describe('reminder queue metrics', () => {
  it('distinguishes recurring reminders, reminders with early alerts, and the active queue', () => {
    const reminders = Array.from({ length: 10 }, (_, index) =>
      makeReminder(`active-${index}`, {
        isRecurring: index < 4,
        leadAlertMinutes: index < 9 ? 60 : 0,
        leadAlertOffsets: index < 9 ? [60, 15] : [0],
      })
    );
    reminders.push(makeReminder('completed', {
      status: 'completed',
      isRecurring: true,
      leadAlertOffsets: [60],
    }));
    reminders.push(makeReminder('today-only', {
      isRecurring: true,
      recurrence: { frequency: 'today', interval: 1 },
    }));

    expect(getReminderQueueMetrics(reminders)).toEqual({
      pendingQueueCount: 11,
      recurringRuleCount: 4,
      remindersWithLeadAlertsCount: 9,
    });
  });
});
