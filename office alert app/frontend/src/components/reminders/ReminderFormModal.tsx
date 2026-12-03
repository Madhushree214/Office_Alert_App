/**
 * Reminder Creation & Editing Form Modal / Bottom-Sheet
 * Responsive dialog configuring Title, Category, Priority, Timestamps,
 * Recurrence Rules, Skip Weekends, and Lead-Time Advance Alerts.
 */

import React, { useState, useEffect } from 'react';
import { Reminder, PriorityLevel, RecurrenceFrequency } from '../../types/reminder';
import { buildRecurrenceRule } from '../../utils/recurrenceRules';
import { getLeadAlertOffsets } from '../../utils/leadAlerts';
import { format, isBefore, isValid, parseISO, startOfDay } from 'date-fns';
import {
  X,
  Calendar,
  Clock,
  Repeat,
  BellRing,
  Check,
  AlertCircle,
} from 'lucide-react';

interface ReminderFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (reminderData: Partial<Reminder>) => Promise<void>;
  editingReminder?: Reminder | null;
}

export const ReminderFormModal: React.FC<ReminderFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingReminder,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Reminder['category']>('general');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [dateStr, setDateStr] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [timeStr, setTimeStr] = useState('10:00');
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('daily');
  const [skipWeekends, setSkipWeekends] = useState(true);
  const [selectedDays, setSelectedDays] = useState<Array<0 | 1 | 2 | 3 | 4 | 5 | 6>>([1, 2, 3, 4, 5]);
  const [dayOfMonth, setDayOfMonth] = useState<number>(1);
  const [preferLastWorkingDay, setPreferLastWorkingDay] = useState(true);
  const [leadAlertOffsets, setLeadAlertOffsets] = useState<number[]>([15]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (editingReminder) {
      setTitle(editingReminder.title);
      setDescription(editingReminder.description || '');
      setCategory(editingReminder.category);
      setPriority(editingReminder.priority);
      const parsed = parseISO(editingReminder.scheduledAt);
      setDateStr(format(parsed, 'yyyy-MM-dd'));
      setTimeStr(format(parsed, 'HH:mm'));
      setIsRecurring(editingReminder.isRecurring);
      if (editingReminder.recurrence) {
        setFrequency(editingReminder.recurrence.frequency);
        setSkipWeekends(Boolean(editingReminder.recurrence.skipWeekends));
        setSelectedDays(editingReminder.recurrence.daysOfWeek || [1]);
        setDayOfMonth(editingReminder.recurrence.dayOfMonth || 1);
        setPreferLastWorkingDay(Boolean(editingReminder.recurrence.preferLastWorkingDay));
      }
      setLeadAlertOffsets(getLeadAlertOffsets(editingReminder));
    } else {
      // Reset form
      setTitle('');
      setDescription('');
      setCategory('general');
      setPriority('medium');
      setDateStr(format(new Date(), 'yyyy-MM-dd'));
      setTimeStr('10:00');
      setIsRecurring(false);
      setFrequency('daily');
      setSkipWeekends(true);
      setSelectedDays([1, 2, 3, 4, 5]);
      setDayOfMonth(1);
      setPreferLastWorkingDay(true);
      setLeadAlertOffsets([15]);
    }
  }, [editingReminder, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (!dateStr || !timeStr) {
      setSaveError('Choose both a date and time before saving this reminder.');
      return;
    }

    const scheduledDateTime = parseISO(`${dateStr}T${timeStr}`);
    if (!isValid(scheduledDateTime)) {
      setSaveError('Choose a valid date and time before saving this reminder.');
      return;
    }
    if (!editingReminder && isBefore(startOfDay(scheduledDateTime), startOfDay(new Date()))) {
      setSaveError('New reminders cannot be scheduled for a past date.');
      return;
    }

    let timeoutId: number | undefined;
    try {
      setIsSubmitting(true);
      setSaveError(null);
      const selectedLeadAlertOffsets = leadAlertOffsets.length > 0 ? leadAlertOffsets : [0];
      const primaryLeadAlertOffset = Math.max(...selectedLeadAlertOffsets);

      const payload: Partial<Reminder> = {
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        scheduledAt: scheduledDateTime.toISOString(),
        leadAlertMinutes: primaryLeadAlertOffset,
        leadAlertOffsets: selectedLeadAlertOffsets,
        isRecurring,
        recurrence: isRecurring
          ? buildRecurrenceRule(frequency, {
              skipWeekends,
              daysOfWeek: selectedDays,
              dayOfMonth,
              preferLastWorkingDay,
            })
          : null,
        notificationConfig: {
          soundEnabled: true,
          soundName: priority === 'urgent'
            ? 'urgent_double_ring'
            : priority === 'high'
              ? 'alert_loud'
              : 'bell_chime',
          vibrate: true,
          sticky: priority === 'high' || priority === 'urgent',
        },
      };

      await Promise.race([
        onSave(payload),
        new Promise<never>((_, reject) => {
          timeoutId = window.setTimeout(
            () => reject(new Error(
              'No confirmation from Firebase after 15 seconds. Check that the phone is online and Airplane mode is off. The change may still sync when the connection returns; check the reminder list before trying again.'
            )),
            15000
          );
        }),
      ]);
      onClose();
    } catch (err) {
      console.error('Failed to save reminder:', err);
      setSaveError(err instanceof Error ? err.message : 'Could not save this reminder. Check your connection and try again.');
    } finally {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      setIsSubmitting(false);
    }
  };

  const toggleDayOfWeek = (day: 0 | 1 | 2 | 3 | 4 | 5 | 6) => {
    if (selectedDays.includes(day)) {
      if (selectedDays.length > 1) {
        setSelectedDays(selectedDays.filter((d) => d !== day));
      }
    } else {
      setSelectedDays([...selectedDays, day].sort());
    }
  };

  const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const isTodayOnly = isRecurring && frequency === 'today';
  const earliestDate = format(new Date(), 'yyyy-MM-dd');

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
      <div className="w-full max-w-xl max-h-[92vh] sm:max-h-[85vh] flex flex-col bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {editingReminder ? 'Edit Reminder' : 'New Office Alert'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure cross-device notification schedule & priority
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body (Scrollable) */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Title */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Daily Stand-up Call or Server Maintenance"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Add agenda links, checklist items, or notes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
            />
          </div>

          {/* Category & Priority Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Reminder['category'])}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option value="general">General</option>
                <option value="standup">Standup</option>
                <option value="server">Server Ops</option>
                <option value="reporting">Weekly Report</option>
                <option value="bills">Bills & Accounts</option>
                <option value="birthday">Birthday</option>
                <option value="health_water">Health & Break</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option value="low">Low (Gentle Chime)</option>
                <option value="medium">Medium (Standard Chime)</option>
                <option value="high">High (Persistent Alarm)</option>
                <option value="urgent">Urgent (Continuous Alarm)</option>
              </select>
            </div>
          </div>

          {/* Date & Time Picker */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="flex items-center text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                <Calendar className="w-3.5 h-3.5 mr-1 text-slate-400" />
                Date *
              </label>
              <input
                type="date"
                required
                min={editingReminder ? undefined : earliestDate}
                value={dateStr}
                onChange={(e) => {
                  setDateStr(e.target.value);
                  setSaveError(null);
                }}
                disabled={isTodayOnly}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>

            <div>
              <label className="flex items-center text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" />
                Time *
              </label>
              <input
                type="time"
                required
                value={timeStr}
                onChange={(e) => {
                  setTimeStr(e.target.value);
                  setSaveError(null);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>

          {/* Lead Alert Advance Time */}
          <fieldset>
            <legend className="flex items-center text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              <BellRing className="w-3.5 h-3.5 mr-1 text-indigo-500" />
              Lead-Time Advance Alerts
            </legend>
            <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">
              Select one or more times. Each selected time will send its own alert.
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {[
                { minutes: 0, label: 'At scheduled time' },
                { minutes: 10, label: '10 minutes before' },
                { minutes: 15, label: '15 minutes before' },
                { minutes: 60, label: '1 hour before' },
                { minutes: 1440, label: '1 day before' },
                { minutes: 2880, label: '2 days before (Payroll)' },
                { minutes: 4320, label: '3 days before (Bill Payments)' },
              ].map(({ minutes, label }) => (
                <label
                  key={minutes}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:text-slate-300"
                >
                  <input
                    type="checkbox"
                    checked={leadAlertOffsets.includes(minutes)}
                    onChange={(event) => {
                      setLeadAlertOffsets((selected) => {
                        if (event.target.checked) {
                          return [...selected, minutes];
                        }
                        const remaining = selected.filter((offset) => offset !== minutes);
                        return remaining.length > 0 ? remaining : [0];
                      });
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {/* Recurrence Settings */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Repeat className="w-4 h-4 text-indigo-500" />
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Recurring Task
                </span>
              </div>
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded-md focus:ring-indigo-500"
              />
            </div>

            {isRecurring && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-3 animate-fade-in">
                {/* Frequency Selector */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {(['today', 'daily', 'weekly', 'monthly', 'yearly'] as RecurrenceFrequency[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        setFrequency(f);
                        if (f === 'today') setDateStr(format(new Date(), 'yyyy-MM-dd'));
                      }}
                      className={`py-1.5 text-xs font-semibold rounded-lg capitalize border transition ${
                        frequency === f
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                {frequency === 'today' && (
                  <p className="text-xs text-indigo-600 dark:text-indigo-300">
                    One-time reminder for today. Tap Mark Done after the alert to move it to Completed. It will not repeat.
                  </p>
                )}

                {/* Daily Sub-options: Skip Weekends */}
                {frequency === 'daily' && (
                  <label className="flex items-center space-x-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={skipWeekends}
                      onChange={(e) => setSkipWeekends(e.target.checked)}
                      className="w-4 h-4 text-indigo-600 rounded-md focus:ring-indigo-500"
                    />
                    <span>Skip Weekends (Monday – Friday only)</span>
                  </label>
                )}

                {/* Weekly Sub-options: Day of Week Picker */}
                {frequency === 'weekly' && (
                  <div>
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      Repeat on Days:
                    </span>
                    <div className="flex justify-between gap-1">
                      {dayNames.map((name, index) => {
                        const dayNum = index as 0 | 1 | 2 | 3 | 4 | 5 | 6;
                        const isSelected = selectedDays.includes(dayNum);
                        return (
                          <button
                            key={index}
                            type="button"
                            onClick={() => toggleDayOfWeek(dayNum)}
                            className={`w-8 h-8 rounded-full text-xs font-bold transition ${
                              isSelected
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Monthly Sub-options: Day of Month & Working Day Adjustment */}
                {frequency === 'monthly' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-600 dark:text-slate-300">
                        Day of month:
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={31}
                        value={dayOfMonth}
                        onChange={(e) => setDayOfMonth(Math.min(31, Math.max(1, Number(e.target.value))))}
                        className="w-16 px-2 py-1 text-center text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <label className="flex items-center space-x-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preferLastWorkingDay}
                        onChange={(e) => setPreferLastWorkingDay(e.target.checked)}
                        className="w-4 h-4 text-indigo-600 rounded-md focus:ring-indigo-500"
                      />
                      <span>Auto-adjust to Friday if falls on weekend (Payroll/Bills)</span>
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>

          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Action Footer */}
          <div className="pt-2 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !title.trim() || !dateStr || !timeStr}
              className="inline-flex items-center px-5 py-2.5 text-xs md:text-sm font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/20 active:scale-95 transition disabled:opacity-50"
            >
              <Check className="w-4 h-4 mr-1.5" />
              {isSubmitting ? 'Saving...' : editingReminder ? 'Update Alert' : 'Save Reminder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
