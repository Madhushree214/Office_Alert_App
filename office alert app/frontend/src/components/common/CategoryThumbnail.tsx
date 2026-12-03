import React from 'react';
import { Reminder } from '../../types/reminder';
import {
  Server,
  Users,
  CreditCard,
  DollarSign,
  Gift,
  Droplet,
  FileBarChart,
  Bell,
  Clock,
  Sparkles,
  Zap,
} from 'lucide-react';

export interface CategoryThumbnailProps {
  category: Reminder['category'] | string;
  title?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const CategoryThumbnail: React.FC<CategoryThumbnailProps> = ({
  category,
  title = '',
  size = 'md',
  className = '',
}) => {
  // Determine if title indicates server on vs off, salary, etc.
  const lowerTitle = title.toLowerCase();
  const isServer = category === 'server' || lowerTitle.includes('server');
  const isServerOn = isServer && (lowerTitle.includes('on') || lowerTitle.includes('morning'));
  const isServerOff = isServer && (lowerTitle.includes('off') || lowerTitle.includes('evening'));
  const isSalary =
    category === 'bills' && (lowerTitle.includes('salary') || lowerTitle.includes('payroll')) ||
    lowerTitle.includes('salary') ||
    lowerTitle.includes('payroll');
  const isStandup = category === 'standup' || lowerTitle.includes('stand-up') || lowerTitle.includes('standup');
  const isBirthday = category === 'birthday' || lowerTitle.includes('birthday');
  const isBill = category === 'bills' || lowerTitle.includes('bill') || lowerTitle.includes('payment');
  const isHealth = category === 'health_water' || lowerTitle.includes('water') || lowerTitle.includes('health');
  const isReport = category === 'reporting' || lowerTitle.includes('report');

  const sizeClasses = {
    sm: 'w-8 h-8 rounded-lg',
    md: 'w-11 h-11 rounded-xl',
    lg: 'w-14 h-14 rounded-2xl',
  };

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-7 h-7',
  };

  // 1. Server ON / OFF
  if (isServer) {
    if (isServerOff) {
      return (
        <div
          className={`${sizeClasses[size]} flex items-center justify-center bg-rose-500/10 dark:bg-rose-950/40 border border-rose-500/30 text-rose-500 shadow-xs relative overflow-hidden flex-shrink-0 ${className}`}
          title="Server Shutdown Alert"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-rose-500/15 to-transparent pointer-events-none" />
          <Server className={`${iconSizes[size]} text-rose-600 dark:text-rose-400`} />
          <span className="absolute bottom-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-1 ring-white dark:ring-slate-900" />
        </div>
      );
    }
    return (
      <div
        className={`${sizeClasses[size]} flex items-center justify-center bg-emerald-500/10 dark:bg-emerald-950/40 border border-emerald-500/30 text-emerald-500 shadow-xs relative overflow-hidden flex-shrink-0 ${className}`}
        title="Server Startup Alert"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/15 to-transparent pointer-events-none" />
        <Server className={`${iconSizes[size]} text-emerald-600 dark:text-emerald-400`} />
        <span className="absolute bottom-1 right-1 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white dark:ring-slate-900 animate-pulse" />
      </div>
    );
  }

  // 2. Daily Standup
  if (isStandup) {
    return (
      <div
        className={`${sizeClasses[size]} flex items-center justify-center bg-indigo-500/10 dark:bg-indigo-950/40 border border-indigo-500/30 text-indigo-500 shadow-xs relative overflow-hidden flex-shrink-0 ${className}`}
        title="Daily Stand-up Meeting"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/15 to-transparent pointer-events-none" />
        <Users className={`${iconSizes[size]} text-indigo-600 dark:text-indigo-400`} />
      </div>
    );
  }

  // 3. Salary Processing
  if (isSalary) {
    return (
      <div
        className={`${sizeClasses[size]} flex items-center justify-center bg-emerald-500/10 dark:bg-emerald-950/40 border border-emerald-500/30 text-emerald-500 shadow-xs relative overflow-hidden flex-shrink-0 ${className}`}
        title="Salary & Payroll Disbursement"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/20 to-transparent pointer-events-none" />
        <DollarSign className={`${iconSizes[size]} text-emerald-600 dark:text-emerald-400`} />
      </div>
    );
  }

  // 4. Bill Payments (Internet, Electricity, Utilities)
  if (isBill) {
    return (
      <div
        className={`${sizeClasses[size]} flex items-center justify-center bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/30 text-amber-500 shadow-xs relative overflow-hidden flex-shrink-0 ${className}`}
        title="Utility & Vendor Bill"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-amber-500/15 to-transparent pointer-events-none" />
        {lowerTitle.includes('electric') ? (
          <Zap className={`${iconSizes[size]} text-amber-600 dark:text-amber-400`} />
        ) : (
          <CreditCard className={`${iconSizes[size]} text-amber-600 dark:text-amber-400`} />
        )}
      </div>
    );
  }

  // 5. Birthdays & Celebrations
  if (isBirthday) {
    return (
      <div
        className={`${sizeClasses[size]} flex items-center justify-center bg-fuchsia-500/10 dark:bg-fuchsia-950/40 border border-fuchsia-500/30 text-fuchsia-500 shadow-xs relative overflow-hidden flex-shrink-0 ${className}`}
        title="Birthday & Social Milestone"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-fuchsia-500/15 to-transparent pointer-events-none" />
        <Gift className={`${iconSizes[size]} text-fuchsia-600 dark:text-fuchsia-400`} />
      </div>
    );
  }

  // 6. Health & Wellness
  if (isHealth) {
    return (
      <div
        className={`${sizeClasses[size]} flex items-center justify-center bg-sky-500/10 dark:bg-sky-950/40 border border-sky-500/30 text-sky-500 shadow-xs relative overflow-hidden flex-shrink-0 ${className}`}
        title="Health & Wellness"
      >
        <Droplet className={`${iconSizes[size]} text-sky-600 dark:text-sky-400`} />
      </div>
    );
  }

  // 7. Reports
  if (isReport) {
    return (
      <div
        className={`${sizeClasses[size]} flex items-center justify-center bg-purple-500/10 dark:bg-purple-950/40 border border-purple-500/30 text-purple-500 shadow-xs relative overflow-hidden flex-shrink-0 ${className}`}
        title="Executive & Status Reporting"
      >
        <FileBarChart className={`${iconSizes[size]} text-purple-600 dark:text-purple-400`} />
      </div>
    );
  }

  // 8. General Default
  return (
    <div
      className={`${sizeClasses[size]} flex items-center justify-center bg-indigo-500/10 dark:bg-indigo-950/40 border border-indigo-500/30 text-indigo-500 shadow-xs relative overflow-hidden flex-shrink-0 ${className}`}
      title="Office Reminder"
    >
      <Bell className={`${iconSizes[size]} text-indigo-600 dark:text-indigo-400`} />
    </div>
  );
};
