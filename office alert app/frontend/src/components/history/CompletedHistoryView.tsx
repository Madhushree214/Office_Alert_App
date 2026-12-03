import React, { useState } from 'react';
import { PageHeroBanner } from '../common/PageHeroBanner';
import { CategoryThumbnail } from '../common/CategoryThumbnail';
import { PAGE_BANNERS } from '../../constants/visualAssets';
import { Reminder, TaskLog } from '../../types/reminder';
import { format, parseISO } from 'date-fns';
import { calculateBestActiveAlertStreak } from '../../utils/recurrenceStreak';
import { HistoryRange, isDateInHistoryRange } from '../../utils/historyRange';
import {
  CheckCircle2,
  Calendar,
  Award,
  Search,
  Filter,
  Clock3,
  Trash2,
} from 'lucide-react';

interface CompletedHistoryViewProps {
  reminders: Reminder[];
  taskLogs: TaskLog[];
  onClearHistory: (taskLogIds: string[], completedReminderIds: string[]) => Promise<void>;
}

interface HistoryEntry {
  id: string;
  reminderId: string;
  title: string;
  category: Reminder['category'];
  date: string;
  status: 'completed' | 'pending';
  source?: 'taskLog' | 'completedReminder';
}

export const CompletedHistoryView: React.FC<CompletedHistoryViewProps> = ({
  reminders,
  taskLogs,
  onClearHistory,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [historyRange, setHistoryRange] = useState<HistoryRange>('all');
  const [showClearConfirmation, setShowClearConfirmation] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);
  const activeReminders = reminders.filter((reminder) => !reminder.isDeleted);
  const reminderById = new Map(activeReminders.map((reminder) => [reminder.id, reminder]));
  const completedEntries: HistoryEntry[] = taskLogs
    .filter((log) => log.action === 'completed')
    .map((log) => ({
      id: log.id,
      reminderId: log.reminderId,
      title: log.reminderTitle,
      category: log.category || reminderById.get(log.reminderId)?.category || 'general',
      date: log.performedAt,
      status: 'completed',
      source: 'taskLog',
    }));

  const loggedReminderIds = new Set(completedEntries.map((entry) => entry.reminderId));
  activeReminders
    .filter((reminder) => reminder.status === 'completed' && !loggedReminderIds.has(reminder.id))
    .forEach((reminder) => {
      completedEntries.push({
        id: reminder.id,
        reminderId: reminder.id,
        title: reminder.title,
        category: reminder.category,
        date: reminder.completedAt || reminder.updatedAt,
        status: 'completed',
        source: 'completedReminder',
      });
    });

  const pendingEntries: HistoryEntry[] = activeReminders
    .filter((reminder) => reminder.status === 'pending' || reminder.status === 'snoozed')
    .map((reminder) => ({
      id: reminder.id,
      reminderId: reminder.id,
      title: reminder.title,
      category: reminder.category,
      date: reminder.snoozedUntil || reminder.nextTriggerAt || reminder.scheduledAt,
      status: 'pending',
    }));

  const matchesSearch = (entry: HistoryEntry) =>
    entry.title.toLowerCase().includes(searchQuery.toLowerCase());
  const completedEntriesInRange = completedEntries
    .filter((entry) => isDateInHistoryRange(entry.date, historyRange))
    .sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime());
  const filteredCompleted = completedEntriesInRange.filter(matchesSearch);
  const filteredPending = pendingEntries.filter(matchesSearch);
  const activeStreak = calculateBestActiveAlertStreak(reminders, taskLogs);
  const selectedLogIds = completedEntriesInRange
    .filter((entry) => entry.source === 'taskLog')
    .map((entry) => entry.id);
  const selectedCompletedReminderIds = completedEntriesInRange
    .filter((entry) => entry.source === 'completedReminder')
    .map((entry) => entry.reminderId);
  const selectedRangeLabel = historyRange === 'all'
    ? 'all time'
    : historyRange === 'month'
      ? 'the last 30 days'
      : 'today';

  const handleClearHistory = async () => {
    if (isClearing || completedEntriesInRange.length === 0) return;
    setIsClearing(true);
    setClearError(null);
    try {
      await onClearHistory(selectedLogIds, selectedCompletedReminderIds);
      setShowClearConfirmation(false);
    } catch (error) {
      setClearError(
        error instanceof Error ? error.message : 'Could not clear the selected history.'
      );
    } finally {
      setIsClearing(false);
    }
  };

  const renderEntry = (entry: HistoryEntry) => {
    const isCompleted = entry.status === 'completed';
    const dateLabel = isCompleted ? 'Completed' : 'Due';
    const dateStr = format(parseISO(entry.date), 'EEEE, MMMM d, yyyy • h:mm a');

    return (
      <div
        key={entry.id}
        className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs transition hover:border-purple-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-purple-800"
      >
        {isCompleted ? (
          <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-emerald-500" />
        ) : (
          <Clock3 className="h-5 w-5 flex-shrink-0 text-amber-500" />
        )}
        <CategoryThumbnail category={entry.category} title={entry.title} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {entry.title}
            </h4>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                isCompleted
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
              }`}
            >
              {isCompleted ? 'Completed' : 'Pending'}
            </span>
          </div>
          <div className="flex items-center gap-1 pt-1 text-xs text-slate-500 dark:text-slate-400">
            <Calendar className="h-3.5 w-3.5" />
            <span>{dateLabel}: {dateStr}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeroBanner
        title={PAGE_BANNERS.history.title}
        subtitle={PAGE_BANNERS.history.subtitle}
        imageUrl={PAGE_BANNERS.history.imageUrl}
        imageAlt={PAGE_BANNERS.history.alt}
        badge={PAGE_BANNERS.history.badge}
        badgeIcon={<Award className="w-3.5 h-3.5 text-purple-300" />}
        accentColor="purple"
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <select
              aria-label="Completed history time range"
              value={historyRange}
              onChange={(event) => setHistoryRange(event.target.value as HistoryRange)}
              className="rounded-lg border border-white/20 bg-slate-950/50 px-3 py-2 text-xs font-semibold text-white outline-none focus:ring-2 focus:ring-purple-300"
            >
              <option value="all">All time</option>
              <option value="month">Last 30 days</option>
              <option value="today">Today</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setClearError(null);
                setShowClearConfirmation(true);
              }}
              disabled={completedEntriesInRange.length === 0 || isClearing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300/50 bg-red-600/90 px-3 py-2 text-xs font-bold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear History
            </button>
          </div>
        }
        stats={[
          { label: 'Completed Records', value: completedEntriesInRange.length },
          { label: 'Pending Records', value: pendingEntries.length },
          {
            label: 'Active Streak',
            value: `${activeStreak.count} ${activeStreak.unit}${activeStreak.count === 1 ? '' : 's'}`,
          },
        ]}
      />

      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search completed and pending..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-xs outline-none focus:ring-2 focus:ring-purple-500 dark:border-slate-700 dark:bg-slate-800 md:text-sm"
          />
        </div>
        <div className="flex items-center gap-2 self-end text-xs text-slate-500 sm:self-auto">
          <Filter className="h-4 w-4 text-slate-400" />
          <span>{filteredCompleted.length} completed · {filteredPending.length} pending</span>
        </div>
      </div>

      {clearError && (
        <p
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {clearError}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="space-y-3" aria-labelledby="completed-history-heading">
          <h3 id="completed-history-heading" className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Completed
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs dark:bg-emerald-950">{filteredCompleted.length}</span>
          </h3>
          {filteredCompleted.length > 0 ? (
            <div className="space-y-3">{filteredCompleted.map(renderEntry)}</div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">
              No completed records found.
            </p>
          )}
        </section>

        <section className="space-y-3" aria-labelledby="pending-history-heading">
          <h3 id="pending-history-heading" className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400">
            <Clock3 className="h-4 w-4" />
            Pending
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs dark:bg-amber-950">{filteredPending.length}</span>
          </h3>
          {filteredPending.length > 0 ? (
            <div className="space-y-3">{filteredPending.map(renderEntry)}</div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">
              No pending records found.
            </p>
          )}
        </section>
      </div>

      {showClearConfirmation && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="clear-history-title"
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-5 text-white shadow-2xl"
          >
            <h2 id="clear-history-title" className="text-lg font-bold">
              Clear completed history?
            </h2>
            <p className="text-sm text-slate-300">
              Permanently delete {completedEntriesInRange.length} completed record
              {completedEntriesInRange.length === 1 ? '' : 's'} from {selectedRangeLabel}?
              Pending and snoozed reminders will not be changed.
            </p>
            {clearError && (
              <p role="alert" className="text-sm text-red-300">{clearError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowClearConfirmation(false)}
                disabled={isClearing}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleClearHistory()}
                disabled={isClearing}
                className="rounded-lg bg-red-600 px-3 py-2 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {isClearing ? 'Deleting...' : 'Delete History'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
