import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';

export interface PageHeroBannerProps {
  title: string;
  subtitle: string;
  imageUrl: string;
  imageAlt: string;
  badge?: string;
  badgeIcon?: React.ReactNode;
  action?: React.ReactNode;
  stats?: Array<{
    label: string;
    value: string | number;
    change?: string;
    description?: string;
  }>;
  accentColor?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'purple' | 'blue';
  alignContentTop?: boolean;
}

export const PageHeroBanner: React.FC<PageHeroBannerProps> = ({
  title,
  subtitle,
  imageUrl,
  imageAlt,
  badge,
  badgeIcon,
  action,
  stats,
  accentColor = 'indigo',
  alignContentTop = false,
}) => {
  const [imgError, setImgError] = useState(false);

  const getGradientByAccent = () => {
    switch (accentColor) {
      case 'emerald':
        return 'from-emerald-950/90 via-slate-900/80 to-slate-950/95';
      case 'amber':
        return 'from-amber-950/90 via-slate-900/80 to-slate-950/95';
      case 'rose':
        return 'from-rose-950/90 via-slate-900/80 to-slate-950/95';
      case 'purple':
        return 'from-purple-950/90 via-slate-900/80 to-slate-950/95';
      case 'blue':
        return 'from-blue-950/90 via-slate-900/80 to-slate-950/95';
      case 'indigo':
      default:
        return 'from-indigo-950/90 via-slate-900/85 to-slate-950/95';
    }
  };

  return (
    <div className="relative w-full overflow-hidden rounded-2xl md:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-lg bg-slate-900 text-white min-h-[170px] md:min-h-[220px] transition-all">
      {/* Background Photography Image */}
      {!imgError ? (
        <img
          src={imageUrl}
          alt={imageAlt}
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center filter brightness-[0.65] saturate-[1.1] transform scale-105 transition-transform duration-700 ease-out hover:scale-100"
          loading="eager"
        />
      ) : (
        /* Fallback SVG Geometric Grid if offline or image error */
        <div className="absolute inset-0 w-full h-full bg-gradient-to-br from-indigo-900 via-slate-900 to-slate-950 opacity-90">
          <svg className="w-full h-full opacity-10" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="hero-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M 32 0 L 0 0 0 32" fill="none" stroke="currentColor" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hero-grid)" />
          </svg>
        </div>
      )}

      {/* Multi-Stop Gradient Color Overlay */}
      <div
        className={`absolute inset-0 bg-gradient-to-r ${getGradientByAccent()} backdrop-blur-[1px]`}
      />

      {/* Decorative Radial Glow */}
      <div className="absolute top-0 right-1/4 w-72 h-72 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />

      {/* Banner Content Container */}
      <div
        className={`relative z-10 p-5 md:p-8 ${
          alignContentTop
            ? 'grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1fr)_auto]'
            : 'flex h-full min-h-[170px] flex-col justify-between md:min-h-[220px]'
        }`}
      >
        {alignContentTop ? (
          <>
            <div className="min-w-0">
              {badge && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-indigo-200 shadow-xs backdrop-blur-md">
                  {badgeIcon || <Sparkles className="h-3.5 w-3.5 text-indigo-300" />}
                  {badge}
                </div>
              )}
              <div className="mt-4 max-w-2xl space-y-2 md:mt-6">
                <h1 className="text-xl font-extrabold tracking-tight text-white drop-shadow-md md:text-3xl">
                  {title}
                </h1>
                <p className="text-xs font-normal leading-relaxed text-slate-200/90 drop-shadow-sm md:text-sm">
                  {subtitle}
                </p>
              </div>
              {stats && stats.length > 0 && (
                <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-white/10 pt-4 md:gap-8">
                  {stats.map((s, idx) => (
                    <div key={idx} className="flex flex-col">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300 md:text-xs">
                        {s.label}
                      </span>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-lg font-black text-white md:text-2xl">{s.value}</span>
                        {s.change && (
                          <span className="text-[10px] font-bold text-emerald-400">{s.change}</span>
                        )}
                      </div>
                      {s.description && (
                        <span className="mt-0.5 max-w-48 text-[9px] leading-tight text-slate-300 md:text-[10px]">
                          {s.description}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            {action && <div className="flex justify-start md:justify-end">{action}</div>}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {badge ? (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-indigo-200 shadow-xs backdrop-blur-md">
                  {badgeIcon || <Sparkles className="h-3.5 w-3.5 text-indigo-300" />}
                  {badge}
                </div>
              ) : (
                <div />
              )}
              {action && <div className="flex items-center">{action}</div>}
            </div>
            <div className="mt-4 max-w-2xl space-y-2 md:mt-6">
              <h1 className="text-xl font-extrabold tracking-tight text-white drop-shadow-md md:text-3xl">
                {title}
              </h1>
              <p className="text-xs font-normal leading-relaxed text-slate-200/90 drop-shadow-sm md:text-sm">
                {subtitle}
              </p>
            </div>
            {stats && stats.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-white/10 pt-4 md:gap-8">
                {stats.map((s, idx) => (
                  <div key={idx} className="flex flex-col">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300 md:text-xs">
                      {s.label}
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-lg font-black text-white md:text-2xl">{s.value}</span>
                      {s.change && (
                        <span className="text-[10px] font-bold text-emerald-400">{s.change}</span>
                      )}
                    </div>
                    {s.description && (
                      <span className="mt-0.5 max-w-48 text-[9px] leading-tight text-slate-300 md:text-[10px]">
                        {s.description}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
