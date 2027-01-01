import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Language } from '../types';

const MESS_CALCULATOR_URL = 'https://samiulbasir12.github.io/mess-hisab/';

interface MessCalculatorTabProps {
  lang: Language;
}

export const MessCalculatorTab: React.FC<MessCalculatorTabProps> = ({ lang }) => {
  const isBn = lang === 'bn';
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative w-full h-[calc(100vh-148px)] lg:h-[calc(100vh-116px)] min-h-[600px] rounded-2xl overflow-hidden border border-black/[0.08] dark:border-white/[0.08] bg-white shadow-lg">
      {!loaded && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-[#121318] text-zinc-400">
          <Loader2 className="w-5 h-5 animate-spin text-[#FF5A5F]" />
          <span className="text-xs font-medium">
            {isBn ? 'মেস ক্যালকুলেটর লোড হচ্ছে...' : 'Loading Mess Calculator...'}
          </span>
        </div>
      )}
      <iframe
        src={MESS_CALCULATOR_URL}
        title={isBn ? 'মেস ক্যালকুলেটর' : 'Mess Calculator'}
        allow="clipboard-write"
        onLoad={() => setLoaded(true)}
        className="w-full h-full border-0 block"
      />
    </div>
  );
};
