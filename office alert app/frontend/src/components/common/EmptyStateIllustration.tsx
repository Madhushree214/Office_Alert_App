import React from 'react';
import { Plus } from 'lucide-react';

export type EmptyStateType = 'overdue' | 'pending' | 'today' | 'completed' | 'all';

export interface EmptyStateIllustrationProps {
  type: EmptyStateType;
  title?: string;
  description?: string;
  onAction?: () => void;
  actionLabel?: string;
}

export const EmptyStateIllustration: React.FC<EmptyStateIllustrationProps> = ({
  type,
  title,
  description,
  onAction,
  actionLabel,
}) => {
  const renderIllustration = () => {
    switch (type) {
      case 'overdue':
        // Protective Shield & Zero Overdue SVG
        return (
          <svg
            className="w-40 h-40 md:w-48 md:h-48"
            viewBox="0 0 200 200"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="100" cy="100" r="85" className="fill-emerald-500/10 dark:fill-emerald-950/30" />
            <circle cx="100" cy="100" r="70" className="stroke-emerald-500/20 stroke-dasharray-4" strokeWidth="2" />
            <path
              d="M100 35L150 55V105C150 140 125 165 100 175C75 165 50 140 50 105V55L100 35Z"
              className="fill-emerald-500/20 stroke-emerald-500"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M80 102L93 115L122 86"
              className="stroke-emerald-600 dark:stroke-emerald-400"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Sparkles */}
            <circle cx="45" cy="50" r="3" className="fill-emerald-400 animate-ping" />
            <circle cx="160" cy="65" r="4" className="fill-emerald-400" />
            <circle cx="150" cy="145" r="3" className="fill-emerald-400" />
          </svg>
        );

      case 'pending':
        // Calm Desk & Balanced Time SVG
        return (
          <svg
            className="w-40 h-40 md:w-48 md:h-48"
            viewBox="0 0 200 200"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="100" cy="100" r="85" className="fill-indigo-500/10 dark:fill-indigo-950/30" />
            <rect x="40" y="140" width="120" height="8" rx="4" className="fill-slate-300 dark:fill-slate-700" />
            {/* Laptop */}
            <rect x="70" y="95" width="60" height="40" rx="3" className="fill-slate-700 dark:fill-slate-800 stroke-indigo-500" strokeWidth="2" />
            <path d="M60 135H140L135 140H65L60 135Z" className="fill-slate-400 dark:fill-slate-600" />
            {/* Coffee cup */}
            <rect x="145" y="120" width="14" height="20" rx="2" className="fill-amber-500/30 stroke-amber-500" strokeWidth="1.5" />
            <path d="M152 112C152 110 156 108 152 105" className="stroke-amber-400/80" strokeWidth="1.5" strokeLinecap="round" />
            {/* Peaceful Clock */}
            <circle cx="100" cy="65" r="22" className="fill-indigo-600/20 stroke-indigo-500" strokeWidth="2" />
            <path d="M100 52V65L108 72" className="stroke-indigo-400" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        );

      case 'today':
        // Today Calendar & Sunrise SVG
        return (
          <svg
            className="w-40 h-40 md:w-48 md:h-48"
            viewBox="0 0 200 200"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="100" cy="100" r="85" className="fill-sky-500/10 dark:fill-sky-950/30" />
            <rect x="55" y="60" width="90" height="95" rx="10" className="fill-white dark:fill-slate-800 stroke-sky-500" strokeWidth="2.5" />
            <path d="M55 85H145" className="stroke-sky-500" strokeWidth="2.5" />
            <rect x="70" y="48" width="6" height="18" rx="3" className="fill-sky-600" />
            <rect x="124" y="48" width="6" height="18" rx="3" className="fill-sky-600" />
            {/* Golden Sun */}
            <circle cx="100" cy="115" r="16" className="fill-amber-400/30 stroke-amber-400" strokeWidth="2" />
            <path d="M100 90V94M100 136V140M75 115H79M121 115H125" className="stroke-amber-400" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );

      case 'completed':
        // Milestone Star & Trophy SVG
        return (
          <svg
            className="w-40 h-40 md:w-48 md:h-48"
            viewBox="0 0 200 200"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="100" cy="100" r="85" className="fill-purple-500/10 dark:fill-purple-950/30" />
            {/* Trophy Podium */}
            <rect x="60" y="145" width="80" height="15" rx="3" className="fill-slate-300 dark:fill-slate-700" />
            <path d="M85 145V125H115V145" className="fill-slate-400 dark:fill-slate-600" />
            <path
              d="M70 70H130V95C130 112 117 125 100 125C83 125 70 112 70 95V70Z"
              className="fill-purple-500/20 stroke-purple-500"
              strokeWidth="2.5"
            />
            {/* Handles */}
            <path d="M70 78H55C50 78 48 88 53 95C58 102 68 102 70 102" className="stroke-purple-400" strokeWidth="2" />
            <path d="M130 78H145C150 78 152 88 147 95C142 102 132 102 130 102" className="stroke-purple-400" strokeWidth="2" />
            {/* Star */}
            <polygon
              points="100,82 103,91 112,91 105,96 108,105 100,100 92,105 95,96 88,91 97,91"
              className="fill-amber-400 stroke-amber-400"
            />
          </svg>
        );

      case 'all':
      default:
        // Ready for Dispatch / Empty Box SVG
        return (
          <svg
            className="w-40 h-40 md:w-48 md:h-48"
            viewBox="0 0 200 200"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="100" cy="100" r="85" className="fill-indigo-500/10 dark:fill-indigo-950/30" />
            <rect x="55" y="80" width="90" height="70" rx="8" className="fill-white dark:fill-slate-800 stroke-indigo-500" strokeWidth="2" />
            <path d="M55 105L85 120H115L145 105" className="stroke-indigo-400" strokeWidth="2" />
            {/* Floating Paper Airplane / Alert */}
            <path d="M85 55L125 70L95 85L85 55Z" className="fill-indigo-500/30 stroke-indigo-500" strokeWidth="2" />
            <path d="M95 85L105 65" className="stroke-indigo-400" strokeWidth="1.5" />
          </svg>
        );
    }
  };

  const getDefaultCopy = () => {
    switch (type) {
      case 'overdue':
        return {
          title: 'Zero Overdue Alerts',
          description: 'Outstanding work! Every office schedule, bill, and server task is strictly on-track with zero overdue backlog.',
        };
      case 'pending':
        return {
          title: 'No Pending Alarms',
          description: 'All upcoming alerts have either been acknowledged or dispatched. Sit back and focus on high-impact work.',
        };
      case 'today':
        return {
          title: 'No More Reminders For Today',
          description: 'Your schedule for today is completely clear. Any upcoming tasks will trigger according to their recurring schedule.',
        };
      case 'completed':
        return {
          title: 'No Completed Tasks Yet',
          description: 'Tasks completed today or across past cycles will be archived here with precise audit timestamps and completer stamps.',
        };
      case 'all':
      default:
        return {
          title: 'No Reminders Configured',
          description: 'Your workspace reminder queue is currently empty. Create a custom reminder to start building your schedule.',
        };
    }
  };

  const copy = getDefaultCopy();
  const effectiveTitle = title || copy.title;
  const effectiveDesc = description || copy.description;

  return (
    <div className="flex flex-col items-center justify-center p-6 md:p-12 text-center rounded-2xl md:rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xs transition-all">
      <div className="mb-2 animate-fade-in">{renderIllustration()}</div>

      <h3 className="text-base md:text-lg font-bold text-slate-800 dark:text-slate-100 max-w-md">
        {effectiveTitle}
      </h3>
      <p className="mt-1.5 text-xs md:text-sm text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
        {effectiveDesc}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        {onAction && (
          <button
            onClick={onAction}
            className="inline-flex items-center px-4 py-2 text-xs md:text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-500 shadow-md shadow-indigo-600/20 active:scale-95 transition"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            {actionLabel || 'Create Reminder'}
          </button>
        )}

      </div>
    </div>
  );
};
