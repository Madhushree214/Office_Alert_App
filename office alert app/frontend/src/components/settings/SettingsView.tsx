import React, { useState } from 'react';
import { PageHeroBanner } from '../common/PageHeroBanner';
import { UserAvatar } from '../common/UserAvatar';
import { PAGE_BANNERS } from '../../constants/visualAssets';
import { notificationManager } from '../../services/notificationManager';
import { soundService } from '../../services/soundService';
import {
  Settings,
  Volume2,
  Bell,
  Laptop,
  Smartphone,
  ShieldCheck,
  Play,
  Moon,
  Sun,
  HardDrive,
  KeyRound,
  LogOut,
} from 'lucide-react';

interface SettingsViewProps {
  userEmail: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onSignOut: () => void;
  onChangePassword: () => void;
  onRetryPasswordReminder: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  userEmail,
  darkMode,
  onToggleDarkMode,
  isMuted,
  onToggleMute,
  onSignOut,
  onChangePassword,
  onRetryPasswordReminder,
}) => {
  const [minimizeToTray, setMinimizeToTray] = useState(true);
  const [autoStart, setAutoStart] = useState(true);
  const [soundFeedback, setSoundFeedback] = useState<string | null>(null);
  const [passwordReminderFeedback, setPasswordReminderFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const [retryingPasswordReminder, setRetryingPasswordReminder] = useState(false);
  const [passwordReminderSaved, setPasswordReminderSaved] = useState(false);

  const platform = notificationManager.getPlatform();
  const deviceId = notificationManager.getDeviceId();

  const handleTestSound = (priority: 'low' | 'medium' | 'high' | 'urgent') => {
    soundService.playAlert(priority);
    setSoundFeedback(`Played ${priority} priority synthesized audio chime.`);
    setTimeout(() => setSoundFeedback(null), 3000);
  };

  const handleTestNotification = async () => {
    await notificationManager.dispatchAlert({
      id: 'test_notification',
      userId: 'test_user',
      title: 'Enterprise Alert System Test',
      description: 'Cross-platform notification pipeline verified successfully.',
      category: 'general',
      priority: 'high',
      status: 'pending',
      scheduledAt: new Date().toISOString(),
      isRecurring: false,
      notificationConfig: { soundEnabled: true, vibrate: true, sticky: false },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdByDeviceId: deviceId,
      lastUpdatedByDeviceId: deviceId,
      version: 1,
      isDeleted: false,
    });
    setSoundFeedback('OS native notification dispatched!');
    setTimeout(() => setSoundFeedback(null), 3000);
  };

  const handleRetryPasswordReminder = async () => {
    setRetryingPasswordReminder(true);
    setPasswordReminderFeedback(null);
    try {
      await onRetryPasswordReminder();
      setPasswordReminderSaved(true);
      setPasswordReminderFeedback({
        message: 'Reminder schedule saved. The confirmation email is queued.',
        isError: false,
      });
    } catch (cause) {
      console.error('Could not retry password reminder setup:', cause);
      const code =
        typeof cause === 'object' &&
        cause !== null &&
        'code' in cause &&
        typeof cause.code === 'string'
          ? `${cause.code}: `
          : '';
      const message =
        cause instanceof Error
          ? cause.message
          : 'Unknown error. Check your connection and try again.';
      setPasswordReminderFeedback({
        message: `Could not save the reminder schedule. ${code}${message}`,
        isError: true,
      });
    } finally {
      setRetryingPasswordReminder(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Visual Page Hero Banner with System Configuration Image */}
      <PageHeroBanner
        title={PAGE_BANNERS.settings.title}
        subtitle={PAGE_BANNERS.settings.subtitle}
        imageUrl={PAGE_BANNERS.settings.imageUrl}
        imageAlt={PAGE_BANNERS.settings.alt}
        badge={PAGE_BANNERS.settings.badge}
        badgeIcon={<Settings className="w-3.5 h-3.5 text-blue-300" />}
        accentColor="blue"
        stats={[
          { label: 'Platform Engine', value: platform === 'tauri_desktop' ? 'Tauri v2 Desktop' : 'Capacitor v6' },
          { label: 'Sync State', value: 'Connected', change: 'Online' },
          { label: 'Audio Engine', value: isMuted ? 'Muted' : 'Web Audio API' },
        ]}
      />

      {/* User Profile Card with Circular Avatar */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <UserAvatar name={userEmail} size="xl" status="online" />
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {userEmail.split('@')[0]}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {userEmail}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                Workspace Admin
              </span>
              <span className="text-[11px] text-slate-400">
                Device ID: {deviceId.substring(0, 14)}...
              </span>
            </div>
          </div>
        </div>

        <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            onClick={onToggleDarkMode}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            <span>{darkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}</span>
          </button>
          <div className="flex flex-col gap-2">
            <button
              onClick={onSignOut}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-950/70 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
            <button
              onClick={onChangePassword}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition"
            >
              <KeyRound className="w-4 h-4" />
              <span>Change Password</span>
            </button>
          </div>
        </div>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900 dark:bg-amber-950/30 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
            Recover a recent password-change email
          </h4>
          <p className="mt-1 max-w-2xl text-xs text-amber-800 dark:text-amber-300">
            Use this only if you recently changed your password and saw a reminder-save warning. It saves the schedule now without changing your password again.
          </p>
          {passwordReminderFeedback && (
            <p
              role={passwordReminderFeedback.isError ? 'alert' : 'status'}
              className={`mt-2 text-xs ${
                passwordReminderFeedback.isError
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {passwordReminderFeedback.message}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleRetryPasswordReminder}
          disabled={retryingPasswordReminder || passwordReminderSaved}
          className="shrink-0 rounded-xl bg-amber-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-amber-600 dark:hover:bg-amber-500"
        >
          {retryingPasswordReminder
            ? 'Saving…'
            : passwordReminderSaved
              ? 'Email queued'
              : 'Retry reminder setup'}
        </button>
      </section>

      {/* System Tray & Native Packaging Configuration */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Desktop Wrapper Controls */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Laptop className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Desktop System Tray (Tauri v2)
              </h4>
              <p className="text-xs text-slate-500">
                Close-to-tray & background persistence
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 cursor-pointer">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Minimize to System Tray on Window Close
              </span>
              <input
                type="checkbox"
                checked={minimizeToTray}
                onChange={(e) => setMinimizeToTray(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 cursor-pointer">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Autostart on Operating System Login (08:30 Server Ready)
              </span>
              <input
                type="checkbox"
                checked={autoStart}
                onChange={(e) => setAutoStart(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
            </label>
          </div>
        </div>

        {/* Audio Synthesis & Notification Diagnostics */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <Volume2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Audio & Notification Diagnostic
              </h4>
              <p className="text-xs text-slate-500">
                Web Audio synthesizer chime test
              </p>
            </div>
          </div>

          {soundFeedback && (
            <div className="p-2.5 text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 rounded-xl">
              {soundFeedback}
            </div>
          )}

          <div className="space-y-2 pt-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Test Synthesized Alert Chimes:
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleTestSound('high')}
                className="flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-xl bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800 hover:bg-orange-100 transition"
              >
                <Play className="w-3.5 h-3.5" />
                <span>High Chime</span>
              </button>
              <button
                onClick={() => handleTestSound('urgent')}
                className="flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-xl bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 hover:bg-red-100 transition"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Urgent Chime</span>
              </button>
            </div>

            <button
              onClick={handleTestNotification}
              className="w-full mt-2 py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Send Test Native OS Notification</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
