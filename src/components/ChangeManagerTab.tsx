import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Loader2, ShieldCheck } from 'lucide-react';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import { transferManagerAtomic } from '../lib/messService';
import { Language, MessDoc, MessMember } from '../types';
import { MemberAvatar } from './MemberAvatar';

interface ChangeManagerTabProps {
  mess: MessDoc;
  members: MessMember[];
  currentUserUid: string;
  isAdmin: boolean;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export const ChangeManagerTab: React.FC<ChangeManagerTabProps> = ({
  mess,
  members,
  currentUserUid,
  isAdmin,
  lang,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const activeMembers = useMemo(() => members.filter((m) => m.status === 'active'), [members]);
  const managers = activeMembers.filter((m) => m.role === 'admin' || m.role === 'manager');
  const candidates = activeMembers.filter((m) => m.uid !== currentUserUid);

  const [selectedUid, setSelectedUid] = useState(candidates[0]?.uid || '');
  const [demoteSelf, setDemoteSelf] = useState(true);
  const [busy, setBusy] = useState(false);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUid) return;
    setBusy(true);
    try {
      await transferManagerAtomic({
        messId: mess.id,
        currentAdminUid: currentUserUid,
        nextAdminUid: selectedUid,
        demoteSelf,
      });
      const target = members.find((m) => m.uid === selectedUid);
      onToast(
        isBn
          ? `${target?.displayName || 'সদস্য'} এখন নতুন ম্যানেজার!`
          : `${target?.displayName || 'Member'} is now a Mess Manager!`,
      );
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl animate-enter">
      <div>
        <h2 className="text-xl font-bold tracking-tight theme-surface-text">{t.navChangeManager}</h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          {isBn
            ? 'মেসের পরিচালনার দায়িত্ব অন্য একজন সক্রিয় সদস্যের কাছে নিরাপদে হস্তান্তর করুন।'
            : 'Safely assign or hand over manager permissions to another active roommate.'}
        </p>
      </div>

      {/* Current Manager(s) */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-semibold theme-surface-text">
          {isBn ? 'বর্তমান ম্যানেজার' : 'Current Manager'} ({managers.length})
        </h3>
        <div className="divide-y divide-white/[0.06]">
          {managers.map((m) => (
            <div key={m.uid} className="py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <MemberAvatar name={m.displayName} seed={m.uid} photoURL={m.photoURL} size="md" />
                <div>
                  <div className="text-sm font-semibold theme-surface-text">
                    {m.displayName}
                    {m.uid === currentUserUid && (
                      <span className="text-xs font-normal text-zinc-500 ml-1.5">
                        ({isBn ? 'আপনি' : 'You'})
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-400">
                    {m.roomLabel || (m.role === 'admin' ? t.roleAdmin : t.roleManager)}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#FF5A5F]">
                <ShieldCheck className="w-4 h-4" />
                {m.role === 'admin' ? t.roleAdmin : t.roleManager}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Transfer Form */}
      {isAdmin ? (
        candidates.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-sm text-zinc-400">
            {isBn
              ? 'ম্যানেজার পরিবর্তন করতে আগে ইনভাইট লিংক দিয়ে অন্য একজন সদস্যকে যুক্ত করুন।'
              : 'Invite at least one other active member before transferring the manager role.'}
          </div>
        ) : (
          <form onSubmit={handleTransfer} className="glass-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#3B82F6]/15 text-[#60A5FA] flex items-center justify-center">
                <ArrowRightLeft className="w-4 h-4" />
              </div>
              <h3 className="text-base font-semibold theme-surface-text">
                {isBn ? 'নতুন ম্যানেজার নির্বাচন করুন' : 'Select New Manager'}
              </h3>
            </div>

            <div className="space-y-2">
              {candidates.map((m) => (
                <label
                  key={m.uid}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    selectedUid === m.uid
                      ? 'bg-[#FF5A5F]/12 border-[#FF5A5F]/50'
                      : 'bg-black/20 border-white/[0.06] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <MemberAvatar name={m.displayName} seed={m.uid} photoURL={m.photoURL} size="sm" />
                    <div>
                      <div className="text-sm font-medium theme-surface-text">{m.displayName}</div>
                      <div className="text-xs text-zinc-400">
                        {m.role === 'admin' ? t.roleAdmin : m.role === 'manager' ? t.roleManager : t.roleMember}
                        {m.roomLabel ? ` · ${m.roomLabel}` : ''}
                      </div>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="nextManager"
                    value={m.uid}
                    checked={selectedUid === m.uid}
                    onChange={() => setSelectedUid(m.uid)}
                    className="accent-[#FF5A5F] w-4 h-4"
                  />
                </label>
              ))}
            </div>

            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={demoteSelf}
                onChange={(e) => setDemoteSelf(e.target.checked)}
                className="mt-0.5 accent-[#FF5A5F] w-4 h-4 rounded"
              />
              <span className="text-xs text-zinc-300 leading-relaxed">
                {isBn
                  ? 'হস্তান্তরের পর আমার রোল সাধারণ মেম্বার হিসেবে পরিবর্তন করুন।'
                  : 'Switch my own role to regular Member after handing over management.'}
              </span>
            </label>

            <button
              type="submit"
              disabled={busy || !selectedUid}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF5A5F] hover:bg-[#E8484D] disabled:opacity-50 text-white text-sm font-semibold shadow-lg shadow-[#FF5A5F]/20 transition-all cursor-pointer"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {t.navChangeManager}
            </button>
          </form>
        )
      ) : (
        <div className="glass-card rounded-2xl p-6 text-sm text-zinc-400">
          {isBn
            ? 'শুধুমাত্র বর্তমান ম্যানেজার এই পরিবর্তন করতে পারেন।'
            : 'Only a current manager can hand over or promote manager permissions.'}
        </div>
      )}
    </div>
  );
};
