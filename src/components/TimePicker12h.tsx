import React from 'react';
import { Moon, Sun, X } from 'lucide-react';

interface TimePicker12hProps {
  /** 24-hour HH:mm string, e.g. "08:30" or "21:15" */
  value: string;
  onChange: (next24h: string) => void;
  onRemove?: () => void;
  canRemove?: boolean;
}

function parse24hTo12h(hhmm: string): {
  hour12: number;
  minute: number;
  period: 'AM' | 'PM';
} {
  const [hRaw, mRaw] = hhmm.split(':');
  const h = Number(hRaw);
  const m = Number(mRaw);
  const safeH = Number.isFinite(h) && h >= 0 && h <= 23 ? h : 8;
  const safeM = Number.isFinite(m) && m >= 0 && m <= 59 ? m : 0;
  const period: 'AM' | 'PM' = safeH >= 12 ? 'PM' : 'AM';
  const hour12 = safeH % 12 === 0 ? 12 : safeH % 12;
  return { hour12, minute: safeM, period };
}

function format12hTo24h(
  hour12: number,
  minute: number,
  period: 'AM' | 'PM'
): string {
  let h24 = hour12 % 12;
  if (period === 'PM') h24 += 12;
  return `${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

export const TimePicker12h: React.FC<TimePicker12hProps> = ({
  value,
  onChange,
  onRemove,
  canRemove = false,
}) => {
  const { hour12, minute, period } = parse24hTo12h(value);

  const update = (nextHour: number, nextMin: number, nextPeriod: 'AM' | 'PM') => {
    onChange(format12hTo24h(nextHour, nextMin, nextPeriod));
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-[#D4E2E2] bg-white p-2 shadow-xs transition focus-within:border-[#0B5D60] focus-within:ring-2 focus-within:ring-[#0B5D60]/15">
      {/* Hour + Minute Selectors */}
      <div className="flex items-center gap-1 rounded-xl bg-[#F4F8F8] px-2 py-1">
        <select
          aria-label="Hour"
          value={hour12}
          onChange={(e) => update(Number(e.target.value), minute, period)}
          className="bg-transparent py-1 pr-0.5 text-base font-extrabold tabular-nums text-[#142426] focus:outline-none cursor-pointer"
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}
            </option>
          ))}
        </select>

        <span className="text-base font-extrabold text-[#0B5D60]">:</span>

        <select
          aria-label="Minute"
          value={minute}
          onChange={(e) => update(hour12, Number(e.target.value), period)}
          className="bg-transparent py-1 pl-0.5 text-base font-extrabold tabular-nums text-[#142426] focus:outline-none cursor-pointer"
        >
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {String(m).padStart(2, '0')}
            </option>
          ))}
        </select>
      </div>

      {/* Explicit AM / PM Toggle Buttons */}
      <div
        className="inline-flex rounded-xl bg-[#EEF4F4] p-1"
        role="group"
        aria-label="AM or PM"
      >
        <button
          type="button"
          onClick={() => update(hour12, minute, 'AM')}
          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
            period === 'AM'
              ? 'bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white shadow-xs'
              : 'text-[#526468] hover:text-[#142426]'
          }`}
        >
          <Sun className="h-3.5 w-3.5" />
          <span>AM</span>
        </button>

        <button
          type="button"
          onClick={() => update(hour12, minute, 'PM')}
          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
            period === 'PM'
              ? 'bg-gradient-to-r from-[#4338CA] to-[#312E81] text-white shadow-xs'
              : 'text-[#526468] hover:text-[#142426]'
          }`}
        >
          <Moon className="h-3.5 w-3.5" />
          <span>PM</span>
        </button>
      </div>

      {canRemove && onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove time"
          className="rounded-xl p-1.5 text-[#64748B] transition hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
