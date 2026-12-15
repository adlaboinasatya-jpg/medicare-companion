import React, { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Camera,
  Clock,
  Droplets,
  Pill,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { Language, MealTiming, Medicine, MedicineKind } from '../types';
import {
  formatDoseLabel,
  MEAL_TIMING_LABELS,
  PRESET_MEDICINE_IMAGES,
} from '../data/translations';
import { formatTime12h, getOffsetHHMM } from '../utils/time';
import { sanitizeImageFileUpload } from '../utils/security';

interface MedicineRegistryProps {
  medicines: Medicine[];
  language: Language;
  onAddMedicine: (med: Omit<Medicine, 'id' | 'createdAt'>) => void;
  onRefillMedicine: (id: string) => void;
  onDeleteMedicine: (id: string) => void;
  onTestAlarm: (medicineId: string, time: string) => void;
}

/** Compress uploaded camera/gallery image so it stores cleanly in localStorage */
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
        resolve(canvas.toDataURL('image/jpeg', 0.78));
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
      setTimes((prev) => [...prev, value].sort());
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
      setError('Please add at least one medicine reminder time.');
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
      // Strict requirement: remind before last 5 tablets (or 5 syrup doses) finish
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
    <div className="space-y-6">
      {/* REGISTRATION FORM */}
      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-3xl border border-[#D4E4E6] bg-white shadow-xs"
      >
        <div className="border-b border-[#E0ECEC] bg-gradient-to-r from-[#084C52] to-[#0D7377] px-5 py-4 text-white sm:px-6 sm:py-5">
          <h2 className="text-lg font-extrabold sm:text-xl">
            Register Medicine (Tablet or Syrup)
          </h2>
          <p className="mt-0.5 text-xs font-medium text-white/80 sm:text-sm">
            Enter tablet/syrup name, dose quantity, total count in a sheet/bottle, photo, and exact time. Refill reminder triggers automatically before the last 5 tablets!
          </p>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          {/* 1. MEDICINE TYPE: TABLET vs SYRUP */}
          <div>
            <label className="mb-2 block text-xs font-extrabold tracking-wide text-[#334E55] uppercase">
              1. Medicine Type
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => switchKind('tablet')}
                className={`flex items-center justify-center gap-2.5 rounded-2xl border-2 px-4 py-3.5 text-sm font-extrabold transition cursor-pointer sm:text-base ${
                  kind === 'tablet'
                    ? 'border-[#0D7377] bg-[#E6F4F3] text-[#084C52] shadow-2xs'
                    : 'border-[#DCE6E8] bg-[#F8FBFB] text-[#526D73] hover:bg-white'
                }`}
              >
                <Pill className="h-5 w-5" />
                <span>Tablet / Capsule</span>
              </button>
              <button
                type="button"
                onClick={() => switchKind('syrup')}
                className={`flex items-center justify-center gap-2.5 rounded-2xl border-2 px-4 py-3.5 text-sm font-extrabold transition cursor-pointer sm:text-base ${
                  kind === 'syrup'
                    ? 'border-[#0D7377] bg-[#E6F4F3] text-[#084C52] shadow-2xs'
                    : 'border-[#DCE6E8] bg-[#F8FBFB] text-[#526D73] hover:bg-white'
                }`}
              >
                <Droplets className="h-5 w-5" />
                <span>Syrup (Liquid)</span>
              </button>
            </div>
          </div>

          {/* 2. NAME & QUANTITY / SHEET COUNT */}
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
                    ? 'e.g. Benadryl Cough Syrup / Digene'
                    : 'e.g. Amlodipine 5mg / Metformin 500mg'
                }
                className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-4 py-3 text-base font-bold text-[#12262A] focus:border-[#0D7377] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                When to Take (Meal Timing)
              </label>
              <select
                value={mealTiming}
                onChange={(e) => setMealTiming(e.target.value as MealTiming)}
                className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-4 py-3 text-base font-bold text-[#12262A] focus:border-[#0D7377] focus:bg-white focus:outline-none"
              >
                {(
                  [
                    'after_breakfast',
                    'before_meal',
                    'after_meal',
                    'before_sleep',
                    'anytime',
                  ] as MealTiming[]
                ).map((key) => (
                  <option key={key} value={key}>
                    {MEAL_TIMING_LABELS[language][key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                {kind === 'syrup'
                  ? 'Syrup Quantity per Dose (ml) *'
                  : 'No. of Pills per Dose *'}
              </label>
              <input
                type="number"
                min={kind === 'syrup' ? 1 : 0.5}
                step={kind === 'syrup' ? 1 : 0.5}
                value={doseAmount}
                onChange={(e) => setDoseAmount(Number(e.target.value))}
                className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-4 py-3 text-base font-extrabold text-[#12262A]"
              />
              {kind === 'syrup' && doseAmount > 0 && (
                <p className="mt-1 text-[11px] font-bold text-[#0D7377]">
                  ≈ {(doseAmount / 5).toFixed(doseAmount % 5 === 0 ? 0 : 1)} spoon(s)
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                {kind === 'syrup'
                  ? 'Total Syrup in Bottle (ml) *'
                  : 'Total Tablets in a Sheet *'}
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
                className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-4 py-3 text-base font-extrabold text-[#12262A]"
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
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

            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                {kind === 'syrup'
                  ? 'Current Syrup Left (ml)'
                  : 'Current Tablets Left in Sheet'}
              </label>
              <input
                type="number"
                min={1}
                value={remainingCount}
                onChange={(e) => setRemainingCount(Number(e.target.value))}
                className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-4 py-3 text-base font-extrabold text-[#12262A]"
              />
              <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#B45309]">
                <BellRing className="h-3.5 w-3.5 shrink-0" />
                <span>Reminder alerts before last 5 {kind === 'syrup' ? 'doses' : 'tablets'}</span>
              </p>
            </div>
          </div>

          {/* 3. REMINDER TIMES */}
          <div className="rounded-2xl border border-[#DCEAEA] bg-[#F6FAFA] p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#0D7377]" />
                <label className="text-xs font-extrabold tracking-wide text-[#084C52] uppercase">
                  Medicine Alarm Time(s) *
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => addTimeSlot('08:00')}
                  className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#084C52] ring-1 ring-[#CBD9DC] hover:bg-[#E6F4F3] cursor-pointer"
                >
                  + Morning 8:00 AM
                </button>
                <button
                  type="button"
                  onClick={() => addTimeSlot('13:30')}
                  className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#084C52] ring-1 ring-[#CBD9DC] hover:bg-[#E6F4F3] cursor-pointer"
                >
                  + Afternoon 1:30 PM
                </button>
                <button
                  type="button"
                  onClick={() => addTimeSlot('21:00')}
                  className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#084C52] ring-1 ring-[#CBD9DC] hover:bg-[#E6F4F3] cursor-pointer"
                >
                  + Night 9:00 PM
                </button>
                <button
                  type="button"
                  onClick={() => setTimes([getOffsetHHMM(1)])}
                  className="rounded-lg bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-extrabold text-[#92400E] ring-1 ring-[#F59E0B]/40 hover:bg-[#FDE68A] cursor-pointer"
                >
                  Set +1 Min (Live Test)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {times.map((timeVal, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 rounded-xl border border-[#CBD9DC] bg-white px-3 py-2"
                >
                  <input
                    type="time"
                    value={timeVal}
                    onChange={(e) => updateTimeSlot(idx, e.target.value)}
                    className="text-sm font-extrabold text-[#12262A] focus:outline-none"
                  />
                  {times.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTimeSlot(idx)}
                      className="rounded-md p-0.5 text-[#64748B] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() => addTimeSlot('14:00')}
                className="inline-flex items-center gap-1 rounded-xl border border-dashed border-[#0D7377] px-3 py-2 text-xs font-extrabold text-[#084C52] hover:bg-[#E6F4F3] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Time</span>
              </button>
            </div>
          </div>

          {/* 4. MEDICINE PHOTO (UPLOAD OR PRESET) */}
          <div>
            <label className="mb-2 block text-xs font-extrabold tracking-wide text-[#334E55] uppercase">
              Medicine Image (Displayed on Alarm Popup)
            </label>
            <div className="grid gap-4 md:grid-cols-12 md:items-center">
              <div className="md:col-span-4">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-2 border-[#0D7377]/30 bg-[#F4F8F8]">
                  <img
                    src={imageUrl}
                    alt="Medicine preview"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>

              <div className="space-y-3 md:col-span-8">
                <label className="inline-flex items-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-[#084C52] cursor-pointer sm:text-sm">
                  <Camera className="h-4 w-4" />
                  <span>Take Photo / Upload Medicine Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>

                <p className="text-xs font-semibold text-[#526D73]">
                  Or choose a quick photo:
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {PRESET_MEDICINE_IMAGES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      className={`overflow-hidden rounded-xl border-2 text-left transition cursor-pointer ${
                        imageUrl === preset.url
                          ? 'border-[#0D7377] ring-2 ring-[#0D7377]/25'
                          : 'border-[#DCE6E8] opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="h-14 w-full object-cover"
                      />
                      <p className="truncate px-1.5 py-1 text-[10px] font-bold text-[#12262A]">
                        {preset.label}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
              Extra Note (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Shake syrup bottle well / Take with warm water"
              className="w-full rounded-2xl border border-[#CBD9DC] bg-[#F8FBFB] px-4 py-2.5 text-sm font-bold text-[#12262A]"
            />
          </div>

          {error && (
            <p className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2.5 text-xs font-bold text-[#B91C1C]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#16A34A] py-4 text-base font-extrabold text-white shadow-sm transition hover:bg-[#15803D] active:scale-[0.98] cursor-pointer"
          >
            <Save className="h-5 w-5" />
            <span>
              Save {kind === 'syrup' ? 'Syrup' : 'Tablet'} to Schedule
            </span>
          </button>
        </div>
      </form>

      {/* REGISTERED MEDICINES SHEET / BOTTLE INVENTORY */}
      <section className="rounded-3xl border border-[#D4E4E6] bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-extrabold text-[#12262A]">
              Registered Medicines &amp; Sheet Stock ({medicines.length})
            </h3>
            <p className="text-xs font-semibold text-[#526D73]">
              Refill reminder triggers automatically before the last 5 tablets (or 5 syrup doses)
            </p>
          </div>
        </div>

        {medicines.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD9DC] bg-[#F8FBFB] p-8 text-center">
            <p className="text-sm font-bold text-[#526D73]">
              No medicines registered yet. Fill in the form above to add your first tablet or syrup!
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
                  className={`overflow-hidden rounded-2xl border-2 bg-white ${
                    low ? 'border-[#F59E0B]' : 'border-[#E0ECEC]'
                  }`}
                >
                  <div className="flex gap-3.5 p-4">
                    <img
                      src={med.imageUrl}
                      alt={med.name}
                      className="h-24 w-24 shrink-0 rounded-2xl border border-[#DCE6E8] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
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
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-extrabold text-[#B45309]">
                            <AlertTriangle className="h-3 w-3" />
                            Refill Soon (≤5 left)
                          </span>
                        )}
                      </div>

                      <h4 className="mt-1 truncate text-lg font-extrabold text-[#12262A]">
                        {med.name}
                      </h4>
                      <p className="text-xs font-bold text-[#0D7377]">
                        Dose: {formatDoseLabel(med.kind, med.doseAmount, language)} •{' '}
                        {MEAL_TIMING_LABELS[language][med.mealTiming]}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-1">
                        {med.times.map((tm) => (
                          <span
                            key={tm}
                            className="rounded-lg bg-[#F1F7F7] px-2 py-0.5 text-[11px] font-extrabold text-[#12262A]"
                          >
                            {formatTime12h(tm)}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Sheet / Bottle Count Bar */}
                  <div className="border-t border-[#E6EEEE] bg-[#FAFCFC] px-4 py-3">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className={low ? 'text-[#B45309]' : 'text-[#334E55]'}>
                        {med.kind === 'syrup'
                          ? `${med.remainingCount} / ${med.sheetTotalCount} ml left (${syrupDosesLeft} doses)`
                          : `${med.remainingCount} / ${med.sheetTotalCount} tablets left in sheet`}
                      </span>
                      <span className="text-[#084C52]">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E2ECEC]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          low ? 'bg-[#F59E0B]' : 'bg-[#0D7377]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onTestAlarm(med.id, med.times[0] ?? '08:00')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#FEF3C7] px-3 py-1.5 text-xs font-extrabold text-[#92400E] hover:bg-[#FDE68A] cursor-pointer"
                      >
                        <BellRing className="h-3.5 w-3.5" />
                        <span>Test Alarm</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRefillMedicine(med.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0D7377] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#084C52] cursor-pointer"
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
                          className="rounded-xl border border-[#CBD9DC] bg-white p-1.5 text-[#64748B] hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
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
