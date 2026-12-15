import React, { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Camera,
  Check,
  Clock,
  Droplets,
  Moon,
  Pill,
  Plus,
  RefreshCw,
  Save,
  Sun,
  Sunrise,
  Trash2,
  Upload,
} from 'lucide-react';
import { Language, MealTiming, Medicine, MedicineKind } from '../types';
import {
  formatDoseLabel,
  MEAL_TIMING_LABELS,
  PRESET_MEDICINE_IMAGES,
} from '../data/translations';
import { formatTime12h, getOffsetHHMM } from '../utils/time';
import { sanitizeImageFileUpload } from '../utils/security';
import { TimePicker12h } from './TimePicker12h';

interface MedicineRegistryProps {
  medicines: Medicine[];
  language: Language;
  onAddMedicine: (med: Omit<Medicine, 'id' | 'createdAt'>) => void;
  onRefillMedicine: (id: string) => void;
  onDeleteMedicine: (id: string) => void;
  onTestAlarm: (medicineId: string, time: string) => void;
}

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const MedicineRegistry: React.FC<MedicineRegistryProps> = ({
  medicines,
  language,
  onAddMedicine,
  onRefillMedicine,
  onDeleteMedicine,
  onTestAlarm,
}) => {
  const [kind, setKind] = useState<MedicineKind>('tablet');
  const [name, setName] = useState('');
  const [doseAmount, setDoseAmount] = useState<number>(1);
  const [sheetTotalCount, setSheetTotalCount] = useState<number>(10);
  const [remainingCount, setRemainingCount] = useState<number>(10);
  const [times, setTimes] = useState<string[]>(['08:00']);
  const [mealTiming, setMealTiming] = useState<MealTiming>('after_breakfast');
  const [notes, setNotes] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(PRESET_MEDICINE_IMAGES[0].url);
  const [error, setError] = useState('');

  const switchKind = (next: MedicineKind) => {
    setKind(next);
    if (next === 'syrup') {
      setDoseAmount(5);
      setSheetTotalCount(100);
      setRemainingCount(100);
      const syrupImg = PRESET_MEDICINE_IMAGES.find((p) => p.kind === 'syrup');
      if (syrupImg) setImageUrl(syrupImg.url);
    } else {
      setDoseAmount(1);
      setSheetTotalCount(10);
      setRemainingCount(10);
      setImageUrl(PRESET_MEDICINE_IMAGES[0].url);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationErr = sanitizeImageFileUpload(file);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed);
      setError('');
    } catch {
      setError('Could not load that image. Please try another photo.');
    }
  };

  const addTimeSlot = (value = '20:00') => {
    if (!times.includes(value)) {
      setTimes((prev) => [...prev, value]);
    }
  };

  const updateTimeSlot = (index: number, value: string) => {
    setTimes((prev) => prev.map((t, i) => (i === index ? value : t)));
  };

  const removeTimeSlot = (index: number) => {
    if (times.length <= 1) return;
    setTimes((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(
        kind === 'syrup'
          ? 'Please enter the syrup name.'
          : 'Please enter the tablet / medicine name.'
      );
      return;
    }
    if (doseAmount <= 0) {
      setError('Dose quantity must be greater than 0.');
      return;
    }
    if (sheetTotalCount <= 0) {
      setError(
        kind === 'syrup'
          ? 'Total syrup bottle volume must be greater than 0 ml.'
          : 'Total tablets in a sheet must be greater than 0.'
      );
      return;
    }
    const cleanTimes = Array.from(new Set(times.filter(Boolean))).sort();
    if (cleanTimes.length === 0) {
      setError('Please set at least one AM / PM reminder time.');
      return;
    }

    const safeRemaining = Math.max(
      0,
      Math.min(remainingCount > 0 ? remainingCount : sheetTotalCount, sheetTotalCount * 5)
    );

    onAddMedicine({
      kind,
      name: name.trim(),
      imageUrl,
      doseAmount,
      sheetTotalCount,
      remainingCount: safeRemaining,
      refillAlertAt: 5,
      times: cleanTimes,
      mealTiming,
      notes: notes.trim() || undefined,
    });

    setName('');
    setNotes('');
    setError('');
    if (kind === 'tablet') {
      setDoseAmount(1);
      setSheetTotalCount(10);
      setRemainingCount(10);
    } else {
      setDoseAmount(5);
      setSheetTotalCount(100);
      setRemainingCount(100);
    }
    setTimes(['08:00']);
  };

  const isLowStock = (med: Medicine) => {
    if (med.kind === 'syrup') {
      const dosesLeft =
        med.doseAmount > 0 ? Math.floor(med.remainingCount / med.doseAmount) : 0;
      return dosesLeft <= med.refillAlertAt;
    }
    return med.remainingCount <= med.refillAlertAt;
  };

  return (
    <div className="space-y-7">
      {/* PREMIUM REGISTRATION CARD */}
      <form
        onSubmit={handleSubmit}
        className="card-elevated overflow-hidden rounded-[1.75rem] border border-white/80"
      >
        <div className="relative overflow-hidden bg-gradient-to-br from-[#063E42] via-[#0B5D60] to-[#0F766E] px-6 py-6 text-white sm:px-8">
          <div className="pointer-events-none absolute -top-10 -right-10 h-44 w-44 rounded-full bg-[#2DD4BF]/20 blur-2xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold tracking-wide text-[#99F6E4] uppercase ring-1 ring-white/20">
                <Pill className="h-3.5 w-3.5" />
                Medicine Registration
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Add Tablet or Syrup to Schedule
              </h2>
              <p className="mt-1 text-xs font-medium text-white/80 sm:text-sm">
                Set exact AM / PM alarm times, sheet or bottle count, and photo. Automatic refill alert triggers before the last 5 tablets.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6 p-5 sm:p-8">
          {/* STEP 1: TABLET vs SYRUP */}
          <div>
            <label className="mb-2.5 block text-xs font-extrabold tracking-wider text-[#476065] uppercase">
              Medicine Form
            </label>
            <div className="grid grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => switchKind('tablet')}
                className={`group flex items-center gap-3.5 rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                  kind === 'tablet'
                    ? 'border-[#0B5D60] bg-gradient-to-br from-[#E6F6F5] to-white shadow-sm'
                    : 'border-[#E2ECEB] bg-[#F8FBFB] hover:border-[#B6D5D4] hover:bg-white'
                }`}
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition ${
                    kind === 'tablet'
                      ? 'bg-[#0B5D60] text-white shadow-sm'
                      : 'bg-white text-[#526D73] ring-1 ring-[#DCE8E7]'
                  }`}
                >
                  <Pill className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#102427] sm:text-base">
                    Tablet / Capsule
                  </p>
                  <p className="text-[11px] font-semibold text-[#526D73]">
                    Tracks pills &amp; sheet count
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => switchKind('syrup')}
                className={`group flex items-center gap-3.5 rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                  kind === 'syrup'
                    ? 'border-[#0284C7] bg-gradient-to-br from-[#E0F2FE] to-white shadow-sm'
                    : 'border-[#E2ECEB] bg-[#F8FBFB] hover:border-[#BAE6FD] hover:bg-white'
                }`}
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition ${
                    kind === 'syrup'
                      ? 'bg-[#0284C7] text-white shadow-sm'
                      : 'bg-white text-[#526D73] ring-1 ring-[#DCE8E7]'
                  }`}
                >
                  <Droplets className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#102427] sm:text-base">
                    Syrup (Liquid)
                  </p>
                  <p className="text-[11px] font-semibold text-[#526D73]">
                    Tracks ml / spoons &amp; bottle
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* STEP 2: NAME & MEAL TIMING */}
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                {kind === 'syrup' ? 'Syrup Name *' : 'Tablet / Medicine Name *'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  kind === 'syrup'
                    ? 'e.g. Benadryl Cough Syrup, Digene'
                    : 'e.g. Amlodipine 5mg, Dolo 650'
                }
                className="w-full rounded-2xl border border-[#D2E1E1] bg-[#F8FBFB] px-4 py-3.5 text-base font-bold text-[#102427] transition focus:border-[#0B5D60] focus:bg-white focus:ring-4 focus:ring-[#0B5D60]/10 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                When to Take (Spoken Aloud)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    'after_breakfast',
                    'before_meal',
                    'after_meal',
                    'before_sleep',
                    'anytime',
                  ] as MealTiming[]
                ).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMealTiming(key)}
                    className={`rounded-xl px-3 py-2 text-xs font-extrabold transition cursor-pointer ${
                      mealTiming === key
                        ? 'bg-[#0B5D60] text-white shadow-xs'
                        : 'border border-[#D8E5E5] bg-[#F8FBFB] text-[#476065] hover:bg-white'
                    }`}
                  >
                    {MEAL_TIMING_LABELS[language][key]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* STEP 3: DOSAGE & SHEET / BOTTLE COUNT */}
          <div className="grid gap-4 rounded-3xl border border-[#E0ECEB] bg-[#F7FBFB] p-4 sm:grid-cols-3 sm:p-5">
            <div className="rounded-2xl bg-white p-3.5 shadow-2xs ring-1 ring-[#E4EFEF]">
              <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                {kind === 'syrup'
                  ? 'Dose Quantity (ml) *'
                  : 'No. of Pills per Dose *'}
              </label>
              <input
                type="number"
                min={kind === 'syrup' ? 1 : 0.5}
                step={kind === 'syrup' ? 1 : 0.5}
                value={doseAmount}
                onChange={(e) => setDoseAmount(Number(e.target.value))}
                className="w-full rounded-xl border border-[#D2E1E1] bg-[#F8FBFB] px-3.5 py-2.5 text-lg font-extrabold tabular-nums text-[#102427] focus:border-[#0B5D60] focus:bg-white focus:outline-none"
              />
              {kind === 'syrup' ? (
                <div className="mt-2 flex flex-wrap gap-1">
                  {[5, 10, 15].map((ml) => (
                    <button
                      key={ml}
                      type="button"
                      onClick={() => setDoseAmount(ml)}
                      className="rounded-lg bg-[#E0F2FE] px-2 py-0.5 text-[11px] font-extrabold text-[#0369A1] hover:bg-[#BAE6FD] cursor-pointer"
                    >
                      {ml} ml ({ml / 5} tsp)
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1">
                  {[0.5, 1, 2].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setDoseAmount(q)}
                      className="rounded-lg bg-[#E6F4F3] px-2.5 py-0.5 text-[11px] font-extrabold text-[#084C52] hover:bg-[#CCEBE8] cursor-pointer"
                    >
                      {q} pill{q > 1 ? 's' : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white p-3.5 shadow-2xs ring-1 ring-[#E4EFEF]">
              <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                {kind === 'syrup'
                  ? 'Total Syrup in Bottle (ml) *'
                  : 'Total Tablets in Sheet *'}
              </label>
              <input
                type="number"
                min={1}
                value={sheetTotalCount}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setSheetTotalCount(v);
                  setRemainingCount(v);
                }}
                className="w-full rounded-xl border border-[#D2E1E1] bg-[#F8FBFB] px-3.5 py-2.5 text-lg font-extrabold tabular-nums text-[#102427] focus:border-[#0B5D60] focus:bg-white focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1">
                {(kind === 'syrup' ? [60, 100, 150, 200] : [10, 15, 20, 30]).map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setSheetTotalCount(preset);
                        setRemainingCount(preset);
                      }}
                      className="rounded-lg bg-[#EBF4F4] px-2 py-0.5 text-[11px] font-extrabold text-[#084C52] hover:bg-[#D5EAEA] cursor-pointer"
                    >
                      {preset}
                      {kind === 'syrup' ? 'ml' : ''}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-3.5 shadow-2xs ring-1 ring-[#E4EFEF]">
              <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                {kind === 'syrup'
                  ? 'Current Syrup Left (ml)'
                  : 'Tablets Left Right Now'}
              </label>
              <input
                type="number"
                min={1}
                value={remainingCount}
                onChange={(e) => setRemainingCount(Number(e.target.value))}
                className="w-full rounded-xl border border-[#D2E1E1] bg-[#F8FBFB] px-3.5 py-2.5 text-lg font-extrabold tabular-nums text-[#102427] focus:border-[#0B5D60] focus:bg-white focus:outline-none"
              />
              <p className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#FFFBEB] px-2 py-1 text-[11px] font-extrabold text-[#B45309]">
                <BellRing className="h-3.5 w-3.5 shrink-0" />
                <span>Refill alert at ≤ 5 {kind === 'syrup' ? 'doses' : 'tablets'}</span>
              </p>
            </div>
          </div>

          {/* STEP 4: EXPLICIT 12-HOUR AM / PM MEDICINE ALARM TIMES */}
          <div className="rounded-3xl border-2 border-[#0B5D60]/15 bg-gradient-to-br from-[#F4FAFA] to-[#FDFBF7] p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B5D60] text-white">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <label className="block text-sm font-extrabold text-[#102427]">
                    Medicine Alarm Time (AM / PM) *
                  </label>
                  <p className="text-[11px] font-semibold text-[#526D73]">
                    Choose exact hour, minute, and AM or PM
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => addTimeSlot('08:00')}
                  className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#92400E] shadow-2xs ring-1 ring-[#FDE68A] hover:bg-[#FFFBEB] cursor-pointer"
                >
                  <Sunrise className="h-3.5 w-3.5 text-[#D97706]" />
                  <span>8:00 AM</span>
                </button>
                <button
                  type="button"
                  onClick={() => addTimeSlot('13:30')}
                  className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#C2410C] shadow-2xs ring-1 ring-[#FED7AA] hover:bg-[#FFF7ED] cursor-pointer"
                >
                  <Sun className="h-3.5 w-3.5 text-[#EA580C]" />
                  <span>1:30 PM</span>
                </button>
                <button
                  type="button"
                  onClick={() => addTimeSlot('21:00')}
                  className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#3730A3] shadow-2xs ring-1 ring-[#C7D2FE] hover:bg-[#EEF2FF] cursor-pointer"
                >
                  <Moon className="h-3.5 w-3.5 text-[#4338CA]" />
                  <span>9:00 PM</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTimes([getOffsetHHMM(1)])}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#FEF3C7] px-2.5 py-1.5 text-[11px] font-extrabold text-[#92400E] ring-1 ring-[#F59E0B]/40 hover:bg-[#FDE68A] cursor-pointer"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  <span>+1 Min Test</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {times.map((timeVal, idx) => (
                <TimePicker12h
                  key={idx}
                  value={timeVal}
                  onChange={(next) => updateTimeSlot(idx, next)}
                  canRemove={times.length > 1}
                  onRemove={() => removeTimeSlot(idx)}
                />
              ))}

              <button
                type="button"
                onClick={() => addTimeSlot('20:00')}
                className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-dashed border-[#0B5D60]/40 bg-white/70 px-4 py-3 text-xs font-extrabold text-[#0B5D60] transition hover:border-[#0B5D60] hover:bg-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Another Time</span>
              </button>
            </div>
          </div>

          {/* STEP 5: MEDICINE PHOTO */}
          <div>
            <label className="mb-2.5 block text-xs font-extrabold tracking-wider text-[#476065] uppercase">
              Medicine Photo (Shown in Alarm Popup)
            </label>
            <div className="grid gap-4 md:grid-cols-12 md:items-center">
              <div className="md:col-span-4">
                <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border-2 border-[#0B5D60]/25 bg-[#F4F8F8] shadow-sm">
                  <img
                    src={imageUrl}
                    alt="Medicine preview"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute bottom-2.5 left-2.5 rounded-xl bg-black/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                    Alarm Preview
                  </div>
                </div>
              </div>

              <div className="space-y-3 md:col-span-8">
                <label className="inline-flex items-center gap-2 rounded-2xl bg-[#0B5D60] px-5 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#084648] active:scale-[0.98] cursor-pointer sm:text-sm">
                  <Camera className="h-4 w-4" />
                  <span>Take Photo / Upload Image</span>
                  <Upload className="h-3.5 w-3.5 opacity-75" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>

                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {PRESET_MEDICINE_IMAGES.map((preset) => {
                    const active = imageUrl === preset.url;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setImageUrl(preset.url)}
                        className={`relative overflow-hidden rounded-2xl border-2 text-left transition cursor-pointer ${
                          active
                            ? 'border-[#0B5D60] shadow-sm ring-2 ring-[#0B5D60]/20'
                            : 'border-[#DCE8E7] opacity-85 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="h-16 w-full object-cover"
                        />
                        {active && (
                          <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#0B5D60] text-white shadow-xs">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                        <p className="truncate bg-white px-2 py-1 text-[10px] font-extrabold text-[#102427]">
                          {preset.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
              Extra Care Note (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Shake syrup well before pouring / Take with warm water"
              className="w-full rounded-2xl border border-[#D2E1E1] bg-[#F8FBFB] px-4 py-3 text-sm font-bold text-[#102427] focus:border-[#0B5D60] focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-xs font-bold text-[#B91C1C]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#15803D] to-[#16A34A] py-4 text-base font-extrabold text-white shadow-md shadow-[#16A34A]/20 transition hover:brightness-105 active:scale-[0.985] cursor-pointer"
          >
            <Save className="h-5 w-5" />
            <span>
              Save {kind === 'syrup' ? 'Syrup' : 'Tablet'} to Daily Schedule
            </span>
          </button>
        </div>
      </form>

      {/* REGISTERED MEDICINES SHEET / BOTTLE INVENTORY */}
      <section className="card-elevated rounded-[1.75rem] border border-white/80 p-5 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xl font-extrabold text-[#102427]">
              Registered Medicines &amp; Stock ({medicines.length})
            </h3>
            <p className="text-xs font-semibold text-[#526D73]">
              Automatic refill warning triggers before the last 5 tablets or 5 syrup doses
            </p>
          </div>
        </div>

        {medicines.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-[#CBE0DF] bg-[#F7FBFB] p-8 text-center">
            <p className="text-sm font-bold text-[#526D73]">
              No medicines registered yet. Fill out the form above to add your first tablet or syrup.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {medicines.map((med) => {
              const low = isLowStock(med);
              const pct = Math.min(
                100,
                Math.round((med.remainingCount / Math.max(1, med.sheetTotalCount)) * 100)
              );
              const syrupDosesLeft =
                med.kind === 'syrup' && med.doseAmount > 0
                  ? Math.floor(med.remainingCount / med.doseAmount)
                  : null;

              return (
                <div
                  key={med.id}
                  className={`card-interactive overflow-hidden rounded-3xl border-2 bg-white ${
                    low ? 'border-[#F59E0B]' : 'border-[#E2ECEB]'
                  }`}
                >
                  <div className="flex gap-4 p-4">
                    <img
                      src={med.imageUrl}
                      alt={med.name}
                      className="h-24 w-24 shrink-0 rounded-2xl border border-[#DCE8E7] object-cover shadow-2xs"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                            med.kind === 'syrup'
                              ? 'bg-[#E0F2FE] text-[#0369A1]'
                              : 'bg-[#E6F4F3] text-[#084C52]'
                          }`}
                        >
                          {med.kind === 'syrup' ? (
                            <Droplets className="h-3 w-3" />
                          ) : (
                            <Pill className="h-3 w-3" />
                          )}
                          {med.kind === 'syrup' ? 'Syrup' : 'Tablet'}
                        </span>
                        {low && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#B45309]">
                            <AlertTriangle className="h-3 w-3" />
                            Refill Soon
                          </span>
                        )}
                      </div>

                      <h4 className="mt-1 truncate text-lg font-extrabold text-[#102427]">
                        {med.name}
                      </h4>
                      <p className="text-xs font-bold text-[#0B5D60]">
                        {formatDoseLabel(med.kind, med.doseAmount, language)} •{' '}
                        {MEAL_TIMING_LABELS[language][med.mealTiming]}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {med.times.map((tm) => (
                          <span
                            key={tm}
                            className="rounded-lg bg-[#EFF6F6] px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[#0B5D60]"
                          >
                            {formatTime12h(tm)}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[#E8F1F1] bg-[#F8FBFB] px-4 py-3.5">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span
                        className={`tabular-nums ${
                          low ? 'text-[#B45309]' : 'text-[#334E55]'
                        }`}
                      >
                        {med.kind === 'syrup'
                          ? `${med.remainingCount} / ${med.sheetTotalCount} ml left (${syrupDosesLeft} doses)`
                          : `${med.remainingCount} / ${med.sheetTotalCount} tablets left in sheet`}
                      </span>
                      <span className="tabular-nums text-[#0B5D60]">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E2ECEC]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          low
                            ? 'bg-gradient-to-r from-[#F59E0B] to-[#D97706]'
                            : 'bg-gradient-to-r from-[#0B5D60] to-[#14B8A6]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onTestAlarm(med.id, med.times[0] ?? '08:00')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#FEF3C7] px-3 py-1.5 text-xs font-extrabold text-[#92400E] transition hover:bg-[#FDE68A] cursor-pointer"
                      >
                        <BellRing className="h-3.5 w-3.5" />
                        <span>Preview Alarm</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRefillMedicine(med.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0B5D60] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#084648] cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>
                            Refill +{med.sheetTotalCount}
                            {med.kind === 'syrup' ? 'ml' : ''}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMedicine(med.id)}
                          title="Remove medicine"
                          className="rounded-xl border border-[#CBD9DC] bg-white p-1.5 text-[#64748B] transition hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
