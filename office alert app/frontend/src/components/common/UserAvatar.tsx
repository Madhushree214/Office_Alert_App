import React, { useEffect, useState } from 'react';

export interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  status?: 'online' | 'busy' | 'away' | 'offline';
  className?: string;
  showTooltip?: boolean;
}

const COLOR_PALETTES = [
  'bg-indigo-600 text-white ring-indigo-300',
  'bg-emerald-600 text-white ring-emerald-300',
  'bg-amber-600 text-white ring-amber-300',
  'bg-rose-600 text-white ring-rose-300',
  'bg-purple-600 text-white ring-purple-300',
  'bg-sky-600 text-white ring-sky-300',
  'bg-teal-600 text-white ring-teal-300',
  'bg-fuchsia-600 text-white ring-fuchsia-300',
];

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  avatarUrl,
  size = 'md',
  status,
  className = '',
  showTooltip = true,
}) => {
  const [imageError, setImageError] = useState(false);
  useEffect(() => setImageError(false), [avatarUrl]);

  // Derive initials (up to 2 letters)
  const getInitials = (n: string) => {
    if (!n) return 'OA';
    const parts = n.trim().split(/[\s@._-]+/).filter(Boolean);
    if (parts.length === 0) return 'OA';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  // Deterministic color assignment
  const getColorClass = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % COLOR_PALETTES.length;
    return COLOR_PALETTES[index];
  };

  const sizeClasses = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm font-semibold',
    lg: 'w-12 h-12 text-base font-bold',
    xl: 'w-16 h-16 text-xl font-extrabold',
  };

  const statusSize = {
    xs: 'w-1.5 h-1.5',
    sm: 'w-2 h-2',
    md: 'w-2.5 h-2.5',
    lg: 'w-3 h-3',
    xl: 'w-3.5 h-3.5',
  };

  const statusColor = {
    online: 'bg-emerald-500',
    busy: 'bg-rose-500',
    away: 'bg-amber-500',
    offline: 'bg-slate-400',
  };

  const initials = getInitials(name);
  const colorClass = getColorClass(name);

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full flex-shrink-0 select-none shadow-xs ${className}`}
      title={showTooltip ? name : undefined}
    >
      {avatarUrl && !imageError ? (
        <img
          src={avatarUrl}
          alt={name}
          onError={() => setImageError(true)}
          className={`${sizeClasses[size]} rounded-full object-cover border-2 border-white dark:border-slate-800`}
        />
      ) : (
        <div
          className={`${sizeClasses[size]} ${colorClass} rounded-full flex items-center justify-center uppercase tracking-wider font-bold border-2 border-white dark:border-slate-800`}
        >
          {initials}
        </div>
      )}

      {status && (
        <span
          className={`absolute bottom-0 right-0 ${statusSize[size]} ${statusColor[status]} rounded-full ring-2 ring-white dark:ring-slate-900`}
        />
      )}
    </div>
  );
};
