/**
 * Reminder List View Component
 * Tabbed task manager with category thumbnails, avatars, priority indicators,
 * live countdowns, custom SVG empty-states, and one-click Mark Done checkboxes.
 */

import React, { useState } from 'react';
import { Reminder, TaskCompletionResult } from '../../types/reminder';
import { isOverdue } from '../../services/recurrenceEngine';
import { getLeadAlertOffsets } from '../../utils/leadAlerts';
import { getReminderDueDate } from '../../utils/reminderDates';
import { compareRemindersByUrgency } from '../../utils/reminderOrdering';
import { getFirestoreActionErrorMessage } from '../../utils/firestoreErrors';
import {
  format,
  formatDistanceToNow,
  isSameDay,
  isToday,
  parseISO,
  isFuture,
} from 'date-fns';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Repeat,
  Trash2,
  Edit2,
  LoaderCircle,
} from 'lucide-react';
import { CategoryThumbnail } from '../common/CategoryThumbnail';
import { EmptyStateIllustration, EmptyStateType } from '../common/EmptyStateIllustration';

export type TaskTab = 'all' | 'today' | 'date' | 'pending' | 'overdue' | 'completed';

interface ReminderListViewProps {
  reminders: Reminder[];
  activeTab: TaskTab;
  selectedDate?: Date | null;
  onTabChange: (tab: TaskTab) => void;
  onMarkDone: (reminder: Reminder) => Promise<TaskCompletionResult>;
  onEdit: (reminder: Reminder) => void;
  onDelete: (reminderId: string) => Promise<void>;
  onAddNew?: () => void;
}

export const ReminderListView: React.FC<ReminderListViewProps> = ({
  reminders,
  activeTab,
  selectedDate = null,
  onTabChange,
  onMarkDone,
  onEdit,
  onDelete,
  onAddNew,
}) => {
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [completionFeedback, setCompletionFeedback] = useState<string | null>(null);
  const now = new Date();

  // Filter logic
  const filteredReminders = reminders.filter((r) => {
    if (r.isDeleted) return false;
    const targetDate = getReminderDueDate(r);

    switch (activeTab) {
      case 'today':
        return r.status !== 'completed' && isToday(targetDate);
      case 'date':
        return selectedDate !== null && isSameDay(targetDate, selectedDate);
      case 'pending':
        return r.status === 'pending' || r.status === 'snoozed';
      case 'overdue':
        return isOverdue(r, now);
      case 'completed':
        return r.status === 'completed';
      case 'all':
      default:
        return r.status !== 'completed';
    }
  }).sort(compareRemindersByUrgency);

  const handleCheckboxClick = async (reminder: Reminder) => {
    if (processingId || reminder.status === 'completed') return;
    setActionError(null);
    setCompletionFeedback(null);
    setProcessingId(reminder.id);
    try {
      const result = await onMarkDone(reminder);
      setCompletionFeedback(
        result.nextScheduledAt
          ? `Marked done: ${reminder.title}. Next occurrence: ${format(
              parseISO(result.nextScheduledAt),
              'MMM d, h:mm a'
            )}.`
          : `Marked done: ${reminder.title}. It is now in Completed History.`
      );
    } catch (error) {
      setActionError(
        getFirestoreActionErrorMessage(
          error,
          'Could not mark this reminder done. Please try again.'
        )
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteClick = async (reminderId: string) => {
    if (processingId) return;
    setActionError(null);
    setCompletionFeedback(null);
    setProcessingId(reminderId);
    try {
      await onDelete(reminderId);
    } catch (error) {
      setActionError(
        getFirestoreActionErrorMessage(
          error,
          'Could not delete the alert. Please try again.'
        )
      );
    } finally {
      setProcessingId(null);
    }
  };

  const getPriorityBadge = (priority: Reminder['priority']) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-300 border-red-300 dark:border-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-700 dark:bg-orange-950/80 dark:text-orange-300 border-orange-300 dark:border-orange-800';
      case 'medium':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border-blue-300 dark:border-blue-800';
      case 'low':
      default:
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700';
    }
  };

  const getRecurrenceBadge = (recurrence?: Reminder['recurrence'] | null) => {
    if (!recurrence) return null;
    const label =
      recurrence.frequency.charAt(0).toUpperCase() + recurrence.frequency.slice(1);
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
        <Repeat className="w-3 h-3 text-indigo-500" />
        {label}
      </span>
    );
  };

  const renderTimingStatus = (reminder: Reminder) => {
    const isCompleted = reminder.status === 'completed';
    if (isCompleted && reminder.completedAt) {
      return (
        <span className="text-xs text-slate-400">
          Completed {format(parseISO(reminder.completedAt), 'MMM d, h:mm a')}
        </span>
      );
    }

    const targetDate = getReminderDueDate(reminder);
    const overdue = isOverdue(reminder, now);

    if (overdue) {
      return (
        <span className="flex items-center text-xs font-semibold text-rose-600 dark:text-rose-400">
          <AlertCircle className="w-3.5 h-3.5 mr-1" />
          Overdue by {formatDistanceToNow(targetDate)}
        </span>
      );
    }

    if (isFuture(targetDate)) {
      return (
        <span className="flex items-center text-xs text-slate-500 dark:text-slate-400">
          <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" />
          Due {formatDistanceToNow(targetDate, { addSuffix: true })} (
          {format(targetDate, 'h:mm a')})
        </span>
      );
    }

    return (
      <span className="text-xs text-slate-400">
        {format(targetDate, 'MMM d, h:mm a')}
      </span>
    );
  };

  const defaultTabs: Array<{ key: TaskTab; label: string }> = [
    { key: 'all', label: 'All Upcoming' },
    { key: 'today', label: 'Dues Till Today' },
    { key: 'pending', label: 'Last Day / High Priority' },
    { key: 'overdue', label: 'Overdue' },
    { key: 'completed', label: 'Completed' },
  ];
  const tabs: Array<{ key: TaskTab; label: string }> = selectedDate
    ? [
        { key: 'date', label: format(selectedDate, 'EEE, MMM d') },
        ...defaultTabs,
      ]
    : defaultTabs;
  const isDateView = activeTab === 'date' && selectedDate !== null;

  return (
    <div className="w-full space-y-4">
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {actionError}
        </div>
      )}
      {completionFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {completionFeedback}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex space-x-1 border-b border-slate-200 dark:border-slate-800 pb-1 overflow-x-auto scrollbar-none">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => onTabChange(tab.key)}
              className={`px-3.5 py-2 text-xs md:text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${
                isActive
                  ? tab.key === 'pending'
                    ? 'bg-red-600 text-white shadow-sm ring-1 ring-red-400'
                    : 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Task List Items / Empty States */}
      {filteredReminders.length === 0 ? (
        <EmptyStateIllustration
          type={activeTab === 'date' ? 'all' : activeTab as EmptyStateType}
          title={isDateView ? 'No tasks scheduled for this date' : undefined}
          description={
            isDateView
              ? `There are no reminders scheduled for ${format(selectedDate, 'MMMM d, yyyy')}.`
              : undefined
          }
          onAction={onAddNew}
          actionLabel="Create Alert"
        />
      ) : (
        <div className="space-y-3">
          {filteredReminders.map((reminder) => {
            const isCompleted = reminder.status === 'completed';
            const isSnoozed = reminder.status === 'snoozed';
            const isProcessing = processingId === reminder.id;

            return (
              <div
                key={reminder.id}
                className={`group relative flex items-start justify-between p-4 rounded-2xl border transition-all duration-150 ${
                  isCompleted
                    ? 'bg-slate-50/80 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/80 opacity-75'
                    : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 shadow-xs hover:border-indigo-400 dark:hover:border-indigo-700 hover:shadow-md'
                }`}
              >
                {/* Checkbox, Thumbnail & Details */}
                <div className="flex items-start space-x-3.5 flex-1 min-w-0 pr-2">
                  {/* Mark Done Checkbox */}
                  <button
                    onClick={() => handleCheckboxClick(reminder)}
                    disabled={isProcessing || processingId !== null || isCompleted}
                    aria-label={
                      isCompleted
                        ? `${reminder.title} is completed`
                        : isProcessing
                          ? `Saving completion for ${reminder.title}`
                          : `Mark ${reminder.title} done`
                    }
                    title={
                      isCompleted
                        ? 'Already completed'
                        : isProcessing
                          ? 'Saving completion'
                          : 'Mark done'
                    }
                    aria-pressed={isCompleted}
                    className={`mt-1 flex-shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                      isCompleted
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : isProcessing
                          ? 'border-indigo-400 text-indigo-500'
                          : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500 dark:hover:border-emerald-400 text-transparent hover:text-emerald-500'
                    }`}
                  >
                    {isProcessing ? (
                      <LoaderCircle className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 fill-current stroke-white" />
                    )}
                  </button>

                  {/* Distinct Category Thumbnail Icon/Illustration */}
                  <CategoryThumbnail
                    category={reminder.category}
                    title={reminder.title}
                    size="md"
                  />

                  {/* Text Details */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-sm md:text-base font-semibold leading-tight text-slate-900 dark:text-white truncate ${
                          isCompleted ? 'line-through text-slate-400 dark:text-slate-500' : ''
                        }`}
                      >
                        {reminder.title}
                      </span>

                      {/* Priority Tag */}
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${getPriorityBadge(
                          reminder.priority
                        )}`}
                      >
                        {reminder.priority}
                      </span>

                      {/* Recurrence Badge */}
                      {getRecurrenceBadge(reminder.recurrence)}

                      {/* Snoozed Tag */}
                      {isSnoozed && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                          Snoozed
                        </span>
                      )}
                    </div>

                    {reminder.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {reminder.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-0.5">
                      {renderTimingStatus(reminder)}

                      {getLeadAlertOffsets(reminder).some((offset) => offset > 0) ? (
                        <span className="text-[11px] text-indigo-500 dark:text-indigo-400">
                          • Alerts:{' '}
                          {getLeadAlertOffsets(reminder)
                            .filter((offset) => offset > 0)
                            .map((offset) => offset >= 1440
                              ? `${offset / 1440}d`
                              : offset >= 60
                                ? `${offset / 60}h`
                                : `${offset}m`)
                            .join(', ')} before
                        </span>
                      ) : null}

                    </div>
                  </div>
                </div>

                {/* Quick Item Actions */}
                <div className="flex items-center space-x-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => onEdit(reminder)}
                    disabled={isProcessing}
                    aria-label={`Edit ${reminder.title}`}
                    title="Edit reminder"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => void handleDeleteClick(reminder.id)}
                    disabled={isProcessing}
                    aria-label={`Delete ${reminder.title}`}
                    title="Delete reminder"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
