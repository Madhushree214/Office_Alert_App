const CONFIG = {
  projectId: 'office-alert-208dc',
  adminUserId: 'Uy8lG9bKDJfuOPccdlnORf5d8fJ2',
  senderEmail: 'gmadhushree214@gmail.com',
  recipients: [
    'srinivas.m@skandats.com',
    'gmadhushree214@gmail.com',
  ],
  leaveAdminRecipients: [
    'gmadhushree57@gmail.com',
    'srinivas.m@skandats.com',
  ],
  timeZone: 'Asia/Kolkata',
};

const DAY_MS = 24 * 60 * 60 * 1000;
const PASSWORD_REMINDER_DELAY_MS = 90 * DAY_MS;
const PASSWORD_REMINDER_REPEAT_MS = 7 * DAY_MS;
const DELIVERY_WINDOW_MS = 5 * 60 * 1000;
const CATCH_UP_INTERVAL_MS = 6 * 60 * 60 * 1000;
const SENDING_LEASE_MS = 10 * 60 * 1000;

function installReminderEmailTrigger() {
  ScriptApp.getProjectTriggers()
    .filter((trigger) => trigger.getHandlerFunction() === 'sendReminderEmails')
    .forEach((trigger) => ScriptApp.deleteTrigger(trigger));

  ScriptApp.newTrigger('sendReminderEmails')
    .timeBased()
    .everyMinutes(1)
    .create();
}

function sendReminderEmails() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return;

  try {
    const now = new Date();
    const remindersById = new Map(
      listDueReminders_(now).map((reminder) => [reminder.id, reminder])
    );
    const scriptProperties = PropertiesService.getScriptProperties();
    const lastCatchUpAt = Number(
      scriptProperties.getProperty('lastReminderEmailCatchUpAt') || 0
    );
    const shouldCatchUp = now.getTime() - lastCatchUpAt >= CATCH_UP_INTERVAL_MS;
    if (shouldCatchUp) {
      listReminders().forEach((reminder) => remindersById.set(reminder.id, reminder));
      scriptProperties.setProperty(
        'lastReminderEmailCatchUpAt',
        String(now.getTime())
      );
    }

    const reminders = Array.from(remindersById.values());
    let emailsSent = 0;
    let eventsChecked = 0;

    reminders.forEach((reminder) => {
      if (
        reminder.isDeleted !== false ||
        !['pending', 'snoozed'].includes(reminder.status) ||
        typeof reminder.scheduledAt !== 'string'
      ) {
        return;
      }

      const snoozedUntil =
        reminder.status === 'snoozed' ? reminder.snoozedUntil : '';
      const events = getDueEmailEvents(
        reminder.scheduledAt,
        snoozedUntil,
        now,
        shouldCatchUp
      );
      eventsChecked += events.length;
      events.forEach(({ type, dueAt }) => {
        try {
          if (sendReminderEmail(reminder, type, dueAt, now)) emailsSent += 1;
        } catch (error) {
          console.error('Reminder email delivery failed.', {
            reminderId: reminder.id,
            eventType: type,
            error: String(error),
          });
        }
      });
    });
    const messagesSent = sendQueuedMessages_(now);
    let leaveEmailsSent = 0;
    try {
      leaveEmailsSent = sendLeaveRequestEmails_(now);
    } catch (error) {
      console.error('Leave request email scan failed.', String(error));
    }
    let passwordChangeEmailsSent = 0;
    try {
      passwordChangeEmailsSent = sendPasswordChangeReminderEmails_(now);
    } catch (error) {
      console.error('Password change reminder scan failed.', String(error));
    }
    console.info('Reminder email scan completed.', {
      remindersChecked: reminders.length,
      eventsChecked,
      emailsSent,
      messagesSent,
      leaveEmailsSent,
      passwordChangeEmailsSent,
    });
  } finally {
    lock.releaseLock();
  }
}

function sendPasswordChangeReminderEmails_(now) {
  const documentsUrl = getDocumentsUrl_('').replace(/\/$/, '');
  const results = firestoreRequest_('post', `${documentsUrl}:runQuery`, {
    structuredQuery: {
      from: [{ collectionId: 'passwordPolicy', allDescendants: true }],
    },
  });
  let emailsSent = 0;

  (results || []).forEach((result) => {
    if (!result.document) return;
    const document = result.document;
    const fields = document.fields || {};
    const email = readString_(fields.email).trim().toLowerCase();
    const passwordChangedAt = fields.passwordChangedAt &&
      fields.passwordChangedAt.timestampValue;
    const passwordChangedEmailPending = isPasswordChangedEmailPending_(
      fields.passwordChangedEmailPending
    );
    const lastReminderAt = fields.lastEmailReminderAt &&
      fields.lastEmailReminderAt.timestampValue;
    const documentPath = document.name.split('/documents/')[1];

    if (
      !documentPath ||
      !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email) ||
      !isPasswordReminderDue_(passwordChangedAt, lastReminderAt, now)
    ) {
      return;
    }

    if (passwordChangedEmailPending) {
      try {
        sendPasswordChangedConfirmationEmail_(email, passwordChangedAt);
        const policyUrl = getDocumentsUrl_(documentPath);
        firestoreRequest_(
          'patch',
          `${policyUrl}?updateMask.fieldPaths=passwordChangedEmailPending&updateMask.fieldPaths=lastPasswordChangedEmailAt`,
          {
            fields: {
              passwordChangedEmailPending: { booleanValue: false },
              lastPasswordChangedEmailAt: {
                timestampValue: passwordChangedAt,
              },
            },
          }
        );
        emailsSent += 1;
      } catch (error) {
        console.error('Password change confirmation email failed.', {
          email,
          error: String(error),
        });
      }
    }

    try {
      if (isPasswordReminderDue_(passwordChangedAt, lastReminderAt, now)) {
        sendPasswordChangeReminderEmail_(email, passwordChangedAt);
        const policyUrl = getDocumentsUrl_(documentPath);
        firestoreRequest_(
          'patch',
          `${policyUrl}?updateMask.fieldPaths=lastEmailReminderAt`,
          {
            fields: {
              lastEmailReminderAt: { timestampValue: now.toISOString() },
            },
          }
        );
        emailsSent += 1;
      }
    } catch (error) {
      console.error('Password change reminder email failed.', {
        email,
        error: String(error),
      });
    }
  });

  return emailsSent;
}

function sendPasswordChangedConfirmationEmail_(email, passwordChangedAt) {
  const changedAt = Utilities.formatDate(
    new Date(passwordChangedAt),
    CONFIG.timeZone,
    'd MMMM yyyy, h:mm a'
  );
  MailApp.sendEmail({
    to: email,
    subject: 'Your Office Alert password was changed',
    body: `Your Office Alert password was changed on ${changedAt} (${CONFIG.timeZone}). If you did not make this change, contact your administrator immediately.\n\nOffice Alert`,
    htmlBody: `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#172033"><h2>Password changed</h2><p>Your Office Alert password was changed on <strong>${escapeHtml_(changedAt)}</strong> (${CONFIG.timeZone}).</p><p>If you did not make this change, contact your administrator immediately.</p><p>Office Alert</p></div>`,
  });
}

function sendPasswordChangeReminderEmail_(email, passwordChangedAt) {
  const changedDate = Utilities.formatDate(
    new Date(passwordChangedAt),
    CONFIG.timeZone,
    'd MMMM yyyy'
  );
  MailApp.sendEmail({
    to: email,
    subject: 'Please change your Office Alert password',
    body: `It has been at least 90 days since your Office Alert password was changed on ${changedDate}. Please sign in and change your password. We will remind you weekly until it is changed.\n\nOffice Alert`,
    htmlBody: `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#172033"><h2>Password change reminder</h2><p>It has been at least 90 days since your Office Alert password was changed on <strong>${escapeHtml_(changedDate)}</strong>.</p><p>Please sign in and change your password. We will remind you weekly until it is changed.</p><p>Office Alert</p></div>`,
  });
}

function isPasswordChangedEmailPending_(field) {
  return Boolean(field && field.booleanValue === true);
}

function isPasswordReminderDue_(passwordChangedAt, lastReminderAt, now) {
  const changedAtMs = new Date(passwordChangedAt || '').getTime();
  const lastReminderAtMs = lastReminderAt
    ? new Date(lastReminderAt).getTime()
    : null;
  if (!Number.isFinite(changedAtMs)) return false;
  return (
    now.getTime() >= changedAtMs + PASSWORD_REMINDER_DELAY_MS &&
    (lastReminderAtMs === null ||
      (Number.isFinite(lastReminderAtMs) &&
        now.getTime() - lastReminderAtMs >= PASSWORD_REMINDER_REPEAT_MS))
  );
}

function sendQueuedMessages_(now) {
  const parentUrl = getDocumentsUrl_(
    `users/${encodeURIComponent(CONFIG.adminUserId)}`
  );
  const response = firestoreRequest_('post', `${parentUrl}:runQuery`, {
    structuredQuery: {
      from: [{ collectionId: 'outgoing_messages' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'IN',
          value: {
            arrayValue: {
              values: [
                { stringValue: 'pending' },
                { stringValue: 'sending' },
              ],
            },
          },
        },
      },
    },
  });
  let messagesSent = 0;

  (response || []).forEach((result) => {
    if (!result.document) return;
    const document = result.document;
    const message = readOutgoingMessage_(document);
    const messageUrl = getDocumentsUrl_(
      `users/${encodeURIComponent(CONFIG.adminUserId)}/outgoing_messages/${encodeURIComponent(message.id)}`
    );

    try {
      validateOutgoingMessage_(message);
    } catch (error) {
      updateEmailJob_(messageUrl, {
        status: { stringValue: 'failed' },
        lastError: { stringValue: String(error).slice(0, 1000) },
        leaseUntil: { nullValue: null },
        updatedAt: { timestampValue: now.toISOString() },
      });
      console.error('Queued message is invalid.', {
        messageId: message.id,
        error: String(error),
      });
      return;
    }

    if (!claimQueuedMessage_(messageUrl, document.fields || {}, now)) return;

    try {
      MailApp.sendEmail({
        to: message.recipients.join(','),
        subject: message.subject,
        body: message.body,
      });
      updateEmailJob_(messageUrl, {
        status: { stringValue: 'sent' },
        sentAt: { timestampValue: now.toISOString() },
        leaseUntil: { nullValue: null },
        lastError: { nullValue: null },
        updatedAt: { timestampValue: now.toISOString() },
      });
      messagesSent += 1;
    } catch (error) {
      const attempts = Number(
        (document.fields || {}).attempts &&
          (document.fields || {}).attempts.integerValue || 0
      ) + 1;
      updateEmailJob_(messageUrl, {
        status: { stringValue: attempts >= 3 ? 'failed' : 'pending' },
        attempts: { integerValue: String(attempts) },
        lastError: { stringValue: String(error).slice(0, 1000) },
        leaseUntil: { nullValue: null },
        updatedAt: { timestampValue: now.toISOString() },
      });
      console.error('Queued message delivery failed.', {
        messageId: message.id,
        attempt: attempts,
        error: String(error),
      });
    }
  });

  return messagesSent;
}

function sendLeaveRequestEmails_(now) {
  const enabledAt = getLeaveEmailNotificationsEnabledAt_(now);
  const response = firestoreRequest_('post', `${getDocumentsUrl_('')}:runQuery`, {
    structuredQuery: {
      from: [{ collectionId: 'leaveRequests' }],
    },
  });
  let emailsSent = 0;

  (response || []).forEach((result) => {
    if (!result.document) return;
    const request = readLeaveRequest_(result.document);
    getLeaveEmailEvents_(request)
      .filter((emailEvent) => isLeaveEmailEventAfter_(request, emailEvent, enabledAt))
      .forEach((emailEvent) => {
        try {
          if (sendLeaveRequestEmail_(request, emailEvent, now)) emailsSent += 1;
        } catch (error) {
          console.error('Leave request email delivery failed.', {
            requestId: request.id,
            eventType: emailEvent.type,
            error: String(error),
          });
        }
      });
  });

  return emailsSent;
}

function readLeaveRequest_(document) {
  const fields = document.fields || {};
  return {
    id: document.name.split('/').pop(),
    employeeEmail: readString_(fields.employeeEmail).trim().toLowerCase(),
    employeeName: readString_(fields.employeeName),
    leaveType: readString_(fields.leaveType),
    startDate: readString_(fields.startDate),
    endDate: readString_(fields.endDate),
    halfDay: Boolean(fields.halfDay && fields.halfDay.booleanValue),
    status: readString_(fields.status),
    submittedAt: readString_(fields.submittedAt),
    reviewedAt: readString_(fields.reviewedAt),
  };
}

function getLeaveEmailNotificationsEnabledAt_(now) {
  const properties = PropertiesService.getScriptProperties();
  const propertyName = 'leaveEmailNotificationsEnabledAt';
  const savedValue = Number(properties.getProperty(propertyName));
  if (Number.isFinite(savedValue) && savedValue > 0) return savedValue;

  const enabledAt = now.getTime();
  properties.setProperty(propertyName, String(enabledAt));
  return enabledAt;
}

function isLeaveEmailEventAfter_(request, emailEvent, enabledAt) {
  const timestamp = emailEvent.type === 'submitted'
    ? request.submittedAt
    : request.reviewedAt;
  const eventTime = new Date(timestamp || '').getTime();
  return Number.isFinite(eventTime) && eventTime >= enabledAt;
}

function getLeaveEmailEvents_(request) {
  if (!['pending', 'Leave Approved', 'Rejected'].includes(request.status)) {
    return [];
  }

  const events = [{
      type: 'submitted',
      recipients: CONFIG.leaveAdminRecipients,
      subject: `Leave request submitted: ${request.employeeName}`,
      heading: 'New Leave Request',
      statusLabel: 'Pending',
  }];

  if (request.status !== 'pending') {
    const approved = request.status === 'Leave Approved';
    events.push({
      type: approved ? 'review_approved' : 'review_rejected',
      recipients: [request.employeeEmail],
      subject: `Leave request ${approved ? 'approved' : 'rejected'}`,
      heading: `Leave Request ${approved ? 'Approved' : 'Rejected'}`,
      statusLabel: request.status,
    });
  }

  return events;
}

function sendLeaveRequestEmail_(request, emailEvent, now) {
  validateLeaveEmail_(request, emailEvent);
  const jobId = `${request.id}_${emailEvent.type}`;
  const jobUrl = getDocumentsUrl_(
    `users/${encodeURIComponent(CONFIG.adminUserId)}/leave_email_jobs/${encodeURIComponent(jobId)}`
  );
  if (!claimLeaveEmailJob_(jobUrl, request, emailEvent.type, now)) return false;

  const dateRange = request.startDate === request.endDate
    ? request.startDate
    : `${request.startDate} to ${request.endDate}`;
  const leaveType = request.leaveType === 'sick' ? 'Sick' : 'Casual';
  const halfDay = request.halfDay ? ' (Half day)' : '';
  const details = [
    `Employee: ${request.employeeName}`,
    `Email: ${request.employeeEmail}`,
    `Leave type: ${leaveType}${halfDay}`,
    `Dates: ${dateRange}`,
    `Status: ${emailEvent.statusLabel}`,
  ];
  const htmlDetails = [
    ['Employee', request.employeeName],
    ['Email', request.employeeEmail],
    ['Leave type', `${leaveType}${halfDay}`],
    ['Dates', dateRange],
    ['Status', emailEvent.statusLabel],
  ].map(([label, value]) =>
    `<p><strong>${label}:</strong> ${escapeHtml_(value)}</p>`
  ).join('');

  try {
    MailApp.sendEmail({
      to: emailEvent.recipients.join(','),
      subject: emailEvent.subject,
      body: `${emailEvent.heading}\n\n${details.join('\n')}\n\nOffice Alert`,
      htmlBody: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172033"><h2>${emailEvent.heading}</h2>${htmlDetails}<p>Office Alert</p></div>`,
    });
    updateEmailJob_(jobUrl, {
      status: { stringValue: 'sent' },
      sentAt: { timestampValue: new Date().toISOString() },
      leaseUntil: { nullValue: null },
      lastError: { nullValue: null },
      updatedAt: { timestampValue: new Date().toISOString() },
    });
    return true;
  } catch (error) {
    updateEmailJob_(jobUrl, {
      status: { stringValue: 'failed' },
      lastError: { stringValue: String(error).slice(0, 1000) },
      leaseUntil: { nullValue: null },
      updatedAt: { timestampValue: new Date().toISOString() },
    });
    throw error;
  }
}

function validateLeaveEmail_(request, emailEvent) {
  const emailPattern = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
  if (
    !request.id ||
    !emailEvent.recipients.length ||
    emailEvent.recipients.some((email) => !emailPattern.test(email)) ||
    !['sick', 'casual'].includes(request.leaveType) ||
    !request.startDate ||
    !request.endDate
  ) {
    throw new Error('Leave request email details are invalid.');
  }
}

function claimLeaveEmailJob_(jobUrl, request, eventType, now) {
  const existing = firestoreRequest_('get', jobUrl, null, true);
  const fields = existing ? existing.fields || {} : {};
  const status = readString_(fields.status);
  const leaseUntil = fields.leaseUntil && fields.leaseUntil.timestampValue;
  if (status === 'sent') return false;
  if (
    status === 'sending' &&
    leaseUntil &&
    new Date(leaseUntil).getTime() > now.getTime()
  ) {
    return false;
  }

  const jobFields = {
    requestId: { stringValue: request.id },
    eventType: { stringValue: eventType },
    status: { stringValue: 'sending' },
    attempts: {
      integerValue: String(Number(fields.attempts && fields.attempts.integerValue || 0) + 1),
    },
    leaseUntil: {
      timestampValue: new Date(now.getTime() + SENDING_LEASE_MS).toISOString(),
    },
    updatedAt: { timestampValue: now.toISOString() },
    lastError: { nullValue: null },
  };

  if (existing) {
    updateEmailJob_(jobUrl, jobFields);
  } else {
    const collectionUrl = getDocumentsUrl_(
      `users/${encodeURIComponent(CONFIG.adminUserId)}/leave_email_jobs`
    );
    firestoreRequest_(
      'post',
      `${collectionUrl}?documentId=${encodeURIComponent(jobUrl.split('/').pop())}`,
      { fields: jobFields }
    );
  }
  return true;
}

function readOutgoingMessage_(document) {
  const fields = document.fields || {};
  return {
    id: document.name.split('/').pop(),
    recipients: readStringArray_(fields.recipients),
    subject: readString_(fields.subject),
    body: readString_(fields.body),
  };
}

function readStringArray_(field) {
  const values = field && field.arrayValue && field.arrayValue.values;
  if (!Array.isArray(values)) return [];
  return values.map((value) => readString_(value));
}

function validateOutgoingMessage_(message) {
  const emailPattern = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
  if (
    message.recipients.length === 0 ||
    message.recipients.length > 20 ||
    message.recipients.some((recipient) => !emailPattern.test(recipient))
  ) {
    throw new Error('Recipient email addresses are invalid.');
  }
  if (!message.subject.trim() || message.subject.length > 150) {
    throw new Error('Message subject must be between 1 and 150 characters.');
  }
  if (!message.body.trim() || message.body.length > 5000) {
    throw new Error('Message body must be between 1 and 5,000 characters.');
  }
}

function claimQueuedMessage_(messageUrl, fields, now) {
  const status = readString_(fields.status);
  const leaseUntil = fields.leaseUntil && fields.leaseUntil.timestampValue;
  if (status !== 'pending' && status !== 'sending') return false;
  if (
    status === 'sending' &&
    leaseUntil &&
    new Date(leaseUntil).getTime() > now.getTime()
  ) {
    return false;
  }

  const attempts = Number(fields.attempts && fields.attempts.integerValue || 0) + 1;
  updateEmailJob_(messageUrl, {
    status: { stringValue: 'sending' },
    attempts: { integerValue: String(attempts) },
    leaseUntil: {
      timestampValue: new Date(now.getTime() + SENDING_LEASE_MS).toISOString(),
    },
    lastError: { nullValue: null },
    updatedAt: { timestampValue: now.toISOString() },
  });
  return true;
}

function getDueEmailEvents(scheduledAt, snoozedUntil, now, includePastDue) {
  const scheduledTime = new Date(scheduledAt).getTime();
  if (!Number.isFinite(scheduledTime)) return [];
  const snoozedTime = new Date(snoozedUntil).getTime();
  const dueTime = Number.isFinite(snoozedTime) ? snoozedTime : scheduledTime;

  return [
    { type: 'day_before', eventTime: scheduledTime - DAY_MS, dueAt: scheduledTime },
    { type: 'scheduled', eventTime: dueTime, dueAt: dueTime },
  ]
    .filter(({ eventTime }) => {
      if (includePastDue) return now.getTime() >= eventTime;
      const age = now.getTime() - eventTime;
      return age >= 0 && age < DELIVERY_WINDOW_MS;
    })
    .map(({ type, dueAt }) => ({
      type,
      dueAt: new Date(dueAt).toISOString(),
    }));
}

function listDueReminders_(now) {
  const nowMs = now.getTime();
  const deliveryStart = new Date(nowMs - DELIVERY_WINDOW_MS).toISOString();
  const nowIso = now.toISOString();
  const dayBeforeStart = new Date(
    nowMs - DELIVERY_WINDOW_MS + DAY_MS
  ).toISOString();
  const dayBeforeEnd = new Date(nowMs + DAY_MS).toISOString();
  const queryWindows = [
    { fieldPath: 'scheduledAt', start: deliveryStart, end: nowIso },
    { fieldPath: 'snoozedUntil', start: deliveryStart, end: nowIso },
    { fieldPath: 'scheduledAt', start: dayBeforeStart, end: dayBeforeEnd },
  ];
  const remindersById = new Map();
  const parentUrl = getDocumentsUrl_(
    `users/${encodeURIComponent(CONFIG.adminUserId)}`
  );

  queryWindows.forEach(({ fieldPath, start, end }) => {
    const response = firestoreRequest_('post', `${parentUrl}:runQuery`, {
      structuredQuery: {
        from: [{ collectionId: 'reminders' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              {
                fieldFilter: {
                  field: { fieldPath },
                  op: 'GREATER_THAN_OR_EQUAL',
                  value: { stringValue: start },
                },
              },
              {
                fieldFilter: {
                  field: { fieldPath },
                  op: 'LESS_THAN_OR_EQUAL',
                  value: { stringValue: end },
                },
              },
            ],
          },
        },
      },
    });

    (response || []).forEach((result) => {
      if (!result.document) return;
      const reminder = readReminder_(result.document);
      if (
        reminder.isDeleted === false &&
        ['pending', 'snoozed'].includes(reminder.status)
      ) {
        remindersById.set(reminder.id, reminder);
      }
    });
  });

  return Array.from(remindersById.values());
}

function listReminders() {
  const baseUrl = getDocumentsUrl_(
    `users/${encodeURIComponent(CONFIG.adminUserId)}/reminders`
  );
  const reminders = [];
  let pageToken = '';

  do {
    const query = pageToken
      ? `?pageSize=1000&pageToken=${encodeURIComponent(pageToken)}`
      : '?pageSize=1000';
    const response = firestoreRequest_('get', `${baseUrl}${query}`);
    (response.documents || []).forEach((document) => {
      reminders.push(readReminder_(document));
    });
    pageToken = response.nextPageToken || '';
  } while (pageToken);

  return reminders;
}

function readReminder_(document) {
  const fields = document.fields || {};
  return {
    id: document.name.split('/').pop(),
    title: readString_(fields.title),
    scheduledAt: readString_(fields.scheduledAt),
    snoozedUntil: readString_(fields.snoozedUntil),
    status: readString_(fields.status),
    isDeleted: fields.isDeleted && fields.isDeleted.booleanValue,
  };
}

function sendReminderEmail(reminder, eventType, dueAt, now) {
  const jobId = getJobId_(reminder.id, dueAt, eventType);
  const jobUrl = getDocumentsUrl_(
    `users/${encodeURIComponent(CONFIG.adminUserId)}/email_jobs/${jobId}`
  );
  if (!claimEmailJob_(jobUrl, reminder, eventType, dueAt, now)) return false;

  try {
    const message = createMessage_(reminder, eventType, dueAt);
    MailApp.sendEmail({
      to: CONFIG.senderEmail,
      bcc: CONFIG.recipients.filter(
        (recipient) => recipient !== CONFIG.senderEmail
      ).join(','),
      subject: message.subject,
      body: message.text,
      htmlBody: message.html,
    });
    updateEmailJob_(jobUrl, {
      status: { stringValue: 'sent' },
      sentAt: { timestampValue: new Date().toISOString() },
      leaseUntil: { nullValue: null },
      updatedAt: { timestampValue: new Date().toISOString() },
    });
    return true;
  } catch (error) {
    updateEmailJob_(jobUrl, {
      status: { stringValue: 'failed' },
      lastError: { stringValue: String(error).slice(0, 1000) },
      leaseUntil: { nullValue: null },
      updatedAt: { timestampValue: new Date().toISOString() },
    });
    throw error;
  }
}

function claimEmailJob_(jobUrl, reminder, eventType, dueAt, now) {
  const existing = firestoreRequest_('get', jobUrl, null, true);
  const fields = existing ? existing.fields || {} : {};
  const leaseUntil = fields.leaseUntil && fields.leaseUntil.timestampValue;
  if (readString_(fields.status) === 'sent') return false;
  if (
    readString_(fields.status) === 'sending' &&
    leaseUntil &&
    new Date(leaseUntil).getTime() > now.getTime()
  ) {
    return false;
  }

  const attempts = fields.attempts
    ? Number(fields.attempts.integerValue || 0) + 1
    : 1;
  const jobFields = {
    reminderId: { stringValue: reminder.id },
    reminderTitle: { stringValue: reminder.title || 'Office reminder' },
    scheduledAt: { stringValue: dueAt },
    eventType: { stringValue: eventType },
    status: { stringValue: 'sending' },
    attempts: { integerValue: String(attempts) },
    leaseUntil: {
      timestampValue: new Date(now.getTime() + SENDING_LEASE_MS).toISOString(),
    },
    updatedAt: { timestampValue: now.toISOString() },
    lastError: { nullValue: null },
  };

  if (existing) {
    updateEmailJob_(jobUrl, jobFields);
  } else {
    const collectionUrl = getDocumentsUrl_(
      `users/${encodeURIComponent(CONFIG.adminUserId)}/email_jobs`
    );
    firestoreRequest_(
      'post',
      `${collectionUrl}?documentId=${encodeURIComponent(jobUrl.split('/').pop())}`,
      { fields: jobFields }
    );
  }

  return true;
}

function updateEmailJob_(jobUrl, fields) {
  const updateMask = Object.keys(fields)
    .map((field) => `updateMask.fieldPaths=${encodeURIComponent(field)}`)
    .join('&');
  firestoreRequest_('patch', `${jobUrl}?${updateMask}`, { fields });
}

function createMessage_(reminder, eventType, dueAt) {
  const title = reminder.title || 'Office reminder';
  const scheduledTime = Utilities.formatDate(
    new Date(dueAt),
    CONFIG.timeZone,
    'EEEE, d MMMM yyyy, h:mm a'
  );
  const isDayBefore = eventType === 'day_before';
  const heading = isDayBefore ? 'Reminder for tomorrow' : 'Reminder due now';
  const subject = isDayBefore
    ? `Reminder tomorrow: ${title}`
    : `Reminder due now: ${title}`;

  return {
    subject,
    text: `${heading}\n\n${title}\nScheduled for ${scheduledTime} (${CONFIG.timeZone}).\n\nSent by Office Alert.`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#172033"><h2>${heading}</h2><p><strong>${escapeHtml_(title)}</strong></p><p>Scheduled for ${escapeHtml_(scheduledTime)} (${CONFIG.timeZone}).</p><p>Sent by Office Alert.</p></div>`,
  };
}

function getJobId_(reminderId, scheduledAt, eventType) {
  return Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    `${reminderId}|${scheduledAt}|${eventType}`,
    Utilities.Charset.UTF_8
  )
    .map((byte) => ((byte + 256) % 256).toString(16).padStart(2, '0'))
    .join('');
}

function getDocumentsUrl_(path) {
  return `https://firestore.googleapis.com/v1/projects/${CONFIG.projectId}/databases/(default)/documents/${path}`;
}

function firestoreRequest_(method, url, body, allowNotFound) {
  const options = {
    method,
    headers: { Authorization: `Bearer ${ScriptApp.getOAuthToken()}` },
    muteHttpExceptions: true,
  };
  if (body) {
    options.contentType = 'application/json';
    options.payload = JSON.stringify(body);
  }

  const response = UrlFetchApp.fetch(url, options);
  const status = response.getResponseCode();
  const responseText = response.getContentText();
  if (allowNotFound && status === 404) return null;
  if (status < 200 || status >= 300) {
    throw new Error(`Firestore REST request failed (${status}): ${responseText}`);
  }
  return responseText ? JSON.parse(responseText) : {};
}

function readString_(field) {
  return field && typeof field.stringValue === 'string'
    ? field.stringValue
    : '';
}

function escapeHtml_(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
