const { createHash } = require('node:crypto');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { defineSecret } = require('firebase-functions/params');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const nodemailer = require('nodemailer');
const { getDueEmailTypes, getScheduledAtWindow } = require('./emailSchedule');

initializeApp();

const db = getFirestore();
const gmailAppPassword = defineSecret('GMAIL_APP_PASSWORD');
const ADMIN_USER_ID = 'Uy8lG9bKDJfuOPccdlnORf5d8fJ2';
const SENDER_EMAIL = 'gmadhushree214@gmail.com';
const RECIPIENTS = [
  'srinivas.m@skandats.com',
  'gmadhushree214@gmail.com',
];
const TIME_ZONE = 'Asia/Kolkata';
const DELIVERY_WINDOW_MS = 2 * 60 * 1000;
const SENDING_LEASE_MS = 5 * 60 * 1000;

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatScheduledTime(scheduledAt) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: TIME_ZONE,
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(new Date(scheduledAt));
}

function createMessage(reminder, eventType) {
  const title = reminder.title || 'Office reminder';
  const scheduledTime = formatScheduledTime(reminder.scheduledAt);
  const isDayBefore = eventType === 'day_before';
  const subject = isDayBefore
    ? `Reminder tomorrow: ${title}`
    : `Reminder due now: ${title}`;
  const heading = isDayBefore ? 'Reminder for tomorrow' : 'Reminder due now';
  const text = `${heading}\n\n${title}\nScheduled for ${scheduledTime} (${TIME_ZONE}).\n\nSent by Office Alert.`;

  return {
    subject,
    text,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#172033"><h2>${heading}</h2><p><strong>${escapeHtml(title)}</strong></p><p>Scheduled for ${escapeHtml(scheduledTime)} (${TIME_ZONE}).</p><p>Sent by Office Alert.</p></div>`,
  };
}

function getJobId(reminderId, scheduledAt, eventType) {
  return createHash('sha256')
    .update(`${reminderId}|${scheduledAt}|${eventType}`)
    .digest('hex');
}

async function claimEmailJob(jobRef, reminder, eventType, now) {
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(jobRef);
    const job = snapshot.exists ? snapshot.data() : null;
    if (job?.status === 'sent') return false;
    if (
      job?.status === 'sending' &&
      job.leaseUntil instanceof Timestamp &&
      job.leaseUntil.toMillis() > now.getTime()
    ) {
      return false;
    }

    transaction.set(
      jobRef,
      {
        reminderId: reminder.id,
        reminderTitle: reminder.title || 'Office reminder',
        scheduledAt: reminder.scheduledAt,
        eventType,
        status: 'sending',
        attempts: (job?.attempts || 0) + 1,
        leaseUntil: Timestamp.fromMillis(now.getTime() + SENDING_LEASE_MS),
        updatedAt: Timestamp.fromDate(now),
      },
      { merge: true }
    );
    return true;
  });
}

async function sendReminderEmail(transport, reminder, eventType, now) {
  const jobId = getJobId(reminder.id, reminder.scheduledAt, eventType);
  const jobRef = db
    .collection('users')
    .doc(ADMIN_USER_ID)
    .collection('email_jobs')
    .doc(jobId);

  if (!(await claimEmailJob(jobRef, reminder, eventType, now))) return false;

  try {
    await transport.sendMail({
      from: `Office Alert <${SENDER_EMAIL}>`,
      to: SENDER_EMAIL,
      bcc: RECIPIENTS.filter((recipient) => recipient !== SENDER_EMAIL),
      ...createMessage(reminder, eventType),
    });
    await jobRef.set(
      {
        status: 'sent',
        sentAt: Timestamp.now(),
        leaseUntil: null,
        updatedAt: Timestamp.now(),
      },
      { merge: true }
    );
    return true;
  } catch (error) {
    await jobRef.set(
      {
        status: 'failed',
        lastError: error instanceof Error ? error.message : String(error),
        leaseUntil: null,
        updatedAt: Timestamp.now(),
      },
      { merge: true }
    );
    throw error;
  }
}

async function getDueReminders(now, offsetMs) {
  const { start, end } = getScheduledAtWindow(now, offsetMs);
  const remindersRef = db
    .collection('users')
    .doc(ADMIN_USER_ID)
    .collection('reminders');

  const snapshot = await remindersRef
    .where('isDeleted', '==', false)
    .where('status', 'in', ['pending', 'snoozed'])
    .where('scheduledAt', '>=', start)
    .where('scheduledAt', '<=', end)
    .get();

  return snapshot.docs.map((reminderDoc) => ({
    ...reminderDoc.data(),
    id: reminderDoc.id,
  }));
}

exports.sendReminderEmails = onSchedule(
  {
    schedule: '* * * * *',
    timeZone: TIME_ZONE,
    maxInstances: 1,
    timeoutSeconds: 120,
    secrets: [gmailAppPassword],
  },
  async () => {
    const now = new Date();
    const reminders = new Map();
    const offsets = [0, 24 * 60 * 60 * 1000];

    for (const offset of offsets) {
      const dueReminders = await getDueReminders(now, offset);
      dueReminders.forEach((reminder) => reminders.set(reminder.id, reminder));
    }

    const password = gmailAppPassword.value().replace(/\s/g, '');
    if (!password) {
      throw new Error('GMAIL_APP_PASSWORD secret is empty.');
    }
    const transport = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: SENDER_EMAIL, pass: password },
    });

    for (const reminder of reminders.values()) {
      const eventTypes = getDueEmailTypes(reminder.scheduledAt, now);
      for (const eventType of eventTypes) {
        try {
          await sendReminderEmail(transport, reminder, eventType, now);
        } catch (error) {
          console.error('Reminder email delivery failed.', {
            reminderId: reminder.id,
            eventType,
            error,
          });
        }
      }
    }
  }
);
