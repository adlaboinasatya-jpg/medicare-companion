import React from 'react';

interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({ size = 'md', className = '' }) => {
  const dims =
    size === 'sm'
      ? 'h-10 w-10 rounded-xl'
      : size === 'lg'
      ? 'h-16 w-16 rounded-2xl'
      : 'h-12 w-12 rounded-2xl';

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-br from-[#084C52] to-[#0D9488] shadow-sm ring-1 ring-black/5 ${dims} ${className}`}
    >
      <img
        src={`${import.meta.env.BASE_URL}icon-512.png`}
        alt="MediCare Companion Logo"
        onError={(e) => {
          e.currentTarget.src = `${import.meta.env.BASE_URL}logo.svg`;
        }}
        className="h-full w-full object-cover"
      />
    </div>
  );
};
