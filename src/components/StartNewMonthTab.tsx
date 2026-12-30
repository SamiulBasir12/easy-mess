import React, { useState } from 'react';
import { CalendarPlus, CheckCircle2, Loader2, Lock } from 'lucide-react';
import { formatMoney, formatNumber } from '../lib/calculations';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { formatMonthLabel, getTranslations } from '../lib/i18n';
import { saveMonthSetting } from '../lib/messService';
import { Language, MessDoc, MonthSetting, MonthSummary } from '../types';

interface StartNewMonthTabProps {
  mess: MessDoc;
  currentMonth: string;
  currentSummary: MonthSummary;
  currentMonthSetting: MonthSetting | null;
  currentUserUid: string;
  isAdmin: boolean;
  lang: Language;
  onMonthStarted: (newMonth: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

function getNextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const next = new Date(y, m, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
}

export const StartNewMonthTab: React.FC<StartNewMonthTabProps> = ({
  mess,
  currentMonth,
  currentSummary,
  currentMonthSetting,
  currentUserUid,
  isAdmin,
  lang,
  onMonthStarted,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const [targetMonth, setTargetMonth] = useState(getNextMonth(currentMonth));
  const [closeCurrent, setCloseCurrent] = useState(true);
  const [carryForward, setCarryForward] = useState(true);
  const [fixedCost, setFixedCost] = useState(String(currentMonthSetting?.fixedCostPerMember ?? 0));
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  const nonZeroCarryMembers = currentSummary.memberSummaries.filter(
    (s) => Math.abs(s.balance) >= 0.01,
  );

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetMonth || !/^\d{4}-\d{2}$/.test(targetMonth)) return;
    setLoading(true);
    try {
      if (closeCurrent && currentMonth !== targetMonth) {
        await saveMonthSetting({
          messId: mess.id,
          month: currentMonth,
          status: 'closed',
          fixedCostPerMember: currentMonthSetting?.fixedCostPerMember ?? 0,
          note: currentMonthSetting?.note || (isBn ? 'নতুন মাস শুরুর সময় ক্লোজড হয়েছে।' : `Closed when starting ${targetMonth}.`),
          updatedBy: currentUserUid,
        });
      }

      const carryMap: Record<string, number> = {};
      if (carryForward) {
        for (const s of currentSummary.memberSummaries) {
          if (Math.abs(s.balance) >= 0.01) {
            carryMap[s.member.uid] = Math.round((s.balance + Number.EPSILON) * 100) / 100;
          }
        }
      }

      const numFixed = Number(fixedCost);
      await saveMonthSetting({
        messId: mess.id,
        month: targetMonth,
        status: 'open',
        fixedCostPerMember: Number.isFinite(numFixed) && numFixed >= 0 ? Math.min(100000, numFixed) : 0,
        note: note.trim(),
        updatedBy: currentUserUid,
        carryForwardBalances: carryForward ? carryMap : {},
      });

      onToast(
        isBn
          ? `${formatMonthLabel(targetMonth, lang)} সফলভাবে শুরু হয়েছে!`
          : `${formatMonthLabel(targetMonth, lang)} is now open!`,
      );
      onMonthStarted(targetMonth);
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl animate-enter">
      <div>
        <h2 className="text-xl font-bold tracking-tight theme-surface-text">{t.navNewMonth}</h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          {isBn
            ? 'বর্তমান মাসের হিসাব সংরক্ষণ রেখে নতুন মাসের জন্য ফ্রেশ হিসাব চালু করুন।'
            : 'Archive the active month safely and initialize a clean ledger for the upcoming month.'}
        </p>
      </div>

      {/* Current Month Snapshot */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-zinc-400">{isBn ? 'বর্তমান মাস' : 'Current Active Month'}</div>
            <div className="text-lg font-bold theme-surface-text mt-0.5">
              {formatMonthLabel(currentMonth, lang)}
            </div>
          </div>
          <span
            className={`text-xs font-medium ${
              currentMonthSetting?.status === 'closed' ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {currentMonthSetting?.status === 'closed' ? t.monthClosed : t.monthOpen}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/[0.06] text-xs">
          <div>
            <div className="text-zinc-500">{t.kpiTotalMeals}</div>
            <div className="font-mono tabular-nums font-semibold text-sm text-[#3B82F6] mt-0.5">
              {formatNumber(currentSummary.totalMeals)}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">{t.kpiTotalExpenses}</div>
            <div className="font-mono tabular-nums font-semibold text-sm text-[#FF5A5F] mt-0.5">
              {formatMoney(currentSummary.totalExpenses, mess.currency)}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">{t.kpiMealRate}</div>
            <div className="font-mono tabular-nums font-semibold text-sm theme-surface-text mt-0.5">
              {formatMoney(currentSummary.mealRate, mess.currency)}
            </div>
          </div>
        </div>
      </div>

      {!isAdmin ? (
        <div className="glass-card rounded-2xl p-6 flex items-start gap-3">
          <Lock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm text-zinc-400">
            {isBn
              ? 'শুধুমাত্র মেস ম্যানেজার (অ্যাডমিন) নতুন মাস শুরু বা বর্তমান মাস ক্লোজ করতে পারেন।'
              : 'Only a Mess Manager (Admin) can close the current month or initialize a new month.'}
          </div>
        </div>
      ) : (
        <form onSubmit={handleStart} className="glass-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FF5A5F]/15 text-[#FF5A5F] flex items-center justify-center">
              <CalendarPlus className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold theme-surface-text">
              {isBn ? 'নতুন মাসের তথ্য দিন' : 'Configure New Month'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5" htmlFor="new-month-picker">
                {isBn ? 'কোন মাস শুরু করবেন?' : 'Target Month'}
              </label>
              <input
                id="new-month-picker"
                type="month"
                required
                value={targetMonth}
                onChange={(e) => setTargetMonth(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black/25 border border-white/10 focus:border-[#FF5A5F] focus:outline-none rounded-xl text-sm font-mono theme-surface-text"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5" htmlFor="new-month-fixed">
                {t.fixedCostPerMember} ({mess.currency})
              </label>
              <input
                id="new-month-fixed"
                type="number"
                step="0.01"
                min="0"
                max="100000"
                value={fixedCost}
                onChange={(e) => setFixedCost(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black/25 border border-white/10 focus:border-[#FF5A5F] focus:outline-none rounded-xl text-sm font-mono tabular-nums theme-surface-text"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5" htmlFor="new-month-note">
              {t.monthNoteLabel}
            </label>
            <input
              id="new-month-note"
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isBn ? 'ঐচ্ছিক নোট লিখুন...' : 'Optional note for the new month...'}
              className="w-full px-3.5 py-2.5 bg-black/25 border border-white/10 focus:border-[#FF5A5F] focus:outline-none rounded-xl text-sm theme-surface-text placeholder:text-zinc-500"
            />
          </div>

          <label className="flex items-start gap-3 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={closeCurrent}
              onChange={(e) => setCloseCurrent(e.target.checked)}
              className="mt-0.5 accent-[#FF5A5F] w-4 h-4 rounded"
            />
            <span className="text-xs text-zinc-300 leading-relaxed">
              {isBn
                ? `${formatMonthLabel(currentMonth, lang)} ক্লোজ (লক) করে দিন যাতে সদস্যরা আর পুরোনো মাসের হিসাব পরিবর্তন করতে না পারেন। কোনো ডেটা মুছে যাবে না।`
                : `Close and lock ${formatMonthLabel(currentMonth, lang)} so regular members cannot alter past entries. No historical data is deleted.`}
            </span>
          </label>

          <div className="rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 p-3.5 space-y-2.5">
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={carryForward}
                onChange={(e) => setCarryForward(e.target.checked)}
                className="mt-0.5 accent-emerald-500 w-4 h-4 rounded"
              />
              <span className="text-xs text-zinc-200 leading-relaxed">
                <strong className="block text-emerald-300">
                  {isBn
                    ? 'আগের মাসের পাবে/দিবে ব্যালেন্স পরের মাসে ক্যারি-ফরওয়ার্ড করুন'
                    : 'Carry forward member balances to the new month'}
                </strong>
                <span className="text-zinc-400">
                  {isBn
                    ? `এটি চালু থাকলে ${nonZeroCarryMembers.length} জন সদস্যের বর্তমান পাওনা/বকেয়া ব্যালেন্স স্বয়ংক্রিয়ভাবে ${formatMonthLabel(targetMonth, lang)} মাসে যুক্ত হবে।`
                    : `When enabled, ${nonZeroCarryMembers.length} member(s) with non-zero balances will carry them into ${formatMonthLabel(targetMonth, lang)}.`}
                </span>
              </span>
            </label>

            {carryForward && nonZeroCarryMembers.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1 pl-7">
                {nonZeroCarryMembers.slice(0, 8).map((s) => (
                  <span
                    key={s.member.uid}
                    className={`text-[11px] font-mono px-2 py-0.5 rounded-lg border ${
                      s.balance > 0
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                        : 'bg-[#FF5A5F]/10 border-[#FF5A5F]/25 text-[#FF8A8E]'
                    }`}
                  >
                    {s.member.displayName}: {s.balance > 0 ? '+' : ''}
                    {formatMoney(s.balance, mess.currency)}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#FF5A5F] hover:bg-[#E8484D] disabled:opacity-50 text-white text-sm font-semibold shadow-lg shadow-[#FF5A5F]/20 transition-all cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {t.navNewMonth}
          </button>
        </form>
      )}
    </div>
  );
};
