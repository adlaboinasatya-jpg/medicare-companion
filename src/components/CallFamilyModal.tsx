import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  PhoneOff,
  Radio,
  UserRound,
} from 'lucide-react';
import {
  buildSmsHref,
  buildTelHref,
  buildWhatsAppHref,
} from '../utils/phone';

interface CallFamilyModalProps {
  targetName: string;
  targetRelation: string;
  phoneNumber: string;
  targetRole: 'elderly' | 'family';
  onEndCall: (durationSeconds: number) => void;
}

export const CallFamilyModal: React.FC<CallFamilyModalProps> = ({
  targetName,
  targetRelation,
  phoneNumber,
  targetRole,
  onEndCall,
}) => {
  const [seconds, setSeconds] = useState(0);
  const [dialed, setDialed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const connectTimer = window.setTimeout(() => setDialed(true), 1200);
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

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(phoneNumber).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const quickMessage =
    targetRole === 'elderly'
      ? `Hi ${targetName}, calling from MediCare Companion to check on your medicines.`
      : `Hi ${targetName}, I need assistance with my medicines on MediCare Companion. Please call me back.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#082F33]/85 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`Calling ${targetName}`}
    >
      <div className="w-full max-w-md rounded-[2rem] border border-white/15 bg-[#0C3F44] p-7 text-center text-white shadow-2xl">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A]/25 px-3 py-1 text-xs font-extrabold text-[#BBF7D0] ring-1 ring-[#4ADE80]/40">
          <Radio className="h-3.5 w-3.5 animate-pulse text-[#4ADE80]" />
          <span>
            {dialed
              ? 'Real Phone Dialer Connected'
              : 'Opening Device Phone Dialer...'}
          </span>
        </div>

        <div className="mx-auto mt-5 flex h-24 w-24 items-center justify-center rounded-full bg-[#0D7377] ring-8 ring-white/10 animate-pulse-ring">
          <UserRound className="h-12 w-12 text-white" />
        </div>

        <p className="mt-5 text-xs font-bold tracking-wider text-[#99F6E4] uppercase">
          {targetRole === 'elderly'
            ? 'Elderly Person Support Call'
            : 'Family Support Call'}
        </p>
        <h3 className="mt-1 text-3xl font-extrabold">{targetName}</h3>
        <p className="mt-1 text-base font-semibold text-white/85">
          {targetRelation} • {phoneNumber}
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-base font-bold">
          <PhoneCall className="h-4 w-4 text-[#4ADE80]" />
          <span>
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </span>
        </div>

        <p className="mt-3 text-xs font-medium text-white/70">
          Your phone&rsquo;s native call dialer has been launched. If your
          browser paused the call prompt, tap &ldquo;Dial Phone Now&rdquo; below.
        </p>

        {/* Direct Native Phone / SMS / WhatsApp / Copy Controls */}
        <div className="mt-5 space-y-2.5">
          <a
            href={buildTelHref(phoneNumber)}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#16A34A] py-3.5 text-base font-extrabold text-white shadow-md transition hover:bg-[#15803D]"
          >
            <PhoneCall className="h-5 w-5" />
            <span>Dial Phone Now ({phoneNumber})</span>
          </a>

          <div className="grid grid-cols-3 gap-2">
            <a
              href={buildSmsHref(phoneNumber, quickMessage)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/12 px-2.5 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/20"
            >
              <MessageSquare className="h-4 w-4 text-[#99F6E4]" />
              <span>SMS</span>
            </a>
            <a
              href={buildWhatsAppHref(phoneNumber, quickMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/12 px-2.5 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/20"
            >
              <MessageCircle className="h-4 w-4 text-[#4ADE80]" />
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/12 px-2.5 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/20 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#4ADE80]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-white/80" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onEndCall(seconds)}
          className="mt-5 flex w-full items-center justify-center gap-3 rounded-2xl bg-[#DC2626] py-3.5 text-base font-extrabold text-white shadow-lg transition hover:bg-[#B91C1C] cursor-pointer"
        >
          <PhoneOff className="h-5 w-5" />
          <span>End &amp; Close Call Screen</span>
        </button>
      </div>
    </div>
  );
};
