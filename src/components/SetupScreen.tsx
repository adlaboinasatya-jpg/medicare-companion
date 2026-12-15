import React, { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Phone,
  ShieldCheck,
  UserRound,
  Users,
  Volume2,
} from 'lucide-react';
import { Language, PatientProfile } from '../types';
import { LANGUAGE_META, UI_STRINGS } from '../data/translations';
import { isValidPhoneNumber } from '../utils/phone';
import { AppLogo } from './AppLogo';

interface SetupScreenProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onTestVoice: (lang: Language) => void;
  onCompleteSetup: (profile: PatientProfile) => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  language,
  onLanguageChange,
  onTestVoice,
  onCompleteSetup,
}) => {
  const ui = UI_STRINGS[language];

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientNotes, setPatientNotes] = useState('');

  const [familyName, setFamilyName] = useState('');
  const [familyRelation, setFamilyRelation] = useState('Son');
  const [familyPhone, setFamilyPhone] = useState('');

  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName.trim()) {
      setError('Please enter the patient name.');
      return;
    }
    if (!isValidPhoneNumber(patientPhone)) {
      setError('Please enter a valid patient phone number (e.g. +91 98480 54321).');
      return;
    }
    if (!familyName.trim()) {
      setError('Please enter the family member name.');
      return;
    }
    if (!isValidPhoneNumber(familyPhone)) {
      setError('Please enter a valid family member phone number (for SMS & WhatsApp alerts).');
      return;
    }

    onCompleteSetup({
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim(),
      patientAge: patientAge.trim() || undefined,
      patientNotes: patientNotes.trim() || undefined,
      familyContacts: [
        {
          id: `fam-${Date.now()}`,
          name: familyName.trim(),
          relation: familyRelation.trim() || 'Family',
          phone: familyPhone.trim(),
          isPrimary: true,
        },
      ],
    });
  };

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Hero Brand Header */}
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#063B3F] via-[#0B5D60] to-[#0F766E] p-6 text-white shadow-xl shadow-[#0B5D60]/15 sm:p-8">
          <div className="pointer-events-none absolute -top-12 -right-12 h-52 w-52 rounded-full bg-[#2DD4BF]/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 left-1/4 h-44 w-44 rounded-full bg-[#FBBF24]/15 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <AppLogo size="lg" className="ring-2 ring-white/25" />
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-extrabold text-[#99F6E4] ring-1 ring-white/20">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Personal Medicine Care App
                </span>
                <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  MediCare Companion
                </h1>
                <p className="text-xs font-medium text-white/80 sm:text-sm">
                  {ui.appTagline}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-2xl bg-white/12 p-1 backdrop-blur-md ring-1 ring-white/20">
                {(['en', 'te', 'hi'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => onLanguageChange(lang)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition cursor-pointer sm:text-sm ${
                      language === lang
                        ? 'bg-white text-[#084C52] shadow-sm'
                        : 'text-white/85 hover:bg-white/10'
                    }`}
                  >
                    {LANGUAGE_META[lang].nativeLabel}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onTestVoice(language)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#15803D] cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                <span>Test Voice</span>
              </button>
            </div>
          </div>
        </div>

        {/* Step Intro */}
        <div className="text-center">
          <h2 className="text-2xl font-extrabold tracking-tight text-[#102427] sm:text-3xl">
            Set Up Patient &amp; Family Contacts
          </h2>
          <p className="mx-auto mt-1.5 max-w-xl text-sm font-medium text-[#526D73]">
            Enter the patient&rsquo;s details and the family member who should receive 5-minute missed-medicine alerts on SMS &amp; WhatsApp.
          </p>
        </div>

        {/* Two-Column Elevated Setup Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            {/* COLUMN 1: PATIENT DETAILS */}
            <div className="card-elevated rounded-[1.75rem] border border-white p-6">
              <div className="mb-5 flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FEF3C7] to-[#FDE68A] text-[#B45309] shadow-2xs">
                  <UserRound className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#102427]">
                    {ui.patientColTitle}
                  </h3>
                  <p className="text-xs font-semibold text-[#526D73]">
                    Person taking the medicines
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                    Patient Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="e.g. Lakshmi Devi"
                    className="w-full rounded-2xl border border-[#D2E1E1] bg-[#F8FBFB] px-4 py-3.5 text-base font-bold text-[#102427] transition focus:border-[#0B5D60] focus:bg-white focus:ring-4 focus:ring-[#0B5D60]/10 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                    Patient Phone Number *
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#0B5D60]" />
                    <input
                      type="tel"
                      required
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      placeholder="+91 98480 54321"
                      className="w-full rounded-2xl border border-[#D2E1E1] bg-[#F8FBFB] py-3.5 pr-4 pl-11 text-base font-bold text-[#102427] transition focus:border-[#0B5D60] focus:bg-white focus:ring-4 focus:ring-[#0B5D60]/10 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                      Age (Optional)
                    </label>
                    <input
                      type="text"
                      value={patientAge}
                      onChange={(e) => setPatientAge(e.target.value)}
                      placeholder="e.g. 68"
                      className="w-full rounded-2xl border border-[#D2E1E1] bg-[#F8FBFB] px-3.5 py-2.5 text-sm font-bold text-[#102427] focus:border-[#0B5D60] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                      Care Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={patientNotes}
                      onChange={(e) => setPatientNotes(e.target.value)}
                      placeholder="e.g. BP & Sugar"
                      className="w-full rounded-2xl border border-[#D2E1E1] bg-[#F8FBFB] px-3.5 py-2.5 text-sm font-bold text-[#102427] focus:border-[#0B5D60] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* COLUMN 2: FAMILY MEMBER CONTACT */}
            <div className="card-elevated rounded-[1.75rem] border border-white p-6">
              <div className="mb-5 flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#CCFBF1] to-[#99F6E4] text-[#0B5D60] shadow-2xs">
                  <Users className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#102427]">
                    {ui.familyColTitle}
                  </h3>
                  <p className="text-xs font-semibold text-[#526D73]">
                    Receives SMS &amp; WhatsApp missed alerts
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                    Family Member Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="e.g. Ravi Kumar"
                    className="w-full rounded-2xl border border-[#D2E1E1] bg-[#F8FBFB] px-4 py-3.5 text-base font-bold text-[#102427] transition focus:border-[#0B5D60] focus:bg-white focus:ring-4 focus:ring-[#0B5D60]/10 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                    Relation
                  </label>
                  <select
                    value={familyRelation}
                    onChange={(e) => setFamilyRelation(e.target.value)}
                    className="w-full rounded-2xl border border-[#D2E1E1] bg-[#F8FBFB] px-4 py-3.5 text-base font-bold text-[#102427] transition focus:border-[#0B5D60] focus:bg-white focus:outline-none"
                  >
                    <option value="Son">Son</option>
                    <option value="Daughter">Daughter</option>
                    <option value="Spouse">Spouse</option>
                    <option value="Brother / Sister">Brother / Sister</option>
                    <option value="Caregiver">Caregiver</option>
                    <option value="Doctor / Nurse">Doctor / Nurse</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                    Family Phone Number (SMS &amp; WhatsApp) *
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#16A34A]" />
                    <input
                      type="tel"
                      required
                      value={familyPhone}
                      onChange={(e) => setFamilyPhone(e.target.value)}
                      placeholder="+91 98480 12345"
                      className="w-full rounded-2xl border border-[#D2E1E1] bg-[#F8FBFB] py-3.5 pr-4 pl-11 text-base font-bold text-[#102427] transition focus:border-[#0B5D60] focus:bg-white focus:ring-4 focus:ring-[#0B5D60]/10 focus:outline-none"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] font-semibold text-[#526D73]">
                    Include country code (e.g. +91) for direct calls, SMS &amp; WhatsApp.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-bold text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="flex flex-col items-center gap-4 pt-1">
            <button
              type="submit"
              className="flex w-full max-w-md items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#0B5D60] to-[#0F766E] px-7 py-4 text-lg font-extrabold text-white shadow-lg shadow-[#0B5D60]/20 transition hover:brightness-105 active:scale-[0.985] cursor-pointer"
            >
              <span>Continue to Add Medicines</span>
              <ArrowRight className="h-5 w-5" />
            </button>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-bold text-[#4B646B]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                Mobile, Tablet &amp; Laptop App
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BellRing className="h-4 w-4 text-[#D97706]" />
                AM / PM Smart Voice Alarms
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="h-4 w-4 text-[#0B5D60]" />
                English • తెలుగు • हिन्दी
              </span>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
