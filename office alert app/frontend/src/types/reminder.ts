/**
 * Office Alert & Reminder Application - Core Domain Types
 * Cross-platform synchronization contracts (Desktop + Mobile + Cloud)
 */

export type PriorityLevel = 'low' | 'medium' | 'high' | 'urgent';

export type ReminderStatus = 'pending' | 'snoozed' | 'completed' | 'dismissed' | 'expired';

export type RecurrenceFrequency = 'today' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom_cron';

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  interval: number; // e.g. every 1 day, every 2 weeks
  daysOfWeek?: Array<0 | 1 | 2 | 3 | 4 | 5 | 6>; // 0 = Sunday, 1 = Monday, etc.
  skipWeekends?: boolean; // For daily reminders (Mon-Fri)
  dayOfMonth?: number; // 1 - 31
  preferLastWorkingDay?: boolean; // If month has fewer days or falls on weekend
  cronExpression?: string; // For specialized office intervals (e.g., "0 9-17 * * 1-5")
  endDate?: string | null; // ISO 8601 string or null for indefinite
  occurrencesLimit?: number | null; // Max occurrences count
  currentOccurrence?: number;
}

export type PlatformType = 'tauri_desktop' | 'capacitor_mobile' | 'web';

export type SyncState = 'synced' | 'pending_upload' | 'conflict' | 'error';

export interface ReminderNotificationConfig {
  soundEnabled: boolean;
  soundName?: string; // Custom alert chime for office environments
  vibrate: boolean;
  sticky: boolean; // Persist on desktop screen until manually acknowledged
  autoDismissTimeoutSec?: number; // Auto dismiss after X seconds if not sticky
}

export interface Reminder {
  id: string; // Firestore UUID or client-generated nanoId
  userId: string; // Firebase Auth UID
  title: string;
  description?: string;
  category: 'general' | 'meeting' | 'deadline' | 'break' | 'health_water' | 'standup' | 'server' | 'reporting' | 'bills' | 'birthday';
  priority: PriorityLevel;
  status: ReminderStatus;
  
  // Scheduling timestamps in ISO 8601 format (UTC)
  scheduledAt: string;
  nextTriggerAt?: string; // Direct timestamp when alert will next fire
  dueAt?: string;
  leadAlertMinutes?: number; // Pre-alert trigger prior to scheduledAt (e.g., 15, 60, 4320)
  leadAlertOffsets?: number[]; // All selected pre-alert offsets, in minutes; 0 means at scheduled time
  snoozedUntil?: string | null;
  completedAt?: string | null;
  dismissedAt?: string | null;

  // Recurrence
  isRecurring: boolean;
  recurrence?: RecurrenceRule | null;

  // Notification behavior
  notificationConfig: ReminderNotificationConfig;

  // Multi-device sync & conflict resolution metadata
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  createdByDeviceId: string;
  lastUpdatedByDeviceId: string;
  version: number; // Monotonically increasing version counter for optimistic concurrency
  isDeleted: boolean; // Soft deletion flag for tombstone sync
  syncState?: SyncState; // Local transient state for offline DB

}

export interface TaskLog {
  id: string;
  userId: string;
  reminderId: string;
  reminderTitle: string;
  category?: Reminder['category'];
  action: 'created' | 'triggered' | 'snoozed' | 'completed' | 'dismissed' | 'missed';
  performedAt: string; // ISO 8601
  deviceId: string;
  platform: PlatformType;
  metadata?: {
    snoozeDurationMinutes?: number;
    delayFromScheduledSeconds?: number;
    userNote?: string;
    scheduledAt?: string;
    recurrence?: RecurrenceRule;
  };
}

export interface TaskCompletionResult {
  success: boolean;
  nextScheduledAt: string | null;
  isCompleted: boolean;
}

export interface WorkingHoursConfig {
  enabled: boolean;
  start: string; // e.g. "09:00" in 24hr format
  end: string;   // e.g. "18:00" in 24hr format
  days: Array<1 | 2 | 3 | 4 | 5>; // Default Mon-Fri
  muteNonUrgentOutsideHours: boolean;
}

export interface NotificationSoundPreferences {
  low: string;
  medium: string;
  high: string;
  urgent: string;
}

export interface UserSettings {
  userId: string;
  theme: 'light' | 'dark' | 'system';
  timezone: string; // e.g., "America/New_York", "Asia/Kolkata"
  workingHours: WorkingHoursConfig;
  defaultSnoozeMinutes: number; // e.g., 5, 10, 15
  autoStartOnBoot: boolean; // Desktop (Tauri) autostart preference
  minimizeToTray: boolean;  // Desktop system tray behavior
  notificationSounds: NotificationSoundPreferences;
  doNotDisturb: boolean;
  fcmPushEnabled: boolean;
  localAlertsEnabled: boolean;
  lastSyncedAt?: string;
  updatedAt: string;
  version: number;
}

export interface DeviceRegistration {
  deviceId: string;
  userId: string;
  platform: PlatformType;
  deviceName: string;
  fcmToken?: string | null;
  appVersion: string;
  osVersion: string;
  lastActiveAt: string;
}
