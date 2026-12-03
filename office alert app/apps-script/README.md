# Free scheduled email reminders

This Google Apps Script alternative sends reminder emails without Firebase
Cloud Functions, Cloud Scheduler, Secret Manager, or a Gmail App Password. It
reads the Admin user's reminders from Firestore and sends one email one day
before the due time and another at the due time. For snoozed reminders, the
due-time email follows the current snooze time. Regular runs query only the
five-minute windows around those events. A full reminder scan every six hours
catches up unsent email events; if both the day-before and due-time emails
remain unsent for an old active reminder, both can be sent during catch-up.

## One-time setup

1. Sign in to [Google Apps Script](https://script.google.com/) as
   `gmadhushree214@gmail.com` and create a standalone project.
2. Copy `Code.gs` into the script editor. In **Project Settings**, enable
   `appsscript.json` in the editor and replace its contents with the manifest
   from this folder.
3. Leave the script on its Apps Script-managed **Default** Google Cloud
   project. Do not switch to a standard Cloud project or configure a separate
   OAuth consent screen for this setup.
4. Ensure the account running the script has permission to read and write
   Firestore data in `office-alert-208dc`. The Firestore API is already enabled
   for an active Firebase Firestore database. Requests use the Google account's
   OAuth identity and IAM; Firestore Security Rules do not authorize them.
5. In Apps Script **Project Settings**, set the time zone to
   `Asia/Kolkata`.
6. Select `installReminderEmailTrigger` in the function list and click
   **Run**. Approve the requested Google permissions. This installs a
   one-minute trigger; it does not send a test email.

The script sends as the account that authorized it. Use the sender account
above. It BCCs the two other recipients and stores delivery status in the
Admin user's `email_jobs` subcollection to avoid routine duplicate sends.
Each one-minute run queries only reminders whose scheduled or snoozed alert
time is within five minutes; a full reminder scan runs only every six hours
to recover delayed or failed email events. This keeps Firestore reads low while
allowing catch-up emails to be delayed by up to six hours.

## 90-day password change reminders

When a user successfully changes their password in the app, the app records
that time in the user's `passwordPolicy/state` document. The email scan sends
that user a password-changed confirmation on its next run (normally within a
minute). The app shows an in-app reminder the next time they sign in after 90
days, then weekly until they change their password again. The email scan also
sends a separate 90-day reminder to the user's registered account address on
the same weekly cadence.

To enable this feature, deploy the updated Firestore rules with
`npm run firebase:deploy:rules` and copy the updated `Code.gs` into the
existing Apps Script project. The already-installed one-minute email trigger
will scan password policies automatically. Existing passwords changed outside
the app cannot be dated by Firebase; tracking starts the next time the user
changes their password through the app. Apps Script must retain IAM access to
Firestore and mail-sending permission.

The admin app also has a **Send Msgs** tab for one-time, free-text emails to
employee addresses. The To dropdown starts with the configured initial
addresses; admins can add and remove saved addresses in the app. It queues
messages with a blank email subject in the Admin user's
`outgoing_messages` subcollection; this trigger checks that queue once per
minute and sends with `MailApp`, with employee addresses BCC'd so recipients
cannot see one another's email addresses. Delivery status and bounded retries
are saved to Firestore. To enable the feature, deploy the updated Firestore
rules and copy the current `Code.gs` into the existing Apps Script project. The
queue check adds one small Firestore query per minute.

Apps Script and Gmail quotas apply. Google may delay time-driven triggers, so
delivery is near the scheduled minute rather than guaranteed to the exact
second. A failed delivery is logged in the Apps Script execution history and
can be retried on a later trigger.

## Leave request email notifications

The same one-minute trigger scans Firestore `leaveRequests` and sends a new
pending request to both admin addresses. When an admin changes the status to
`Leave Approved` or `Rejected`, the employee receives the decision by email.
Email jobs are tracked in the Admin user's `leave_email_jobs` subcollection to
avoid duplicate notifications and allow failed sends to be retried. The first
scan establishes an activation time so existing requests are not sent as
historical notifications; decisions made after activation are still emailed.

Copy the updated `Code.gs` into the existing Apps Script project. The installed
`sendReminderEmails` trigger will also process leave notifications; if no
trigger is installed, run `installReminderEmailTrigger` once and approve the
requested permissions. No Firebase Cloud Functions deployment or Blaze plan
is needed for leave email delivery. Apps Script and Gmail daily sending quotas
still apply.
