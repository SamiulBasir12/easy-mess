import React from 'react';
import { Loader2 } from 'lucide-react';
import { Language } from '../types';

interface SplashScreenProps {
  lang: Language;
  message?: string;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ lang, message }) => {
  const isBn = lang === 'bn';
  return (
    <div className="fixed inset-0 z-[100] app-ambient-bg flex flex-col items-center justify-center px-6 select-none animate-enter">
      {/* Subtle teal glow behind logo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-72 h-72 rounded-full bg-[#0F766E]/25 blur-3xl"
      />

      <div className="relative flex flex-col items-center text-center gap-5">
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[28px] overflow-hidden shadow-[0_20px_60px_rgba(15,118,110,0.45)] ring-1 ring-white/15">
          <img
            src="/easy-mess-icon.png"
            alt="Easy Mess"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="space-y-1.5">
          <h1
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Easy Mess
          </h1>
          <p className="text-xs sm:text-sm font-medium text-teal-300/90 tracking-wide">
            {isBn ? 'সবকিছু সুন্দরভাবে গুছানো' : 'Everything in its place'}
          </p>
        </div>

        <div className="mt-2 inline-flex items-center gap-2 text-xs text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-teal-400" />
          <span>{message || (isBn ? 'লোড হচ্ছে...' : 'Loading...')}</span>
        </div>
      </div>

      <p className="absolute bottom-7 text-[11px] text-zinc-500 tracking-wide">
        Created:{' '}
        <span className="font-semibold text-zinc-300">Samiul &amp; Salman</span>
      </p>
    </div>
  );
};
