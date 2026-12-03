import React, { useState } from 'react';
import {
  CheckCircle,
  Eye,
  EyeOff,
  Laptop,
  Lock,
  ShieldAlert,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { PAGE_BANNERS } from '../../constants/visualAssets';

export interface LoginSplitScreenProps {
  email: string;
  setEmail: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  authError: string | null;
  onEmailAuth: (e: React.FormEvent) => void;
}

export const LoginSplitScreen: React.FC<LoginSplitScreenProps> = ({
  email,
  setEmail,
  password,
  setPassword,
  authError,
  onEmailAuth,
}) => {
  const [imgError, setImgError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="min-h-screen w-full flex flex-col md:flex-row bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white">
      {/* LEFT SIDE: Full-Height Visual Office Workspace Banner */}
      <div className="relative w-full md:w-1/2 lg:w-3/5 min-h-[260px] md:min-h-screen overflow-hidden flex flex-col justify-between p-6 md:p-12 bg-slate-900 border-b md:border-b-0 md:border-r border-slate-800">
        {/* Background Visual Photo */}
        {!imgError ? (
          <img
            src={PAGE_BANNERS.login.imageUrl}
            alt={PAGE_BANNERS.login.alt}
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center filter brightness-[0.45] saturate-[1.2] transition-transform duration-1000 scale-105 hover:scale-100"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950" />
        )}

        {/* Ambient Gradient Layer */}
        <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-slate-950/95 via-slate-950/70 to-indigo-950/40" />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center space-x-3">
          <div className="p-2.5 rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/40 border border-indigo-400/30">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black tracking-tight text-white drop-shadow">
              Office Alert
            </h1>
            <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-400">
              Cross-Device Reminder App
            </span>
          </div>
        </div>

        {/* Centered Hero Message (Desktop visible) */}
        <div className="relative z-10 my-auto py-6 space-y-4 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5" />
            Unified Desktop & Mobile Alert Engine
          </div>

          <h2 className="text-2xl md:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight drop-shadow-md">
            Never Miss An Office Milestone Or Server Cycle.
          </h2>

          <p className="text-xs md:text-sm text-slate-300 leading-relaxed drop-shadow">
            Keep reminders synchronized across your signed-in devices. Schedule office tasks, server checks, and recurring deadlines, with local alerts when a device is offline.
          </p>

          <div className="hidden sm:grid grid-cols-2 gap-3 pt-4">
            <div className="flex items-center space-x-2 text-xs text-slate-200">
              <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Offline IndexedDB persistence</span>
            </div>
            <div className="flex items-center space-x-2 text-xs text-slate-200">
              <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>System tray & native toasts</span>
            </div>
            <div className="flex items-center space-x-2 text-xs text-slate-200">
              <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Cross-device 1-click snooze sync</span>
            </div>
            <div className="flex items-center space-x-2 text-xs text-slate-200">
              <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Synthesized web-audio alert chimes</span>
            </div>
          </div>
        </div>

        {/* Footer Device Indicator */}
        <div className="relative z-10 flex items-center space-x-4 text-xs text-slate-400 pt-4 border-t border-white/10">
          <div className="flex items-center space-x-1.5">
            <Laptop className="w-4 h-4 text-indigo-400" />
            <span>Windows / macOS</span>
          </div>
          <span className="text-slate-600">•</span>
          <div className="flex items-center space-x-1.5">
            <Smartphone className="w-4 h-4 text-indigo-400" />
            <span>Android / iOS</span>
          </div>
        </div>
      </div>

      {/* RIGHT SIDE: Authentication Form & Controls */}
      <div className="w-full md:w-1/2 lg:w-2/5 flex flex-col justify-center p-6 md:p-12 lg:p-16 bg-slate-950">
        <div className="w-full max-w-md mx-auto space-y-6">
          <div className="space-y-1">
            <h3 className="text-2xl font-bold tracking-tight text-white">
              Sign in
            </h3>
            <p className="text-xs text-slate-400">
              Access is limited to designated admin and employee accounts.
            </p>
          </div>

          {authError && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs space-y-3 animate-fade-in">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-white">
                    {authError.includes('api-key-not-valid')
                      ? 'Firebase API Key Not Configured'
                      : 'Authentication Notice'}
                  </div>
                  <div className="text-[11px] text-rose-300/90 leading-relaxed">
                    {authError}
                  </div>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={onEmailAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Corporate Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Authorized work email"
                className="w-full px-4 py-3 rounded-xl border border-slate-800 bg-slate-900 text-white text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Password
                </label>
                <span className="text-[11px] text-slate-500">Firebase password</span>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 pr-12 py-3 rounded-xl border border-slate-800 bg-slate-900 text-white text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-400 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  {showPassword
                    ? <EyeOff className="h-4 w-4" aria-hidden="true" />
                    : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/30 active:scale-95 flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              Sign In
            </button>
          </form>

          <p className="text-center text-[11px] text-slate-500">
            Only allowlisted accounts can access this workspace.
          </p>
        </div>
      </div>
    </div>
  );
};
