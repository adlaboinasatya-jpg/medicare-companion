import React from 'react';
import {
  Bell,
  BellRing,
  HeartPulse,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserRound,
  Timer,
} from 'lucide-react';
import { AppSettings, Language } from '../types';
import { LANGUAGE_META } from '../data/translations';

interface NavbarProps {
  mode: 'elderly' | 'caregiver';
  onModeChange: (mode: 'elderly' | 'caregiver') => void;
  settings: AppSettings;
  onLanguageChange: (lang: Language) => void;
  unreadNotifications: number;
  onTriggerDemoAlarm: () => void;
  onToggleFastGrace: () => void;
  onResetDemo: () => void;
  onOpenSupportCalls: () => void;
  hasActiveAlarm: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  mode,
  onModeChange,
  settings,
  onLanguageChange,
  unreadNotifications,
  onTriggerDemoAlarm,
  onToggleFastGrace,
  onResetDemo,
  onOpenSupportCalls,
  hasActiveAlarm,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E3D9] bg-[#FBF9F5]/95 backdrop-blur-md">
      {/* Main Header */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0D7377] text-white shadow-sm">
            <HeartPulse className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight tracking-tight text-[#1C252C] sm:text-xl">
              MediCare Companion
            </h1>
            <p className="text-xs font-medium text-[#5B6B76]">
              Smart Medication Assistant for Elderly Care
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center rounded-2xl border border-[#E2DCD0] bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => onModeChange('elderly')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
              mode === 'elderly'
                ? 'bg-[#0D7377] text-white shadow-sm'
                : 'text-[#4B5A65] hover:bg-[#F4F0E8]'
            }`}
          >
            <UserRound className="h-4 w-4" />
            <span>Elderly Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange('caregiver')}
            className={`relative flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
              mode === 'caregiver'
                ? 'bg-[#0D7377] text-white shadow-sm'
                : 'text-[#4B5A65] hover:bg-[#F4F0E8]'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Caregiver Dashboard</span>
            {unreadNotifications > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#DC2626] px-1.5 text-[11px] font-extrabold text-white">
                {unreadNotifications}
              </span>
            )}
          </button>
        </div>

        {/* Language Selector */}
        <div className="flex items-center gap-1.5 rounded-2xl border border-[#E2DCD0] bg-white p-1">
          {(['en', 'te', 'hi'] as Language[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => onLanguageChange(lang)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer sm:text-sm ${
                settings.language === lang
                  ? 'bg-[#E6F4F3] text-[#084C52] ring-1 ring-[#0D7377]/30'
                  : 'text-[#5B6B76] hover:bg-[#F7F4EE]'
              }`}
            >
              {LANGUAGE_META[lang].nativeLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Ideathon Demo Bar */}
      <div className="border-t border-[#ECE7DD] bg-[#F3EFE6]/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
          <div className="flex items-center gap-2 font-semibold text-[#475569]">
            <Sparkles className="h-3.5 w-3.5 text-[#0D7377]" />
            <span>Live Demo Controls:</span>
            <span className="hidden text-[#64748B] sm:inline">
              Test the Smart Alarm, Multilingual Voice &amp; Family Escalation instantly
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenSupportCalls}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3 py-1.5 font-bold text-white shadow-xs transition hover:bg-[#166534] cursor-pointer"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              <span>Support Calls &amp; Contacts</span>
            </button>

            <button
              type="button"
              onClick={onTriggerDemoAlarm}
              disabled={hasActiveAlarm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97706] px-3 py-1.5 font-bold text-white shadow-xs transition hover:bg-[#B45309] disabled:opacity-50 cursor-pointer"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>Trigger Medicine Alarm Now</span>
            </button>

            <button
              type="button"
              onClick={onToggleFastGrace}
              title="Switch between 15-second demo grace timer and full 5-minute real grace timer"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold transition cursor-pointer ${
                settings.demoFastGraceMode
                  ? 'border-[#0D7377]/30 bg-[#E6F4F3] text-[#084C52]'
                  : 'border-[#D5CEC2] bg-white text-[#475569]'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              <span>
                Grace Timer:{' '}
                {settings.demoFastGraceMode
                  ? '15s (Fast Demo)'
                  : `${settings.gracePeriodMinutes} min (Real)`}
              </span>
            </button>

            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D5CEC2] bg-white px-2.5 py-1.5 font-semibold text-[#475569] transition hover:bg-[#FAF7F2] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>

            {unreadNotifications > 0 && mode === 'elderly' && (
              <button
                type="button"
                onClick={() => onModeChange('caregiver')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FEE2E2] px-3 py-1.5 font-bold text-[#B91C1C] transition hover:bg-[#FECACA] cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>View {unreadNotifications} Family Alert{unreadNotifications > 1 ? 's' : ''}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
