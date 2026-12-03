const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const DELIVERY_WINDOW_MS = 2 * MINUTE_MS;

function getDueEmailTypes(scheduledAt, now = new Date()) {
  const scheduledTime = new Date(scheduledAt).getTime();
  const nowTime = now.getTime();
  if (!Number.isFinite(scheduledTime)) return [];

  const events = [
    { type: 'day_before', eventTime: scheduledTime - DAY_MS },
    { type: 'scheduled', eventTime: scheduledTime },
  ];

  return events
    .filter(({ eventTime }) => {
      const age = nowTime - eventTime;
      return age >= 0 && age < DELIVERY_WINDOW_MS;
    })
    .map(({ type }) => type);
}

function getScheduledAtWindow(now, offsetMs) {
  const end = now.getTime() + offsetMs;
  return {
    start: new Date(end - DELIVERY_WINDOW_MS).toISOString(),
    end: new Date(end).toISOString(),
  };
}

module.exports = {
  DAY_MS,
  DELIVERY_WINDOW_MS,
  getDueEmailTypes,
  getScheduledAtWindow,
};
