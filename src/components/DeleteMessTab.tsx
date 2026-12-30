import React, { useState } from 'react';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import { archiveMessAtomic } from '../lib/messService';
import { Language, MessDoc } from '../types';

interface DeleteMessTabProps {
  mess: MessDoc;
  currentUserUid: string;
  isAdmin: boolean;
  lang: Language;
  onMessArchived: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export const DeleteMessTab: React.FC<DeleteMessTabProps> = ({
  mess,
  currentUserUid,
  isAdmin,
  lang,
  onMessArchived,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const [confirmName, setConfirmName] = useState('');
  const [busy, setBusy] = useState(false);

  const isMatched = confirmName.trim() === mess.name.trim();

  const handleArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMatched) return;
    setBusy(true);
    try {
      await archiveMessAtomic({
        messId: mess.id,
        inviteCode: mess.inviteCode,
        uid: currentUserUid,
      });
      onToast(
        isBn
          ? 'মেসটি সফলভাবে আর্কাইভ ও বন্ধ করা হয়েছে।'
          : 'Mess has been archived and deactivated.',
      );
      onMessArchived();
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl animate-enter">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-[#FF5A5F]">{t.navDeleteMess}</h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          {isBn
            ? 'এই কাজটি মেসের ইনভাইট কোড বন্ধ করবে এবং আপনার ড্যাশবোর্ড থেকে মেসটি আর্কাইভ করবে।'
            : 'Deactivate this mess, disable its invite link, and remove it from your active dashboard.'}
        </p>
      </div>

      <div className="glass-card rounded-2xl p-6 space-y-5 border border-[#FF5A5F]/25">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FF5A5F]/15 text-[#FF5A5F] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold theme-surface-text">{mess.name}</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {isBn
                ? 'নিরাপত্তার জন্য আপনার পূর্ববর্তী মিল, বাজার খরচ ও জমার রেকর্ড ক্লাউড ডাটাবেসে সুরক্ষিত থাকে, তবে মেসটি বন্ধ হয়ে যাবে এবং নতুন কেউ ইনভাইট লিংক দিয়ে যুক্ত হতে পারবে না।'
                : 'For audit safety, historical meal, expense, and deposit records remain protected in Firestore while the mess is archived and its invite code is permanently disabled.'}
            </p>
          </div>
        </div>

        {!isAdmin ? (
          <div className="pt-3 border-t border-white/[0.06] text-xs text-zinc-400">
            {isBn
              ? 'শুধুমাত্র মেস ম্যানেজার (অ্যাডমিন) এই মেসটি বন্ধ বা আর্কাইভ করতে পারেন।'
              : 'Only a Mess Manager (Admin) can archive or deactivate this mess.'}
          </div>
        ) : (
          <form onSubmit={handleArchive} className="space-y-4 pt-3 border-t border-white/[0.06]">
            <div>
              <label className="block text-xs text-zinc-300 mb-1.5" htmlFor="confirm-mess-name">
                {isBn
                  ? `নিশ্চিত করতে মেসের সঠিক নাম লিখুন: "${mess.name}"`
                  : `Type the exact mess name to confirm: "${mess.name}"`}
              </label>
              <input
                id="confirm-mess-name"
                type="text"
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                placeholder={mess.name}
                className="w-full px-3.5 py-2.5 bg-black/25 border border-[#FF5A5F]/30 focus:border-[#FF5A5F] focus:outline-none rounded-xl text-sm theme-surface-text placeholder:text-zinc-600"
              />
            </div>

            <button
              type="submit"
              disabled={!isMatched || busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF5A5F] hover:bg-[#E8484D] disabled:opacity-40 text-white text-sm font-semibold transition-all cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              {t.navDeleteMess}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
