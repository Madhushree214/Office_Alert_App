/**
 * Unified Cross-Platform Alert & Notification Handler
 * Manages OS toast notifications (Tauri), Native local/push alerts (Capacitor),
 * Web Notification fallbacks, offline local scheduling, and cross-device sync dismissal.
 */

import { isTauri } from '@tauri-apps/api/core';
import {
  sendNotification as sendTauriNotification,
  isPermissionGranted as isTauriPermissionGranted,
  requestPermission as requestTauriPermission,
} from '@tauri-apps/plugin-notification';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  doc,
  collection,
  onSnapshot,
  query,
  where,
  runTransaction,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { Reminder, PlatformType, TaskLog } from '../types/reminder';
import { soundService } from './soundService';
import { parseISO, isAfter, isBefore, isSameDay, addMinutes, subMinutes } from 'date-fns';
import { getLeadAlertOffsets } from '../utils/leadAlerts';

const MAX_TIMEOUT_MS = 2_147_000_000;

export interface AlertNotificationPayload {
  id: string;
  reminderId?: string;
  title: string;
  body: string;
  priority: Reminder['priority'];
  scheduledDate: Date;
  sticky: boolean;
  soundEnabled: boolean;
}

export type AlertModalListener = (activeReminders: Reminder[]) => void;

class NotificationManager {
  private activeReminders: Map<string, Reminder> = new Map();
  private localTimers: Map<string, number[]> = new Map();
  private scheduleRevision = 0;
  private alertListeners: Set<AlertModalListener> = new Set();
  private firestoreUnsubscribe: Unsubscribe | null = null;
  private currentDeviceId: string = `device_${Math.random().toString(36).substring(2, 9)}`;
  private platformChannelsReady: Promise<void>;

  constructor() {
    this.platformChannelsReady = this.initPlatformChannels();
  }

  public setDeviceId(id: string): void {
    this.currentDeviceId = id;
  }

  public getDeviceId(): string {
    return this.currentDeviceId;
  }

  /**
   * Detects the runtime platform
   */
  public getPlatform(): PlatformType {
    if (isTauri()) return 'tauri_desktop';
    if (Capacitor.isNativePlatform()) return 'capacitor_mobile';
    return 'web';
  }

  /**
   * Initializes notification channels for Android if running via Capacitor
   */
  private async initPlatformChannels(): Promise<void> {
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      try {
        await LocalNotifications.createChannel({
          id: 'office_urgent_priority',
          name: 'Office Alerts (Urgent)',
          importance: 5,
          sound: 'urgent_double_ring.wav',
          vibration: true,
          visibility: 1,
        });
        await LocalNotifications.createChannel({
          id: 'office_high_priority',
          name: 'Office Alerts (High & Urgent)',
          importance: 5, // High / Heads-up notification
          sound: 'alert_loud.wav',
          vibration: true,
          visibility: 1,
        });
        await LocalNotifications.createChannel({
          id: 'office_standard',
          name: 'Office Alerts (Standard)',
          importance: 3,
          sound: 'bell_chime.wav',
          vibration: true,
          visibility: 1,
        });
      } catch (err) {
        console.warn('Could not register Android notification channels:', err);
      }
    }
  }

  /**
   * Requests OS notification permissions across all platforms
   */
  public async requestPermissions(): Promise<boolean> {
    const platform = this.getPlatform();

    if (platform === 'tauri_desktop') {
      let granted = await isTauriPermissionGranted();
      if (!granted) {
        const permission = await requestTauriPermission();
        granted = permission === 'granted';
      }
      return granted;
    }

    if (platform === 'capacitor_mobile') {
      const res = await LocalNotifications.requestPermissions();
      return res.display === 'granted';
    }

    // Web Fallback
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') return true;
      if (Notification.permission !== 'denied') {
        const res = await Notification.requestPermission();
        return res === 'granted';
      }
    }

    return false;
  }

  /**
   * Dispatches or schedules native notification
   */
  public async showNotification(payload: AlertNotificationPayload): Promise<void> {
    const platform = this.getPlatform();
    const notificationId = Math.abs(this.hashStringToInt(payload.id));

    if (platform === 'tauri_desktop') {
      await sendTauriNotification({
        title: `[${payload.priority.toUpperCase()}] ${payload.title}`,
        body: payload.body,
      });
      return;
    }

    if (platform === 'capacitor_mobile') {
      await this.platformChannelsReady;
      const channelId = payload.priority === 'urgent'
        ? 'office_urgent_priority'
        : payload.priority === 'high'
          ? 'office_high_priority'
          : 'office_standard';

      await LocalNotifications.schedule({
        notifications: [
          {
            id: notificationId,
            title: `[${payload.priority.toUpperCase()}] ${payload.title}`,
            body: payload.body,
            channelId,
            schedule: { at: payload.scheduledDate },
            extra: { reminderId: payload.reminderId || payload.id },
          },
        ],
      });
      return;
    }

    // Web Notification fallback
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(`[${payload.priority.toUpperCase()}] ${payload.title}`, {
        body: payload.body,
        icon: '/favicon.ico',
        requireInteraction: payload.sticky,
      });
    }
  }

  /**
   * Cancels a pending notification by ID
   */
  public async cancelNotification(reminderId: string): Promise<void> {
    const timers = this.localTimers.get(reminderId);
    if (timers) {
      timers.forEach((timer) => clearTimeout(timer));
      this.localTimers.delete(reminderId);
    }

    if (this.getPlatform() === 'capacitor_mobile') {
      try {
        const pending = await LocalNotifications.getPending();
        const notifications = pending.notifications
          .filter((notification) => notification.extra?.reminderId === reminderId)
          .map((notification) => ({ id: notification.id }));
        if (notifications.length > 0) {
          await LocalNotifications.cancel({ notifications });
        }
      } catch (err) {
        console.warn('Error cancelling local notification:', err);
      }
    }
  }

  /**
   * Subscribes to active alerts displayed on the modal dialog
   */
  public subscribeToAlerts(listener: AlertModalListener): () => void {
    this.alertListeners.add(listener);
    listener(Array.from(this.activeReminders.values()));
    return () => this.alertListeners.delete(listener);
  }

  private notifyAlertListeners(): void {
    const list = Array.from(this.activeReminders.values());
    this.alertListeners.forEach((fn) => fn(list));
  }

  /**
   * Fires the alert locally on this device: audio + native notification + UI modal
   */
  public triggerAlert(reminder: Reminder, showOsNotification: boolean = true): void {
    // 1. Play sound tone
    if (
      reminder.notificationConfig.soundEnabled &&
      this.getPlatform() !== 'capacitor_mobile'
    ) {
      soundService.triggerForPriority(reminder.priority, reminder.notificationConfig.sticky);
    }

    // 2. Dispatch OS notification
    if (showOsNotification) {
      this.showNotification({
        id: reminder.id,
        reminderId: reminder.id,
        title: reminder.title,
        body: reminder.description || 'You have an office task due now.',
        priority: reminder.priority,
        scheduledDate: new Date(),
        sticky: reminder.notificationConfig.sticky,
        soundEnabled: reminder.notificationConfig.soundEnabled,
      });
    }

    // 3. Add to active UI modal state
    this.activeReminders.set(reminder.id, reminder);
    this.notifyAlertListeners();
  }

  /**
   * Dispatches an immediate test or real alert
   */
  public async dispatchAlert(reminder: Reminder): Promise<void> {
    this.triggerAlert(reminder);
  }

  /**
   * Dismisses an active alert locally (e.g. when completed/snoozed)
   */
  public dismissActiveAlert(reminderId: string): void {
    if (this.activeReminders.has(reminderId)) {
      this.activeReminders.delete(reminderId);
      this.notifyAlertListeners();
    }
    soundService.stopAlarm();
    this.cancelNotification(reminderId);
  }

  /**
   * Offline local alarm synchronizer:
   * Registers upcoming reminders locally so they still fire if connection drops.
   */
  public async syncOfflineSchedule(reminders: Reminder[]): Promise<void> {
    const revision = ++this.scheduleRevision;
    const now = new Date();

    // Clear existing transient timers
    this.localTimers.forEach((timers) => timers.forEach((timer) => clearTimeout(timer)));
    this.localTimers.clear();

    if (this.getPlatform() === 'capacitor_mobile') {
      try {
        const pending = await LocalNotifications.getPending();
        if (revision !== this.scheduleRevision) return;
        const notifications = pending.notifications
          .filter((notification) => typeof notification.extra?.reminderId === 'string')
          .map((notification) => ({ id: notification.id }));
        if (notifications.length > 0) {
          await LocalNotifications.cancel({ notifications });
        }
      } catch (err) {
        console.warn('Could not refresh scheduled local notifications:', err);
      }
    }

    if (revision !== this.scheduleRevision) return;

    reminders.forEach((r) => {
      if (r.status === 'completed' || r.status === 'dismissed' || r.isDeleted) {
        this.cancelNotification(r.id);
        return;
      }

      const isTodayOnly = r.isRecurring && r.recurrence?.frequency === 'today';
      if (isTodayOnly && !isSameDay(parseISO(r.scheduledAt), now)) {
        this.cancelNotification(r.id);
        return;
      }

      const alertDates = r.snoozedUntil
        ? [{ offset: 0, date: parseISO(r.snoozedUntil) }]
        : getLeadAlertOffsets(r).map((offset) => ({
            offset,
            date: subMinutes(parseISO(r.scheduledAt), offset),
          }));

      // Mobile native schedule
      if (this.getPlatform() === 'capacitor_mobile') {
        alertDates
          .filter(({ date }) => isAfter(date, now))
          .forEach(({ offset, date }) => {
            void this.showNotification({
              id: `${r.id}:lead:${offset}`,
              reminderId: r.id,
              title: r.title,
              body: r.description || 'Reminder due.',
              priority: r.priority,
              scheduledDate: date,
              sticky: r.notificationConfig.sticky,
              soundEnabled: r.notificationConfig.soundEnabled,
            }).catch((err) => {
              console.warn('Could not schedule lead-time notification:', err);
            });
          });
      }

      // Foreground/Desktop timers can cover each selected lead time.
      const timers: number[] = [];
      alertDates.forEach(({ date }) => {
        const delayMs = date.getTime() - now.getTime();
        if (delayMs > 0) {
          const timerId = window.setTimeout(() => {
            if (delayMs > MAX_TIMEOUT_MS) {
              void this.syncOfflineSchedule(reminders);
            } else {
              this.triggerAlert(r, this.getPlatform() !== 'capacitor_mobile');
            }
          }, Math.min(delayMs, MAX_TIMEOUT_MS));
          timers.push(timerId);
        }
      });
      if (timers.length > 0) {
        this.localTimers.set(r.id, timers);
      }

      const mostRecentPastAlert = alertDates
        .filter(({ date }) => date.getTime() <= now.getTime())
        .sort((a, b) => b.date.getTime() - a.date.getTime())[0];
      if (mostRecentPastAlert && !this.activeReminders.has(r.id)) {
        this.triggerAlert(r);
      }
    });
  }

  /**
   * Realtime Cross-Device Synchronization & Dismissal Listener
   * When user clicks "Mark Done" or "Snooze" on phone, laptop immediately dismisses its alert modal.
   */
  public setupRealtimeAlertSync(userId: string): () => void {
    if (this.firestoreUnsubscribe) {
      this.firestoreUnsubscribe();
    }

    const remindersRef = collection(db, 'users', userId, 'reminders');
    const q = query(remindersRef, where('isDeleted', '==', false));

    this.firestoreUnsubscribe = onSnapshot(q, (snapshot) => {
      const now = new Date();

      snapshot.docChanges().forEach((change) => {
        const reminder = { ...change.doc.data(), id: change.doc.id } as Reminder;

        // Cross-device dismissal: If completed, dismissed, or snoozed remotely, dismiss local modal & alarm
        if (
          reminder.status === 'completed' ||
          reminder.status === 'dismissed' ||
          (reminder.status === 'snoozed' && reminder.lastUpdatedByDeviceId !== this.currentDeviceId)
        ) {
          this.dismissActiveAlert(reminder.id);
        }

        // Remotely modified or created: check if due now
        if (change.type === 'added' || change.type === 'modified') {
          if (reminder.status === 'pending' || reminder.status === 'snoozed') {
            const dueTime = parseISO(reminder.snoozedUntil || reminder.nextTriggerAt || reminder.scheduledAt);
            const isExpiredTodayReminder =
              reminder.isRecurring &&
              reminder.recurrence?.frequency === 'today' &&
              !isSameDay(parseISO(reminder.scheduledAt), now);
            if (
              !isExpiredTodayReminder &&
              isBefore(dueTime, now) &&
              !this.activeReminders.has(reminder.id)
            ) {
              this.triggerAlert(reminder);
            }
          }
        }
      });

      void this.syncOfflineSchedule(
        snapshot.docs.map(
          (reminderDoc) => ({ ...reminderDoc.data(), id: reminderDoc.id } as Reminder)
        )
      );
    });

    return () => {
      if (this.firestoreUnsubscribe) {
        this.firestoreUnsubscribe();
        this.firestoreUnsubscribe = null;
      }
    };
  }

  /**
   * Snoozes a reminder for 10, 30, or 60 minutes with atomic multi-device sync
   */
  public async snoozeReminder(
    userId: string,
    reminderId: string,
    minutes: 10 | 30 | 60 | number
  ): Promise<void> {
    const reminderRef = doc(db, 'users', userId, 'reminders', reminderId);
    const taskLogRef = doc(collection(db, 'users', userId, 'task_logs'));

    const now = new Date();
    const snoozedUntilDate = addMinutes(now, minutes);
    const snoozedUntilIso = snoozedUntilDate.toISOString();
    const nowIso = now.toISOString();

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(reminderRef);
      if (!snap.exists()) {
        throw new Error(`Reminder ${reminderId} does not exist.`);
      }

      const reminderData = snap.data() as Reminder;
      if (
        reminderData.isRecurring &&
        reminderData.recurrence?.frequency === 'today' &&
        !isSameDay(parseISO(reminderData.scheduledAt), snoozedUntilDate)
      ) {
        throw new Error('A Today-only reminder cannot be snoozed into tomorrow.');
      }

      // 1. Audit Log
      const taskLog: TaskLog = {
        id: taskLogRef.id,
        userId,
        reminderId,
        reminderTitle: reminderData.title,
        action: 'snoozed',
        performedAt: nowIso,
        deviceId: this.currentDeviceId,
        platform: this.getPlatform(),
        metadata: {
          snoozeDurationMinutes: minutes,
          userNote: `Snoozed for ${minutes} minutes.`,
        },
      };

      // 2. Atomic updates
      transaction.set(taskLogRef, taskLog);
      transaction.update(reminderRef, {
        status: 'snoozed',
        snoozedUntil: snoozedUntilIso,
        nextTriggerAt: snoozedUntilIso,
        updatedAt: nowIso,
        lastUpdatedByDeviceId: this.currentDeviceId,
        version: (reminderData.version || 1) + 1,
      });
    });

    // Dismiss active modal on this client immediately
    this.dismissActiveAlert(reminderId);
  }

  private hashStringToInt(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }
}

export const notificationManager = new NotificationManager();
