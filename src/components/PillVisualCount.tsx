import React from 'react';

interface PillVisualCountProps {
  quantity: number;
  unit: 'tablet' | 'capsule' | 'softgel';
  label: string;
  size?: 'md' | 'lg';
}

export const PillVisualCount: React.FC<PillVisualCountProps> = ({
  quantity,
  unit,
  label,
  size = 'md',
}) => {
  const count = Math.min(Math.max(1, quantity), 4);
  const isLg = size === 'lg';

  return (
    <div
      className={`inline-flex items-center gap-3 rounded-2xl border border-[#0D7377]/20 bg-[#E6F4F3] ${
        isLg ? 'px-5 py-3' : 'px-3.5 py-2'
      }`}
    >
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {Array.from({ length: count }).map((_, idx) => (
          <span
            key={idx}
            className={`inline-flex items-center justify-center shadow-sm ${
              unit === 'tablet'
                ? isLg
                  ? 'h-8 w-8 rounded-full border-2 border-[#0D7377] bg-white'
                  : 'h-6 w-6 rounded-full border-2 border-[#0D7377] bg-white'
                : unit === 'capsule'
                ? isLg
                  ? 'h-6 w-10 rounded-full border-2 border-[#C2410C] bg-gradient-to-r from-[#F97316] from-50% to-white to-50%'
                  : 'h-4.5 w-7 rounded-full border-2 border-[#C2410C] bg-gradient-to-r from-[#F97316] from-50% to-white to-50%'
                : isLg
                ? 'h-6 w-9 rounded-full border-2 border-[#B45309] bg-[#FBBF24]'
                : 'h-4.5 w-7 rounded-full border-2 border-[#B45309] bg-[#FBBF24]'
            }`}
          >
            {unit === 'tablet' && (
              <span className="h-[1.5px] w-3.5 bg-[#0D7377]/45" />
            )}
          </span>
        ))}
      </div>
      <span
        className={`font-extrabold tracking-tight text-[#084C52] ${
          isLg ? 'text-2xl' : 'text-base'
        }`}
      >
        {label}
      </span>
    </div>
  );
};
