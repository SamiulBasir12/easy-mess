import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Language } from '../types';

interface PWAInstallButtonProps {
  lang: Language;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const isBn = lang === 'bn';

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] hover:brightness-110 active:scale-[0.99] text-white text-xs font-semibold shadow-md shadow-[#FF5A5F]/20 transition cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{isBn ? 'অ্যাপ ইনস্টল করুন' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.11] border border-black/[0.06] dark:border-white/[0.08] text-xs font-medium text-zinc-700 dark:text-zinc-200 transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#FF5A5F]" />
          <span>{isBn ? 'ফোনে অ্যাপ যোগ করুন' : 'Add to Home Screen'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-[#13141A] border border-white/10 p-5 text-white shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-bold">
                  {isBn ? 'iPhone / iPad-এ ইনস্টল করুন' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-xs text-zinc-300 leading-relaxed list-decimal list-inside">
                <li>
                  {isBn ? (
                    <>
                      Safari ব্রাউজারের নিচে <strong className="text-white inline-flex items-center gap-1"><Share className="w-3 h-3" /> Share</strong> বাটনে ট্যাপ করুন।
                    </>
                  ) : (
                    <>
                      Tap the <strong className="text-white inline-flex items-center gap-1"><Share className="w-3 h-3" /> Share</strong> button in Safari.
                    </>
                  )}
                </li>
                <li>
                  {isBn ? (
                    <>
                      নিচে স্ক্রল করে <strong className="text-white">Add to Home Screen</strong> নির্বাচন করুন।
                    </>
                  ) : (
                    <>
                      Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                    </>
                  )}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition cursor-pointer"
              >
                {isBn ? 'বুঝেছি' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
