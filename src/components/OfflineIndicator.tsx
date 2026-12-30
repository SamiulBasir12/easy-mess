import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { Language } from '../types';

interface OfflineIndicatorProps {
  lang: Language;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  const isBn = lang === 'bn';

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 z-50 inline-flex items-center gap-2 rounded-xl bg-amber-500/95 text-zinc-950 px-3.5 py-2 text-xs font-semibold shadow-xl backdrop-blur-md no-print"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {isBn
          ? 'অফলাইন মোড — সংরক্ষিত তথ্য দেখানো হচ্ছে'
          : 'Offline Mode — Showing cached data'}
      </span>
    </div>
  );
};
