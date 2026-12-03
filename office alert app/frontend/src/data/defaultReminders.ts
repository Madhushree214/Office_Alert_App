/**
 * Pre-Configured Office Reminder Templates & Seeder
 * One-click initializers for standard enterprise and office operational workflows.
 */

import { writeBatch, doc, collection } from 'firebase/firestore';
import { db } from '../services/firebase';
import { Reminder } from '../types/reminder';
import {
  calculateNextDaily,
  calculateNextWeekly,
  calculateNextMonthly,
} from '../services/recurrenceEngine';
import { subMinutes, setHours, setMinutes, setSeconds, setMilliseconds } from 'date-fns';

/**
 * Helper to construct a base time on today's date
 */
function createTodayTime(hours: number, minutes: number): Date {
  let d = new Date();
  d = setHours(d, hours);
  d = setMinutes(d, minutes);
  d = setSeconds(d, 0);
  d = setMilliseconds(d, 0);
  return d;
}

/**
 * Factory for customizable monthly birthday reminders
 */
export function createBirthdayReminderTemplate(
  userId: string,
  deviceId: string = 'init_seed',
  employeeName: string = 'Office Contact',
  dayOfMonth: number = 15,
  leadAlertMinutes: number = 1440 // 1 day lead alert by default
): Reminder {
  const baseTime = createTodayTime(9, 0); // 9:00 AM
  const scheduledDate = calculateNextMonthly(baseTime, 1, dayOfMonth, false, new Date());
  const triggerDate = subMinutes(scheduledDate, leadAlertMinutes);
  const nowIso = new Date().toISOString();
  const id = `tpl_bday_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  return {
    id,
    userId,
    title: `Birthday Celebration: ${employeeName}`,
    description: `Wish ${employeeName} a happy birthday! Plan a greeting and celebration.`,
    category: 'birthday',
    priority: 'low',
    status: 'pending',
    scheduledAt: scheduledDate.toISOString(),
    nextTriggerAt: triggerDate.toISOString(),
    leadAlertMinutes,
    isRecurring: true,
    recurrence: {
      frequency: 'monthly',
      interval: 1,
      dayOfMonth,
      preferLastWorkingDay: false,
    },
    notificationConfig: {
      soundEnabled: true,
      soundName: 'gentle_chime',
      vibrate: true,
      sticky: false,
      autoDismissTimeoutSec: 60,
    },
    createdAt: nowIso,
    updatedAt: nowIso,
    createdByDeviceId: deviceId,
    lastUpdatedByDeviceId: deviceId,
    version: 1,
    isDeleted: false,
  };
}

/**
 * Returns the exact pre-configured office reminder templates
 */
export function getDefaultOfficeReminders(
  userId: string,
  deviceId: string = 'init_seed'
): Reminder[] {
  const now = new Date();
  const nowIso = now.toISOString();

  // Helper to build reminder object
  const buildItem = (
    idSuffix: string,
    title: string,
    description: string,
    category: Reminder['category'],
    priority: Reminder['priority'],
    scheduledDate: Date,
    leadAlertMinutes: number,
    recurrence: Reminder['recurrence'],
    sticky: boolean = false
  ): Reminder => {
    const triggerDate = subMinutes(scheduledDate, leadAlertMinutes);
    return {
      id: `seed_${idSuffix}_${userId.slice(0, 5)}`,
      userId,
      title,
      description,
      category,
      priority,
      status: 'pending',
      scheduledAt: scheduledDate.toISOString(),
      nextTriggerAt: triggerDate.toISOString(),
      leadAlertMinutes,
      isRecurring: true,
      recurrence,
      notificationConfig: {
        soundEnabled: true,
        soundName: priority === 'urgent'
          ? 'urgent_double_ring'
          : priority === 'high'
            ? 'alert_loud'
            : 'bell_chime',
        vibrate: true,
        sticky,
        autoDismissTimeoutSec: sticky ? undefined : 45,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
      createdByDeviceId: deviceId,
      lastUpdatedByDeviceId: deviceId,
      version: 1,
      isDeleted: false,
    };
  };

  // 1. Daily: Daily Stand-up Call (Mon–Fri, 10:00 AM, Medium Priority, 15-min lead alert)
  const standupDate = calculateNextDaily(createTodayTime(10, 0), 1, true, now);
  const standup = buildItem(
    'standup',
    'Daily Stand-up Call',
    'Review priorities, blockers, and goals for the day.',
    'standup',
    'medium',
    standupDate,
    15, // 15-min lead
    { frequency: 'daily', interval: 1, skipWeekends: true }
  );

  // 2. Daily: Server Turn ON – Every Morning (Mon–Fri, 8:30 AM, High Priority, 10-min lead alert)
  const serverOnDate = calculateNextDaily(createTodayTime(8, 30), 1, true, now);
  const serverOn = buildItem(
    'server_on',
    'Server Turn ON – Every Morning',
    'Power up on-premise development servers, test rigs, and staging instances.',
    'server',
    'high',
    serverOnDate,
    10, // 10-min lead
    { frequency: 'daily', interval: 1, skipWeekends: true },
    true // Sticky desktop notification
  );

  // 3. Daily: Server Turn OFF – Every Evening (Mon–Fri, 7:30 PM, High Priority, 10-min lead alert)
  const serverOffDate = calculateNextDaily(createTodayTime(19, 30), 1, true, now);
  const serverOff = buildItem(
    'server_off',
    'Server Turn OFF – Every Evening',
    'Safely shutdown staging environments and idle development clusters to reduce power and cost.',
    'server',
    'high',
    serverOffDate,
    10, // 10-min lead
    { frequency: 'daily', interval: 1, skipWeekends: true },
    true // Sticky desktop notification
  );

  // 4. Weekly: Weekly Status Report Submission (Every Friday, 4:00 PM, Medium Priority, 1-hour lead alert)
  // Day 5 = Friday
  const reportDate = calculateNextWeekly(createTodayTime(16, 0), 1, [5], now);
  const weeklyReport = buildItem(
    'weekly_report',
    'Weekly Status Report Submission',
    'Compile deliverables, KPI updates, and submit the weekly progress report to management.',
    'reporting',
    'medium',
    reportDate,
    60, // 1-hour lead
    { frequency: 'weekly', interval: 1, daysOfWeek: [5] }
  );

  // 5. Monthly: Internet Bill Payment (exactly the 5th of every month)
  // 3 days = 3 * 24 * 60 = 4320 mins
  const internetBillDate = calculateNextMonthly(createTodayTime(11, 0), 1, 5, false, now);
  const internetBill = buildItem(
    'internet_bill',
    'Internet Bill Payment',
    'Verify enterprise broadband invoice and initiate accounts payable clearance.',
    'bills',
    'medium',
    internetBillDate,
    4320, // 3-day lead alert
    { frequency: 'monthly', interval: 1, dayOfMonth: 5, preferLastWorkingDay: false }
  );

  // 6. Monthly: Electricity Bill Payment (5th of every month, 11:00 AM, Medium Priority, 3-day lead alert)
  const elecBillDate = calculateNextMonthly(createTodayTime(11, 0), 1, 5, false, now);
  const elecBill = buildItem(
    'electricity_bill',
    'Electricity Bill Payment',
    'Review facility utility statement and complete payment before grace period expiration.',
    'bills',
    'medium',
    elecBillDate,
    4320, // 3-day lead alert
    { frequency: 'monthly', interval: 1, dayOfMonth: 5, preferLastWorkingDay: false }
  );

  // 7. Monthly: Office Rent Bill (5th of every month, 11:00 AM, Medium Priority, 3-day lead alert)
  const officeRentDate = calculateNextMonthly(createTodayTime(11, 0), 1, 5, false, now);
  const officeRent = buildItem(
    'office_rent',
    'Office Rent Bill',
    'Pay the office rent on the 5th of every month.',
    'bills',
    'medium',
    officeRentDate,
    4320,
    { frequency: 'monthly', interval: 1, dayOfMonth: 5, preferLastWorkingDay: false }
  );

  // 8. Monthly: Employee Salary Processing / Payment (5th of every month, 10:00 AM, High Priority, 2-day lead alert)
  // 2 days = 2 * 24 * 60 = 2880 mins
  const payrollDate = calculateNextMonthly(createTodayTime(10, 0), 1, 5, false, now);
  const salaryPayment = buildItem(
    'salary_processing',
    'Employee Salary Processing / Payment',
    'Finalize timesheets, verify reimbursement claims, and release corporate payroll batch.',
    'bills',
    'high',
    payrollDate,
    2880, // 2-day lead alert
    { frequency: 'monthly', interval: 1, dayOfMonth: 5, preferLastWorkingDay: false },
    true // Sticky
  );

  // 9. Monthly: Birthday Reminder template (Monthly recurring template with customizable name/date)
  const birthdayTemplate = createBirthdayReminderTemplate(
    userId,
    deviceId,
    'Office Contact',
    15,
    1440 // 1-day lead
  );

  return [
    standup,
    serverOn,
    serverOff,
    weeklyReport,
    internetBill,
    elecBill,
    officeRent,
    salaryPayment,
    birthdayTemplate,
  ];
}

/**
 * One-Click Seed Initializer
 * Performs an atomic batch write to initialize default office reminders in Firestore for the given user.
 */
export async function seedDefaultOfficeReminders(
  userId: string,
  deviceId: string = 'desktop_initial_setup'
): Promise<{ count: number; seededReminders: Reminder[] }> {
  if (!userId) {
    throw new Error('User ID is required to seed office reminders.');
  }

  const reminders = getDefaultOfficeReminders(userId, deviceId);
  const batch = writeBatch(db);

  for (const reminder of reminders) {
    const reminderRef = doc(db, 'users', userId, 'reminders', reminder.id);
    batch.set(reminderRef, reminder, { merge: true });
  }

  await batch.commit();

  return {
    count: reminders.length,
    seededReminders: reminders,
  };
}
