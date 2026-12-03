const test = require('node:test');
const assert = require('node:assert/strict');
const { DAY_MS, getDueEmailTypes, getScheduledAtWindow } = require('./emailSchedule');

test('selects one-day-before and scheduled events only inside the delivery window', () => {
  const scheduledAt = '2026-12-05T04:30:00.000Z';
  const scheduledTime = new Date(scheduledAt);

  assert.deepEqual(
    getDueEmailTypes(scheduledAt, new Date(scheduledTime.getTime() - DAY_MS)),
    ['day_before']
  );
  assert.deepEqual(getDueEmailTypes(scheduledAt, scheduledTime), ['scheduled']);
  assert.deepEqual(
    getDueEmailTypes(scheduledAt, new Date(scheduledTime.getTime() + 2 * 60 * 1000)),
    []
  );
});

test('builds Firestore query bounds that include scheduler delays', () => {
  const now = new Date('2026-11-26T05:30:00.000Z');
  const window = getScheduledAtWindow(now, DAY_MS);

  assert.equal(window.start, '2026-11-27T05:28:00.000Z');
  assert.equal(window.end, '2026-11-27T05:30:00.000Z');
});

test('ignores invalid schedule timestamps', () => {
  assert.deepEqual(getDueEmailTypes('not-a-date'), []);
});
