/**
 * Dashboard Summary Metric Cards
 * Displays real-time operational KPI metrics: Dues Till Today, Last Day / High Priority Pending,
 * Overdue Alerts, and Completed This Month.
 */

import React from 'react';
import { Reminder } from '../../types/reminder';
import { isOverdue } from '../../services/recurrenceEngine';
import { isToday, parseISO, isThisMonth } from 'date-fns';
import { getReminderDueDate } from '../../utils/reminderDates';
import {
  Bell,
  AlertTriangle,
  ClockAlert,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';

interface DashboardSummaryProps {
  reminders: Reminder[];
  onSelectMetric?: (tabKey: 'today' | 'pending' | 'overdue' | 'completed') => void;
  activeFilter?: string;
}

export const DashboardSummary: React.FC<DashboardSummaryProps> = ({
  reminders,
  onSelectMetric,
  activeFilter,
}) => {
  const now = new Date();

  // Metrics computation
  const activeReminders = reminders.filter((r) => !r.isDeleted);

  const dueTodayCount = activeReminders.filter((r) => {
    if (r.status === 'completed' || r.status === 'dismissed') return false;
    const target = getReminderDueDate(r);
    return isToday(target);
  }).length;

  const highPriorityPendingCount = activeReminders.filter(
    (r) =>
      (r.priority === 'high' || r.priority === 'urgent') &&
      (r.status === 'pending' || r.status === 'snoozed')
  ).length;

  const overdueCount = activeReminders.filter((r) => isOverdue(r, now)).length;

  const completedThisMonthCount = activeReminders.filter(
    (r) => r.status === 'completed' && r.completedAt && isThisMonth(parseISO(r.completedAt))
  ).length;

  const metricCards = [
    {
      id: 'today',
      title: 'Dues Till Today',
      count: dueTodayCount,
      icon: Bell,
      color: 'text-blue-500 dark:text-blue-400',
      bgColor: 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/60',
      badge: 'Today',
      tabKey: 'today' as const,
    },
    {
      id: 'high-priority',
      title: 'Last Day / High Priority',
      count: highPriorityPendingCount,
      icon: AlertTriangle,
      color: 'text-orange-600 dark:text-orange-300',
      titleColor: 'text-orange-800 dark:text-orange-200',
      countColor: 'text-orange-950 dark:text-orange-100',
      badgeColor: 'bg-orange-200 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
      bgColor: 'bg-red-100 dark:bg-red-950/80 border-red-500 dark:border-red-500/80',
      badge: 'Action Required',
      tabKey: 'pending' as const,
    },
    {
      id: 'overdue',
      title: 'Overdue Alerts',
      count: overdueCount,
      icon: ClockAlert,
      color: 'text-rose-500 dark:text-rose-400',
      bgColor: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60',
      badge: overdueCount > 0 ? 'Urgent' : 'All Clear',
      tabKey: 'overdue' as const,
      pulse: overdueCount > 0,
    },
    {
      id: 'completed',
      title: 'Completed (Month)',
      count: completedThisMonthCount,
      icon: CheckCircle2,
      color: 'text-emerald-500 dark:text-emerald-400',
      bgColor: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60',
      badge: 'Archive',
      tabKey: 'completed' as const,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 md:gap-4">
      {metricCards.map((card) => {
        const Icon = card.icon;
        const isSelected = activeFilter === card.tabKey;

        return (
          <div
            key={card.id}
            onClick={() => onSelectMetric?.(card.tabKey)}
            className={`group relative flex flex-col justify-between p-4 rounded-xl border transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md active:scale-[0.98] ${
              card.bgColor
            } ${isSelected ? 'ring-2 ring-indigo-500 shadow-indigo-100 dark:shadow-none' : ''}`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-medium truncate ${card.titleColor || 'text-slate-500 dark:text-slate-400'}`}>
                {card.title}
              </span>
              <div className={`p-1.5 rounded-lg bg-white/70 dark:bg-slate-900/70 shadow-2xs ${card.color}`}>
                <Icon className={`w-4 h-4 ${card.pulse ? 'animate-bounce' : ''}`} />
              </div>
            </div>

            <div className="flex items-baseline justify-between mt-1">
              <div className={`text-2xl font-bold tracking-tight ${card.countColor || 'text-slate-900 dark:text-white'}`}>
                {card.count}
              </div>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  card.badgeColor ||
                  (card.id === 'overdue' && card.count > 0
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400')
                }`}
              >
                {card.badge}
              </span>
            </div>

            <div className="flex items-center mt-3 text-[11px] text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300">
              <TrendingUp className="w-3 h-3 mr-1" />
              <span>Tap to filter</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
