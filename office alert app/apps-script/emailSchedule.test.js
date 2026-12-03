import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(directory, 'Code.gs'), 'utf8');
const script = {};
vm.runInNewContext(source, script);

test('selects due email events and ignores future events', () => {
  const scheduledAt = '2026-12-05T04:30:00.000Z';
  const scheduledTime = new Date(scheduledAt);
  const dayBeforeTime = new Date(scheduledTime.getTime() - 24 * 60 * 60 * 1000);

  assert.deepEqual(
    Array.from(
      script.getDueEmailEvents(
        scheduledAt,
        '',
        new Date(dayBeforeTime.getTime() - 1)
      ),
      (event) => [event.type, event.dueAt]
    ),
    []
  );
  assert.deepEqual(
    Array.from(
      script.getDueEmailEvents(scheduledAt, '', dayBeforeTime),
      (event) => [event.type, event.dueAt]
    ),
    [['day_before', scheduledAt]]
  );
  assert.deepEqual(
    Array.from(
      script.getDueEmailEvents(scheduledAt, '', scheduledTime),
      (event) => [event.type, event.dueAt]
    ),
    [
      ['day_before', scheduledAt],
      ['scheduled', scheduledAt],
    ]
  );
});

test('catches up the day-before email after its planned time has passed', () => {
  const scheduledAt = '2026-12-05T04:30:00.000Z';
  const scheduledTime = new Date(scheduledAt);
  const delayedNow = new Date(scheduledTime.getTime() - 20 * 60 * 60 * 1000);

  assert.deepEqual(
    Array.from(
      script.getDueEmailEvents(scheduledAt, '', delayedNow),
      (event) => [event.type, event.dueAt]
    ),
    [['day_before', scheduledAt]]
  );
});

test('catches up unsent events even when they are days late', () => {
  const scheduledAt = '2026-12-05T04:30:00.000Z';
  const severalDaysLater = new Date('2026-12-10T12:00:00.000Z');

  assert.deepEqual(
    Array.from(
      script.getDueEmailEvents(scheduledAt, '', severalDaysLater),
      (event) => [event.type, event.dueAt]
    ),
    [
      ['day_before', scheduledAt],
      ['scheduled', scheduledAt],
    ]
  );
});

test('uses snoozedUntil for the due-time email but keeps day-before email on scheduledAt', () => {
  const scheduledAt = '2026-12-05T04:30:00.000Z';
  const snoozedUntil = '2026-12-05T05:30:00.000Z';
  const snoozeTime = new Date(snoozedUntil);

  assert.deepEqual(
    Array.from(
      script.getDueEmailEvents(
        scheduledAt,
        snoozedUntil,
        new Date(snoozeTime.getTime() + 5 * 60 * 1000)
      ),
      (event) => [event.type, event.dueAt]
    ),
    [
      ['day_before', scheduledAt],
      ['scheduled', snoozedUntil],
    ]
  );
});

test('ignores invalid reminder times', () => {
  assert.deepEqual(
    Array.from(script.getDueEmailEvents('not-a-date', '', new Date())),
    []
  );
});

test('password reminder is due after 90 days and repeats weekly', () => {
  const changedAt = new Date('2026-01-01T12:00:00.000Z');
  const firstReminderAt = new Date(changedAt.getTime() + 90 * 24 * 60 * 60 * 1000);
  const weeklyReminderAt = new Date(firstReminderAt.getTime() + 7 * 24 * 60 * 60 * 1000);

  assert.equal(
    script.isPasswordReminderDue_(
      changedAt.toISOString(),
      null,
      new Date(firstReminderAt.getTime() - 1)
    ),
    false
  );
  assert.equal(
    script.isPasswordReminderDue_(
      changedAt.toISOString(),
      null,
      firstReminderAt
    ),
    true
  );
  assert.equal(
    script.isPasswordReminderDue_(
      changedAt.toISOString(),
      firstReminderAt.toISOString(),
      new Date(weeklyReminderAt.getTime() - 1)
    ),
    false
  );
  assert.equal(
    script.isPasswordReminderDue_(
      changedAt.toISOString(),
      firstReminderAt.toISOString(),
      weeklyReminderAt
    ),
    true
  );
});

test('only sends password-change confirmations for explicitly pending changes', () => {
  assert.equal(
    script.isPasswordChangedEmailPending_({ booleanValue: true }),
    true
  );
  assert.equal(
    script.isPasswordChangedEmailPending_({ booleanValue: false }),
    false
  );
  assert.equal(script.isPasswordChangedEmailPending_(undefined), false);
});

test('routes pending leave requests to admins and review decisions to the employee', () => {
  const request = {
    id: 'leave-123',
    employeeEmail: 'employee@example.com',
    employeeName: 'Employee',
    leaveType: 'casual',
    startDate: '2026-12-10',
    endDate: '2026-12-11',
    halfDay: false,
    status: 'pending',
    submittedAt: '2026-12-02T06:00:00.000Z',
    reviewedAt: '',
  };

  assert.deepEqual(
    JSON.parse(JSON.stringify(script.getLeaveEmailEvents_(request))),
    [{
      type: 'submitted',
      recipients: ['gmadhushree57@gmail.com', 'srinivas.m@skandats.com'],
      subject: 'Leave request submitted: Employee',
      heading: 'New Leave Request',
      statusLabel: 'Pending',
    }]
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(script.getLeaveEmailEvents_({
      ...request,
      status: 'Leave Approved',
      reviewedAt: '2026-12-02T06:10:00.000Z',
    }))),
    [
      {
        type: 'submitted',
        recipients: ['gmadhushree57@gmail.com', 'srinivas.m@skandats.com'],
        subject: 'Leave request submitted: Employee',
        heading: 'New Leave Request',
        statusLabel: 'Pending',
      },
      {
        type: 'review_approved',
        recipients: ['employee@example.com'],
        subject: 'Leave request approved',
        heading: 'Leave Request Approved',
        statusLabel: 'Leave Approved',
      },
    ]
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(script.getLeaveEmailEvents_({
      ...request,
      status: 'Rejected',
      reviewedAt: '2026-12-02T06:10:00.000Z',
    }))),
    [
      {
        type: 'submitted',
        recipients: ['gmadhushree57@gmail.com', 'srinivas.m@skandats.com'],
        subject: 'Leave request submitted: Employee',
        heading: 'New Leave Request',
        statusLabel: 'Pending',
      },
      {
        type: 'review_rejected',
        recipients: ['employee@example.com'],
        subject: 'Leave request rejected',
        heading: 'Leave Request Rejected',
        statusLabel: 'Rejected',
      },
    ]
  );
});

test('does not send leave emails for unrelated statuses', () => {
  assert.deepEqual(
    Array.from(script.getLeaveEmailEvents_({
      employeeEmail: 'employee@example.com',
      status: 'cancelled',
    })),
    []
  );
});

test('does not backfill old leave requests but sends later review decisions', () => {
  const request = {
    employeeEmail: 'employee@example.com',
    employeeName: 'Employee',
    status: 'Leave Approved',
    submittedAt: '2026-12-01T06:00:00.000Z',
    reviewedAt: '2026-12-02T06:10:00.000Z',
  };
  const enabledAt = new Date('2026-12-02T06:05:00.000Z').getTime();

  const sendableEvents = script.getLeaveEmailEvents_(request).filter(
    (event) => script.isLeaveEmailEventAfter_(request, event, enabledAt)
  );
  assert.deepEqual(
    Array.from(sendableEvents, (event) => event.type),
    ['review_approved']
  );
});
