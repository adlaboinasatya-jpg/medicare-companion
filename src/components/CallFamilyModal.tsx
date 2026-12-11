import React, { useEffect, useState } from 'react';
import { PhoneCall, PhoneOff, UserRound } from 'lucide-react';

interface CallFamilyModalProps {
  targetName: string;
  targetRelation: string;
  phoneNumber: string;
  onEndCall: () => void;
}

export const CallFamilyModal: React.FC<CallFamilyModalProps> = ({
  targetName,
  targetRelation,
  phoneNumber,
  onEndCall,
}) => {
  const [seconds, setSeconds] = useState(0);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const connectTimer = window.setTimeout(() => setConnected(true), 2000);
    const interval = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => {
      window.clearTimeout(connectTimer);
      window.clearInterval(interval);
    };
  }, []);

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#082F33]/85 p-4 backdrop-blur-md">
      <div className="w-full max-w-sm rounded-[2rem] border border-white/15 bg-[#0C3F44] p-8 text-center text-white shadow-2xl">
        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-[#0D7377] ring-8 ring-white/10 animate-pulse-ring">
          <UserRound className="h-12 w-12 text-white" />
        </div>

        <p className="mt-6 text-sm font-bold tracking-wider text-[#99F6E4] uppercase">
          {connected ? 'Connected • Family Care Call' : 'Calling Family Member...'}
        </p>
        <h3 className="mt-1 text-3xl font-extrabold">{targetName}</h3>
        <p className="text-base font-medium text-white/75">
          {targetRelation} • {phoneNumber}
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-base font-bold">
          <PhoneCall className="h-4 w-4 text-[#4ADE80]" />
          <span>
            {connected
              ? `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
              : 'Ringing...'}
          </span>
        </div>

        <button
          type="button"
          onClick={onEndCall}
          className="mt-8 flex w-full items-center justify-center gap-3 rounded-2xl bg-[#DC2626] py-4 text-lg font-extrabold text-white shadow-lg transition hover:bg-[#B91C1C] cursor-pointer"
        >
          <PhoneOff className="h-6 w-6" />
          <span>End Call</span>
        </button>
      </div>
    </div>
  );
};
