/**
 * Active Alert Overlay Component
 * Non-missable popup banner/modal with pulsing priority animations, sound controls,
 * instant Mark Done, and Snooze (10m / 30m / 1h) buttons.
 */

import React, { useEffect, useState } from 'react';
import { Reminder, TaskCompletionResult } from '../../types/reminder';
import { notificationManager } from '../../services/notificationManager';
import { soundService } from '../../services/soundService';
import { getFirestoreActionErrorMessage } from '../../utils/firestoreErrors';
import {
  BellRing,
  CheckCircle,
  Clock,
  Volume2,
  VolumeX,
  Flame,
  X,
} from 'lucide-react';

interface ActiveAlertOverlayProps {
  userId: string;
  onComplete: (reminder: Reminder) => Promise<TaskCompletionResult>;
}

export const ActiveAlertOverlay: React.FC<ActiveAlertOverlayProps> = ({ userId, onComplete }) => {
  const [activeAlerts, setActiveAlerts] = useState<Reminder[]>([]);
  const [isMuted, setIsMuted] = useState(soundService.getMuted());
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    // Listen to notificationManager's active trigger queue
    const unsubscribe = notificationManager.subscribeToAlerts((alerts) => {
      setActiveAlerts(alerts);
    });

    return () => unsubscribe();
  }, []);

  if (activeAlerts.length === 0) return null;

  const currentAlert = activeAlerts[0];
  const isUrgent = currentAlert.priority === 'urgent';
  const isHigh = currentAlert.priority === 'high';
  const isPriorityAlarm = isUrgent || isHigh;

  const toggleSound = () => {
    const nextMute = !isMuted;
    soundService.setMuted(nextMute);
    setIsMuted(nextMute);
  };

  const handleMarkDone = async () => {
    if (isBusy) return;
    try {
      setIsBusy(true);
      setActionError(null);
      soundService.stopAlarm();
      await onComplete(currentAlert);
      notificationManager.dismissActiveAlert(currentAlert.id);
    } catch (err) {
      console.error('Error completing reminder:', err);
      setActionError(
        getFirestoreActionErrorMessage(
          err,
          'Could not complete this reminder. Check your connection and try again.'
        )
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSnooze = async (minutes: 10 | 30 | 60) => {
    if (isBusy) return;
    try {
      setIsBusy(true);
      setActionError(null);
      soundService.stopAlarm();
      await notificationManager.snoozeReminder(
        userId,
        currentAlert.id,
        minutes
      );
    } catch (err) {
      console.error('Error snoozing reminder:', err);
      setActionError(
        err instanceof Error
          ? `Could not snooze this reminder: ${err.message}`
          : 'Could not snooze this reminder. Check your connection and try again.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleBackToApp = () => {
    soundService.stopAlarm();
    notificationManager.dismissActiveAlert(currentAlert.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
      <div
        className={`relative w-full max-w-lg overflow-hidden rounded-3xl border shadow-2xl transition-all duration-300 ${
          isPriorityAlarm
            ? 'border-red-500 bg-slate-900 ring-4 ring-red-500/30 shadow-red-500/20 animate-pulse-subtle'
            : 'border-indigo-500/60 bg-slate-900 ring-4 ring-indigo-500/20'
        }`}
      >
        {/* Pulsing Alert Top Bar */}
        <div
          className={`px-6 py-4 flex items-center justify-between text-white ${
            isUrgent
              ? 'bg-red-700'
              : isHigh
              ? 'bg-amber-600'
              : 'bg-indigo-600'
          }`}
        >
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-black/20 rounded-xl">
              {isPriorityAlarm ? (
                <Flame className="w-6 h-6 text-white animate-bounce" />
              ) : (
                <BellRing className="w-6 h-6 text-white" />
              )}
            </div>
            <div>
              <span className="text-[11px] font-extrabold tracking-widest uppercase opacity-90">
                {currentAlert.priority} Attention Needed
              </span>
              <h2 className="text-lg md:text-xl font-bold leading-tight line-clamp-1">
                {currentAlert.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleSound}
              aria-label="Toggle alert sound"
              title={isMuted ? 'Unmute alert sound' : 'Mute alert sound'}
              className="p-2 transition rounded-xl bg-black/20 hover:bg-black/40 active:scale-95 text-white"
            >
              {isMuted ? <VolumeX className="w-5 h-5 text-red-200" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <button
              onClick={handleBackToApp}
              disabled={isBusy}
              aria-label="Close alert and return to app"
              title="Close alert"
              className="p-2 transition rounded-xl bg-black/20 hover:bg-black/40 active:scale-95 text-white disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Alert Details */}
        <div className="p-6 space-y-4">
          {currentAlert.description ? (
            <p className="p-3.5 text-sm text-slate-200 bg-slate-800/80 rounded-2xl border border-slate-700/60 leading-relaxed">
              {currentAlert.description}
            </p>
          ) : (
            <p className="text-xs text-slate-400 italic">No additional task notes provided.</p>
          )}

          <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
            <span className="flex items-center">
              <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" />
              Triggered: {new Date(currentAlert.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            {activeAlerts.length > 1 && (
              <span className="px-2.5 py-1 text-[11px] font-bold rounded-full bg-slate-800 text-indigo-400 border border-slate-700">
                +{activeAlerts.length - 1} more alert{activeAlerts.length > 2 ? 's' : ''} in queue
              </span>
            )}
          </div>

          {/* Action Hub */}
          <div className="pt-2 space-y-3">
            {actionError && (
              <p
                role="alert"
                className="rounded-xl border border-red-800 bg-red-950/60 p-3 text-xs text-red-200"
              >
                {actionError}
              </p>
            )}
            <button
              type="button"
              onClick={handleMarkDone}
              disabled={isBusy}
              className="w-full flex items-center justify-center py-4 px-5 text-base font-bold text-white transition rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] shadow-lg shadow-emerald-950/40 disabled:opacity-50"
            >
              <CheckCircle className="w-5 h-5 mr-2" />
              {isBusy ? 'Saving...' : 'Mark Done'}
            </button>

            {/* Snooze Options */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleSnooze(10)}
                disabled={isBusy}
                className="flex items-center justify-center py-2.5 px-3 text-xs font-semibold transition rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 active:scale-95 disabled:opacity-50"
              >
                <Clock className="w-3.5 h-3.5 mr-1 text-amber-400" />
                10m Snooze
              </button>
              <button
                type="button"
                onClick={() => handleSnooze(30)}
                disabled={isBusy}
                className="flex items-center justify-center py-2.5 px-3 text-xs font-semibold transition rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 active:scale-95 disabled:opacity-50"
              >
                <Clock className="w-3.5 h-3.5 mr-1 text-amber-400" />
                30m Snooze
              </button>
              <button
                type="button"
                onClick={() => handleSnooze(60)}
                disabled={isBusy}
                className="flex items-center justify-center py-2.5 px-3 text-xs font-semibold transition rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 active:scale-95 disabled:opacity-50"
              >
                <Clock className="w-3.5 h-3.5 mr-1 text-amber-400" />
                1h Snooze
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
