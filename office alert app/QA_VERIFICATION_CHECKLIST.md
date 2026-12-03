# Office Alert & Reminder Application – QA & Deployment Verification Checklist

This document outlines the automated test suite and the step-by-step manual QA testing protocol for verifying cross-device real-time synchronization, background persistence, and offline alarm behavior before deploying to staging/production.

---

## 1. Automated Test Suite (Vitest)

Run the automated test suite anytime using:
```bash
npm test
```

### Coverage Matrix in `frontend/src/services/recurrenceEngine.spec.ts`:
| Test Domain | Target Routine | Verification Criteria | Status |
|---|---|---|---|
| **Daily Recurrence** | `calculateNextDaily` | Skips Sat & Sun; advances Friday to Monday | Automated |
| **Weekly Rollover** | `calculateNextWeekly` | Evaluates deadline; rolls past-deadline Friday to +7 days | Automated |
| **Monthly 31st Clamp** | `calculateNextMonthly` | Clamps 31st to 30th on 30-day months (Apr, Jun, Sep, Nov) | Automated |
| **February Non-Leap** | `calculateNextMonthly` | Clamps 31st to 28th on non-leap years (e.g., 2027) | Automated |
| **February Leap Year**| `calculateNextMonthly` | Clamps 31st to 29th on leap years (e.g., 2028) | Automated |
| **Payroll Adjustment** | `adjustToLastWorkingDay`| Rolls Sunday 28th to Friday 26th; Saturday 28th to Friday 27th | Automated |
| **Lead Alert Offset** | `calculateNextTriggerAt` | Correctly offsets 10m, 15m, 1h, 2d, and 3d advance alerts | Automated |
| **Overdue Detection** | `isOverdue` | Pending past-due = true; completed = false; active snooze = false | Automated |

---

## 2. Cross-Device Real-Time Synchronization Protocol

### Admin-only access
- Sign in with the Firebase email/password account whose UID is allowlisted in `frontend/src/constants/admin.ts`.
- Deploy the matching Firestore rules before release; all other Firebase UIDs must be denied access.
- Signup, Google sign-in, and Demo Mode are not available.
- Existing local Demo reminders are copied to the Admin account on that device’s first Admin sign-in. Repeat this once on each browser origin or app installation that contains local Demo data.

### Test Environment:
- **Device A**: Laptop running Tauri Desktop app (Windows or macOS) signed in with the Admin Firebase account.
- **Device B**: Smartphone running Capacitor app (Android or iOS) signed in with the same Admin Firebase account.

---

### Scenario 2.1: Mobile "Mark Done" Dismisses Active Laptop Alert
1. **Pre-condition**: Both Device A and Device B are on and displaying the dashboard.
2. **Action**: Create a reminder scheduled to trigger in 1 minute with `High Priority`.
3. **Trigger**:
   - Both devices trigger the alert simultaneously.
   - Laptop rings with the high-priority pulsing chime and displays `ActiveAlertOverlay`.
   - Smartphone displays the native notification banner and modal.
4. **Execution**: On **Device B (Smartphone)**, tap **"Mark Done"**.
5. **Expected Result**:
   - Device B completes the task and dismisses its modal.
   - **Within 500ms**, Device A (Laptop) receives the Firestore `onSnapshot` update.
   - Device A **immediately stops ringing**, closes `ActiveAlertOverlay`, and clears any desktop OS toast.
   - Both devices reflect the task in the "Completed History" tab.

---

### Scenario 2.2: Laptop "Snooze" Reschedules on Mobile
1. **Pre-condition**: An alert triggers on both devices.
2. **Action**: On **Device A (Laptop)**, click **"10m Snooze"**.
3. **Expected Result**:
   - Device A stops ringing and modal closes.
   - Device B (Smartphone) **instantly dismisses its active alert** without user interaction.
   - Both devices display the `"Snoozed"` badge on the task card with the new time set to +10 minutes.
   - An audit log with `action: 'snoozed'` and `snoozeDurationMinutes: 10` is written to `task_logs`.

---

## 3. Desktop Background & System Tray Persistence (Tauri v2)

### Test Environment:
- Laptop running the Tauri build (`npm run tauri:dev` or `.exe`).

---

### Scenario 3.1: Close-to-Tray Verification
1. Launch the Office Alert desktop app.
2. Schedule an alert to trigger in 2 minutes.
3. Click the window close button (`X` in the title bar).
4. **Verification**:
   - The main window disappears from the taskbar.
   - The **Office Alert icon remains visible in the System Tray** (notification area).
   - In Task Manager / Activity Monitor, the `office-alert-app` process is **still alive**.
5. When the 2-minute mark arrives:
   - The native OS toast notification pops up.
   - The synthesized audio chime plays audibly in the background.
6. Double-click the tray icon or right-click -> **"Open Dashboard"**:
   - The window unhides and focuses with the alert modal front and center.

---

### Scenario 3.2: System Autostart on Reboot
1. Ensure `autoStartOnBoot` is active (enabled by default in Tauri plugin setup).
2. Schedule a reminder for **Server Turn ON (08:30 AM)**.
3. Restart the operating system.
4. **Verification**:
   - Upon OS login, the app starts automatically in the background with the `--minimized` flag.
   - No intrusive window steals focus, but the System Tray icon is present.
   - The reminder fires accurately at 08:30 AM.

---

## 4. Offline Alarm Triggering & Resiliency

### Test Environment:
- Laptop or Mobile Device.

---

### Scenario 4.1: Triggering Without Internet Connectivity
1. While online, ensure your upcoming reminders (e.g., Standup at 10:00 AM) are loaded.
2. **Sever all connectivity**:
   - Turn OFF Wi-Fi and unplug Ethernet (or toggle Airplane Mode on phone).
3. Wait until the scheduled reminder time arrives.
4. **Expected Result**:
   - **The alert STILL FIRES**:
     - On Mobile: Capacitor's pre-scheduled `LocalNotifications` fires the OS alert and plays `bell_chime.wav`.
     - On Desktop: In-memory timer triggers the Web Audio synthesized tone and native toast.
   - Tap **"Mark Done"** while still offline.
   - The task visually marks as completed locally (cached in Firestore IndexedDB offline persistence).

---

### Scenario 4.2: Reconnection & Conflict-Free Cloud Synchronization
1. Following Scenario 4.1, **re-enable Wi-Fi / Cellular data**.
2. **Expected Result**:
   - Firestore's offline queue flushes all pending transactions to Cloud Firestore.
   - Open the web dashboard or second device: the task is marked completed in Cloud Firestore with the correct offline completion timestamp in `task_logs`.
   - The next recurring cycle advances properly on all devices without duplication.

---

## 5. Sign-Off QA Acceptance Criteria

| # | Acceptance Criterion | Pass / Fail |
|---|---|:---:|
| 1 | All Vitest unit tests pass (`npm test`) | [ ] |
| 2 | Mobile Mark Done dismisses laptop alert < 1s | [ ] |
| 3 | Laptop 10m/30m/1h Snooze synchronizes to phone | [ ] |
| 4 | Closing window minimizes to tray; background alerts remain audible | [ ] |
| 5 | Autostart launches silently on reboot with tray icon | [ ] |
| 6 | Alarms trigger reliably when completely offline | [ ] |
| 7 | Offline actions sync seamlessly upon network reconnection | [ ] |
| 8 | Sound mute button mutes all alarms without crashing AudioContext | [ ] |
| 9 | 8 enterprise templates load cleanly via "Seed Default Templates" | [ ] |
