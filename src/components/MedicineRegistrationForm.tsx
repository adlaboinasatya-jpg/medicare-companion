import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Sunrise,
  Upload,
} from 'lucide-react';
import { Medicine, MedicineSchedule, TimeSlot } from '../types';
import { PRESET_MEDICINE_PHOTOS } from '../data/initialData';

interface MedicineRegistrationFormProps {
  onAddMedicine: (med: Omit<Medicine, 'id' | 'confirmedDosesCount'>) => void;
}

const DEFAULT_SLOT_TIMES: Record<TimeSlot, string> = {
  morning: '08:00',
  afternoon: '13:30',
  night: '21:00',
};

export const MedicineRegistrationForm: React.FC<
  MedicineRegistrationFormProps
> = ({ onAddMedicine }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [imageUrl, setImageUrl] = useState(PRESET_MEDICINE_PHOTOS[0].url);
  const [visualCue, setVisualCue] = useState(
    PRESET_MEDICINE_PHOTOS[0].visualCue
  );
  const [totalInitialStock, setTotalInitialStock] = useState(30);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  const [doseQuantity, setDoseQuantity] = useState(1);
  const [doseUnit, setDoseUnit] = useState<'tablet' | 'capsule' | 'softgel'>(
    'tablet'
  );
  const [selectedSlots, setSelectedSlots] = useState<
    Record<TimeSlot, { enabled: boolean; time: string }>
  >({
    morning: { enabled: true, time: DEFAULT_SLOT_TIMES.morning },
    afternoon: { enabled: false, time: DEFAULT_SLOT_TIMES.afternoon },
    night: { enabled: false, time: DEFAULT_SLOT_TIMES.night },
  });
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState('');
  const [instructionEn, setInstructionEn] = useState('');
  const [prescriptionVerified, setPrescriptionVerified] = useState(false);
  const [error, setError] = useState('');
  const [justAdded, setJustAdded] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleSlot = (slot: TimeSlot) => {
    setSelectedSlots((prev) => ({
      ...prev,
      [slot]: { ...prev[slot], enabled: !prev[slot].enabled },
    }));
  };

  const updateSlotTime = (slot: TimeSlot, time: string) => {
    setSelectedSlots((prev) => ({
      ...prev,
      [slot]: { ...prev[slot], time },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Please enter the medicine name.');
      return;
    }

    const activeSchedules: MedicineSchedule[] = (
      ['morning', 'afternoon', 'night'] as TimeSlot[]
    )
      .filter((s) => selectedSlots[s].enabled)
      .map((s) => ({ slot: s, time: selectedSlots[s].time }));

    if (activeSchedules.length === 0) {
      setError('Select at least one schedule timing (Morning, Afternoon, or Night).');
      return;
    }

    if (!prescriptionVerified) {
      setError(
        'Safety requirement: Please verify the medicine photo and dosage against the doctor’s prescription.'
      );
      return;
    }

    const finalEn =
      instructionEn.trim() ||
      `Take ${doseQuantity} ${doseUnit}${doseQuantity > 1 ? 's' : ''} (${visualCue.toLowerCase()}) with water as prescribed.`;

    onAddMedicine({
      name: name.trim(),
      purpose: purpose.trim() || 'Daily Prescribed Medication',
      imageUrl,
      totalInitialStock: Math.max(1, totalInitialStock),
      remainingStock: Math.max(1, totalInitialStock),
      lowStockThreshold: Math.max(1, lowStockThreshold),
      doseQuantity: Math.max(1, doseQuantity),
      doseUnit,
      schedules: activeSchedules,
      instruction: {
        en: finalEn,
        te: `వైద్యుల సూచన ప్రకారం, ${
          doseQuantity === 1 ? 'ఒక మాత్ర' : `${doseQuantity} మాత్రలు`
        } నీటితో వేసుకోండి.`,
        hi: `डॉक्टर की सलाह के अनुसार, पानी के साथ ${doseQuantity} गोली लें।`,
      },
      startDate,
      endDate: endDate || undefined,
      prescriptionVerified: true,
      visualCue: visualCue.trim() || 'Prescribed medicine tablet',
    });

    setJustAdded(name.trim());
    setName('');
    setPurpose('');
    setInstructionEn('');
    setPrescriptionVerified(false);
    window.setTimeout(() => setJustAdded(''), 4000);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-[#E6DFD3] bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEBE2] pb-5">
        <div>
          <h3 className="text-2xl font-extrabold text-[#1C252C]">
            Register New Medicine
          </h3>
          <p className="mt-1 text-sm font-medium text-[#5B6B76]">
            Upload a clear photo so the elderly person can recognize the pill
            visually without needing to read labels.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-2xl bg-[#E6F4F3] px-3.5 py-2 text-xs font-bold text-[#084C52]">
          <ShieldCheck className="h-4 w-4" />
          <span>Caregiver Verified Entry</span>
        </div>
      </div>

      {justAdded && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-4 text-sm font-bold text-[#166534]">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>
            &ldquo;{justAdded}&rdquo; has been added to today&rsquo;s schedule
            and stock inventory!
          </span>
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm font-bold text-[#991B1B]">
          {error}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Medicine Photo Upload & Studio Presets */}
        <div className="space-y-4 lg:col-span-5">
          <label className="block text-sm font-extrabold text-[#1C252C]">
            Medicine Photograph (For Visual Recognition)
          </label>
          <div className="relative overflow-hidden rounded-3xl border-2 border-dashed border-[#CBD5E1] bg-[#F7F4EE] aspect-[4/3]">
            <img
              src={imageUrl}
              alt="Medicine preview"
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2.5 text-xs font-extrabold text-white shadow-md transition hover:bg-[#084C52] cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Upload Real Photo</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#5B6B76]">
              <Camera className="h-3.5 w-3.5" />
              <span>Or choose a clear sample photo:</span>
            </p>
            <div className="grid grid-cols-4 gap-2">
              {PRESET_MEDICINE_PHOTOS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setImageUrl(preset.url);
                    setVisualCue(preset.visualCue);
                  }}
                  title={preset.label}
                  className={`overflow-hidden rounded-xl border-2 transition cursor-pointer ${
                    imageUrl === preset.url
                      ? 'border-[#0D7377] ring-2 ring-[#0D7377]/25'
                      : 'border-[#E6DFD3] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="h-14 w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
              Visual Shape / Color Cue (Spoken &amp; Shown)
            </label>
            <input
              type="text"
              value={visualCue}
              onChange={(e) => setVisualCue(e.target.value)}
              placeholder="e.g., Small pink round tablet in silver strip"
              className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#1C252C] focus:border-[#0D7377] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Right: Prescription Details & Schedule */}
        <div className="space-y-5 lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                Medicine Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Telmisartan 40mg"
                className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-4 py-2.5 text-sm font-semibold text-[#1C252C] focus:border-[#0D7377] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                Health Purpose
              </label>
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g., Blood Pressure / Thyroid"
                className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-4 py-2.5 text-sm font-semibold text-[#1C252C] focus:border-[#0D7377] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                Total Tablets
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={totalInitialStock}
                onChange={(e) => setTotalInitialStock(Number(e.target.value))}
                className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C] focus:border-[#0D7377] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                Per Dose Qty
              </label>
              <input
                type="number"
                min={1}
                max={4}
                value={doseQuantity}
                onChange={(e) => setDoseQuantity(Number(e.target.value))}
                className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C] focus:border-[#0D7377] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                Pill Form
              </label>
              <select
                value={doseUnit}
                onChange={(e) =>
                  setDoseUnit(
                    e.target.value as 'tablet' | 'capsule' | 'softgel'
                  )
                }
                className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3 py-2.5 text-sm font-bold text-[#1C252C] focus:border-[#0D7377] focus:bg-white focus:outline-none"
              >
                <option value="tablet">Tablet</option>
                <option value="capsule">Capsule</option>
                <option value="softgel">Softgel</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                Low-Stock Alert
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(Number(e.target.value))}
                className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C] focus:border-[#0D7377] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Schedule Builder */}
          <div>
            <label className="mb-2 block text-xs font-extrabold text-[#475569]">
              Daily Schedule Timings *
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  { slot: 'morning', label: 'Morning', icon: Sunrise },
                  { slot: 'afternoon', label: 'Afternoon', icon: Sun },
                  { slot: 'night', label: 'Night', icon: Moon },
                ] as const
              ).map(({ slot, label, icon: Icon }) => {
                const active = selectedSlots[slot].enabled;
                return (
                  <div
                    key={slot}
                    className={`rounded-2xl border-2 p-3 transition ${
                      active
                        ? 'border-[#0D7377] bg-[#E6F4F3]/60'
                        : 'border-[#E6DFD3] bg-[#FAF8F4]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSlot(slot)}
                      className="flex w-full items-center justify-between text-sm font-extrabold text-[#1C252C] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-[#0D7377]" />
                        {label}
                      </span>
                      <span
                        className={`h-4 w-4 rounded-full border-2 ${
                          active
                            ? 'border-[#0D7377] bg-[#0D7377]'
                            : 'border-[#94A3B8] bg-white'
                        }`}
                      />
                    </button>
                    {active && (
                      <input
                        type="time"
                        value={selectedSlots[slot].time}
                        onChange={(e) => updateSlotTime(slot, e.target.value)}
                        className="mt-2.5 w-full rounded-xl border border-[#0D7377]/30 bg-white px-2.5 py-1.5 text-sm font-bold text-[#084C52]"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Start / End Dates */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-semibold text-[#1C252C]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                End Date (Optional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-semibold text-[#1C252C]"
              />
            </div>
          </div>

          {/* Voice Instruction */}
          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
              Voice Guidance Instruction (Optional — Auto-generated in English, Telugu &amp; Hindi)
            </label>
            <input
              type="text"
              value={instructionEn}
              onChange={(e) => setInstructionEn(e.target.value)}
              placeholder="e.g., Take 1 tablet after breakfast with warm water"
              className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-4 py-2.5 text-sm font-medium text-[#1C252C] focus:border-[#0D7377] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Mandatory Safety Verification Notice */}
          <label className="flex items-start gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 cursor-pointer">
            <input
              type="checkbox"
              checked={prescriptionVerified}
              onChange={(e) => setPrescriptionVerified(e.target.checked)}
              className="mt-1 h-4 w-4 rounded accent-[#0D7377]"
            />
            <span className="text-xs font-semibold leading-relaxed text-[#78350F]">
              <strong>Safety Verification:</strong> I confirm this medicine
              photograph, tablet count, and schedule have been verified against
              a doctor&rsquo;s prescription. The image is used strictly to help
              the elderly person visually recognize the medicine, never for AI
              diagnosis.
            </span>
          </label>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D7377] px-6 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-[#084C52] cursor-pointer sm:w-auto"
          >
            <Plus className="h-5 w-5" />
            <span>Register Medicine &amp; Schedule</span>
          </button>
        </div>
      </div>
    </form>
  );
};
