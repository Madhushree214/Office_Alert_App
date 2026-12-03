# Firebase Cloud Functions email alternative

The recommended no-billing setup is the Google Apps Script integration in
[`../apps-script/README.md`](../apps-script/README.md). It does not need a
Firebase billing upgrade or a Gmail App Password.

The Firebase Cloud Function below is an optional paid-platform alternative.
It is not active until the project is upgraded, its secret is configured, and
the function is deployed.

The `sendReminderEmails` scheduled function checks active reminders every minute
and sends each occurrence to the configured recipients one day before its
scheduled time and again at the scheduled time. It uses the reminder's saved
schedule in the `Asia/Kolkata` timezone and skips completed or deleted reminders.
Email job records prevent routine duplicate sends.

The sender is `gmadhushree214@gmail.com`. Emails go to `srinivas.m@skandats.com`
and `gmadhushree214@gmail.com`; recipients are BCC'd
to protect their addresses. Create a Google App Password for the sender account
(Google 2-Step Verification must be enabled). Do not use or share the account's
normal password. Store the App Password in Firebase Secret Manager:

```powershell
firebase functions:secrets:set GMAIL_APP_PASSWORD --project office-alert-208dc
```

Then deploy the function:

```powershell
firebase deploy --only functions --project office-alert-208dc
```

Scheduled Functions require the Firebase project to be on the Blaze plan and
Cloud Scheduler to be enabled. Check the `sendReminderEmails` Cloud Function
logs and the owner's `email_jobs` subcollection to diagnose delivery failures.
