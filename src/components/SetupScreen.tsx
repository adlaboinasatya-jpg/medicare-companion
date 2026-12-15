import React, { useState } from 'react';
import {
  ArrowRight,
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
    <div className="min-h-screen bg-gradient-to-b from-[#EAF4F4] via-[#F6F9F9] to-[#F6F9F9] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        {/* Brand Header + Language Switcher */}
        <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-[#D4E6E6] bg-white p-5 shadow-xs sm:flex-row sm:p-6">
          <div className="flex items-center gap-3.5">
            <AppLogo size="lg" />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#084C52] sm:text-3xl">
                MediCare Companion
              </h1>
              <p className="text-xs font-semibold text-[#526D73] sm:text-sm">
                {ui.appTagline}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-2xl border border-[#D8E6E6] bg-[#F4FAFA] p-1">
              {(['en', 'te', 'hi'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onLanguageChange(lang)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition cursor-pointer sm:text-sm ${
                    language === lang
                      ? 'bg-[#0D7377] text-white shadow-xs'
                      : 'text-[#4B646B] hover:bg-white'
                  }`}
                >
                  {LANGUAGE_META[lang].nativeLabel}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onTestVoice(language)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0D7377]/25 bg-[#E6F4F3] px-3 py-2 text-xs font-extrabold text-[#084C52] transition hover:bg-[#D4ECEA] cursor-pointer"
            >
              <Volume2 className="h-4 w-4" />
              <span>Test Voice</span>
            </button>
          </div>
        </div>

        {/* Step 1 Intro */}
        <div className="mt-6 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7377]/10 px-3.5 py-1 text-xs font-extrabold text-[#084C52]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Step 1 of 2 • Quick Setup
          </span>
          <h2 className="mt-2 text-2xl font-extrabold text-[#12262A] sm:text-3xl">
            Enter Patient Details &amp; Family Member Contact
          </h2>
          <p className="mx-auto mt-1.5 max-w-2xl text-sm font-medium text-[#526D73]">
            Register the patient&rsquo;s details and the family contact who will receive real-time SMS &amp; WhatsApp alerts if a medicine is not taken within 5 minutes.
          </p>
        </div>

        {/* Two-Column Setup Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            {/* COLUMN 1: PATIENT DETAILS */}
            <div className="rounded-3xl border-2 border-[#0D7377]/25 bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
                  <UserRound className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#12262A]">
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
                    className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-4 py-3 text-base font-bold text-[#12262A] focus:border-[#0D7377] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                    Patient Phone Number *
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#0D7377]" />
                    <input
                      type="tel"
                      required
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      placeholder="+91 98480 54321"
                      className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] py-3 pr-4 pl-10 text-base font-bold text-[#12262A] focus:border-[#0D7377] focus:bg-white focus:outline-none"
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
                      className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-3.5 py-2.5 text-sm font-bold text-[#12262A] focus:border-[#0D7377] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                      Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={patientNotes}
                      onChange={(e) => setPatientNotes(e.target.value)}
                      placeholder="e.g. BP & Sugar"
                      className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-3.5 py-2.5 text-sm font-bold text-[#12262A] focus:border-[#0D7377] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* COLUMN 2: FAMILY MEMBER CONTACT */}
            <div className="rounded-3xl border-2 border-[#16A34A]/25 bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F4F3] text-[#084C52]">
                  <Users className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#12262A]">
                    {ui.familyColTitle}
                  </h3>
                  <p className="text-xs font-semibold text-[#526D73]">
                    Receives SMS &amp; WhatsApp missed-dose alerts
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
                    className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-4 py-3 text-base font-bold text-[#12262A] focus:border-[#0D7377] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                    Relation
                  </label>
                  <select
                    value={familyRelation}
                    onChange={(e) => setFamilyRelation(e.target.value)}
                    className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-4 py-3 text-base font-bold text-[#12262A] focus:border-[#0D7377] focus:bg-white focus:outline-none"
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
                    <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#16A34A]" />
                    <input
                      type="tel"
                      required
                      value={familyPhone}
                      onChange={(e) => setFamilyPhone(e.target.value)}
                      placeholder="+91 98480 12345"
                      className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] py-3 pr-4 pl-10 text-base font-bold text-[#12262A] focus:border-[#0D7377] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] font-semibold text-[#526D73]">
                    Include country code (e.g. +91) for direct phone calls, SMS, and WhatsApp.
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

          <div className="flex flex-col items-center gap-3 pt-1">
            <button
              type="submit"
              className="flex w-full max-w-md items-center justify-center gap-2.5 rounded-2xl bg-[#0D7377] px-6 py-4 text-lg font-extrabold text-white shadow-md transition hover:bg-[#084C52] active:scale-[0.98] cursor-pointer"
            >
              <span>Save &amp; Register Medicines</span>
              <ArrowRight className="h-5 w-5" />
            </button>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs font-semibold text-[#526D73]">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                Works on Mobiles, Tablets &amp; Laptops
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                English • తెలుగు • हिन्दी Voice
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                Editable Anytime
              </span>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
