import React, { useEffect, useMemo, useState } from 'react';
import { CalendarOff, Clock, Grid3x3, Loader2, Lock, Minus, Moon, Plus, Save, Soup, Sparkles, Sun, Trash2, UserPlus } from 'lucide-react';
import { formatNumber, getTodayISO, round2 } from '../lib/calculations';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import {
  deleteMealEntry,
  deleteMealLeave,
  isDateInLeave,
  isMealSlotLockedByCutoff,
  saveMealEntry,
  saveMealLeave,
} from '../lib/messService';
import { Language, MealCutoffConfig, MealEntry, MealLeave, MessMember } from '../types';
import { MealRequestModal } from './MealRequestModal';
import { MemberAvatar } from './MemberAvatar';

interface MealsTabProps {
  messId: string;
  members: MessMember[];
  meals: MealEntry[];
  mealLeaves: MealLeave[];
  selectedMonth: string;
  currentUserUid: string;
  isAdmin: boolean;
  isMonthClosed: boolean;
  mealCutoff?: MealCutoffConfig;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

interface DraftRow {
  breakfast: number;
  lunch: number;
  dinner: number;
  guestMeals: number;
  note: string;
  dirty: boolean;
}

export const MealsTab: React.FC<MealsTabProps> = ({
  messId,
  members,
  meals,
  mealLeaves,
  selectedMonth,
  currentUserUid,
  isAdmin,
  isMonthClosed,
  mealCutoff,
  lang,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const today = getTodayISO();
  const defaultDate = today.startsWith(selectedMonth) ? today : `${selectedMonth}-01`;
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [viewMode, setViewMode] = useState<'daily' | 'matrix' | 'history' | 'leaves'>('daily');
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [requestModalOpen, setRequestModalOpen] = useState(false);

  // Leave / Off-Meal form state
  const [leaveMemberUid, setLeaveMemberUid] = useState(currentUserUid);
  const [leaveStartDate, setLeaveStartDate] = useState(defaultDate);
  const [leaveEndDate, setLeaveEndDate] = useState(defaultDate);
  const [leaveReason, setLeaveReason] = useState('');
  const [savingLeave, setSavingLeave] = useState(false);
  const [deletingLeaveId, setDeletingLeaveId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedDate.startsWith(selectedMonth)) {
      const next = today.startsWith(selectedMonth) ? today : `${selectedMonth}-01`;
      setSelectedDate(next);
    }
  }, [selectedMonth, selectedDate, today]);

  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'active').sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [members],
  );

  const dayMealsMap = useMemo(() => {
    const map = new Map<string, MealEntry>();
    for (const m of meals) {
      if (m.date === selectedDate) map.set(m.memberUid, m);
    }
    return map;
  }, [meals, selectedDate]);

  useEffect(() => {
    const nextDrafts: Record<string, DraftRow> = {};
    for (const member of activeMembers) {
      const existing = dayMealsMap.get(member.uid);
      nextDrafts[member.uid] = {
        breakfast: existing?.breakfast ?? 0,
        lunch: existing?.lunch ?? 0,
        dinner: existing?.dinner ?? 0,
        guestMeals: existing?.guestMeals ?? 0,
        note: existing?.note ?? '',
        dirty: false,
      };
    }
    setDrafts(nextDrafts);
  }, [activeMembers, dayMealsMap]);

  const canEditMember = (uid: string) => {
    if (isAdmin) return true;
    if (isMonthClosed) return false;
    return uid === currentUserUid;
  };

  const canEditSlot = (uid: string, field: 'breakfast' | 'lunch' | 'dinner' | 'guestMeals') => {
    if (!canEditMember(uid)) return false;
    if (isAdmin || field === 'guestMeals') return true;
    return !isMealSlotLockedByCutoff(mealCutoff, selectedDate, field);
  };

  const adjustField = (uid: string, field: 'breakfast' | 'lunch' | 'dinner' | 'guestMeals', delta: number) => {
    setDrafts((prev) => {
      const current = prev[uid] || { breakfast: 0, lunch: 0, dinner: 0, guestMeals: 0, note: '', dirty: false };
      const maxVal = field === 'guestMeals' ? 20 : 10;
      const nextVal = Math.min(maxVal, Math.max(0, round2(current[field] + delta)));
      return {
        ...prev,
        [uid]: {
          ...current,
          [field]: nextVal,
          dirty: true,
        },
      };
    });
  };

  const setFieldValue = (uid: string, field: 'breakfast' | 'lunch' | 'dinner' | 'guestMeals', val: string) => {
    const num = Number(val);
    const maxVal = field === 'guestMeals' ? 20 : 10;
    const safe = Number.isFinite(num) ? Math.min(maxVal, Math.max(0, round2(num))) : 0;
    setDrafts((prev) => {
      const current = prev[uid] || { breakfast: 0, lunch: 0, dinner: 0, guestMeals: 0, note: '', dirty: false };
      return {
        ...prev,
        [uid]: { ...current, [field]: safe, dirty: true },
      };
    });
  };

  const handleSaveRow = async (member: MessMember) => {
    const draft = drafts[member.uid];
    if (!draft) return;
    setSavingUid(member.uid);
    try {
      await saveMealEntry({
        messId,
        memberUid: member.uid,
        memberName: member.displayName,
        date: selectedDate,
        breakfast: draft.breakfast,
        lunch: draft.lunch,
        dinner: draft.dinner,
        guestMeals: draft.guestMeals,
        note: draft.note,
        enteredBy: currentUserUid,
        existingId: dayMealsMap.get(member.uid)?.id,
      });
      setDrafts((prev) => ({
        ...prev,
        [member.uid]: { ...draft, dirty: false },
      }));
      onToast(t.savedSuccess);
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSavingUid(null);
    }
  };

  const handleSaveAll = async () => {
    const targets = activeMembers.filter((m) => canEditMember(m.uid) && drafts[m.uid]?.dirty);
    if (targets.length === 0) return;
    setSavingAll(true);
    try {
      await Promise.all(
        targets.map((member) => {
          const draft = drafts[member.uid];
          return saveMealEntry({
            messId,
            memberUid: member.uid,
            memberName: member.displayName,
            date: selectedDate,
            breakfast: draft.breakfast,
            lunch: draft.lunch,
            dinner: draft.dinner,
            guestMeals: draft.guestMeals,
            note: draft.note,
            enteredBy: currentUserUid,
            existingId: dayMealsMap.get(member.uid)?.id,
          });
        }),
      );
      onToast(t.savedSuccess);
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSavingAll(false);
    }
  };

  const handleFillDefaults = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const m of activeMembers) {
        if (!canEditMember(m.uid)) continue;
        const row = next[m.uid];
        if (row && row.breakfast === 0 && row.lunch === 0 && row.dinner === 0 && row.guestMeals === 0) {
          next[m.uid] = { ...row, breakfast: 1, lunch: 1, dinner: 1, dirty: true };
        }
      }
      return next;
    });
  };

  const handleDelete = async (mealId: string) => {
    try {
      await deleteMealEntry(messId, mealId);
      setConfirmDeleteId(null);
      onToast(isBn ? 'মিল এন্ট্রি মুছে ফেলা হয়েছে' : 'Meal entry removed');
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    }
  };

  const dirtyCount = activeMembers.filter((m) => canEditMember(m.uid) && drafts[m.uid]?.dirty).length;
  const dayTotalMeals = activeMembers.reduce((sum, m) => {
    const d = drafts[m.uid];
    return sum + (d ? d.breakfast + d.lunch + d.dinner + d.guestMeals : 0);
  }, 0);

  const sortedHistory = useMemo(
    () => [...meals].sort((a, b) => b.date.localeCompare(a.date) || a.memberName.localeCompare(b.memberName)),
    [meals],
  );

  // --- Matrix View Computed Data ---
  const daysInMonth = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    if (!y || !m) return 30;
    return new Date(y, m, 0).getDate();
  }, [selectedMonth]);

  const monthDays = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => String(i + 1).padStart(2, '0')),
    [daysInMonth],
  );

  const mealLookup = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of meals) {
      map.set(`${m.memberUid}_${m.date}`, m.totalMeals);
    }
    return map;
  }, [meals]);

  const isMemberOnLeave = (uid: string, dateISO: string): MealLeave | undefined =>
    mealLeaves.find((l) => l.memberUid === uid && isDateInLeave(dateISO, l.startDate, l.endDate));

  const matrixTotals = useMemo(() => {
    const dayTotals: Record<string, number> = {};
    const memberTotals: Record<string, number> = {};
    let grandTotal = 0;

    for (const day of monthDays) dayTotals[day] = 0;
    for (const member of activeMembers) {
      let mSum = 0;
      for (const day of monthDays) {
        const val = mealLookup.get(`${member.uid}_${selectedMonth}-${day}`) ?? 0;
        mSum += val;
        dayTotals[day] += val;
      }
      memberTotals[member.uid] = round2(mSum);
      grandTotal += mSum;
    }
    return { dayTotals, memberTotals, grandTotal: round2(grandTotal) };
  }, [activeMembers, monthDays, mealLookup, selectedMonth]);

  const sortedLeaves = useMemo(
    () => [...mealLeaves].sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [mealLeaves],
  );

  const handleSaveLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveStartDate) return;
    const targetUid = isAdmin ? leaveMemberUid : currentUserUid;
    const targetMember = members.find((m) => m.uid === targetUid);
    if (!targetMember) return;
    if (leaveEndDate && leaveEndDate < leaveStartDate) {
      onToast(
        isBn ? 'শেষের তারিখ শুরুর তারিখের আগে হতে পারবে না' : 'End date cannot be before start date',
        'error',
      );
      return;
    }
    setSavingLeave(true);
    try {
      await saveMealLeave({
        messId,
        memberUid: targetMember.uid,
        memberName: targetMember.displayName,
        startDate: leaveStartDate,
        endDate: leaveEndDate || leaveStartDate,
        reason: leaveReason.trim(),
        createdBy: currentUserUid,
      });
      setLeaveReason('');
      onToast(isBn ? 'ছুটি / মিল অফ সেভ করা হয়েছে' : 'Leave / off-meal saved');
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSavingLeave(false);
    }
  };

  const handleDeleteLeave = async (leaveId: string) => {
    setDeletingLeaveId(leaveId);
    try {
      await deleteMealLeave(messId, leaveId);
      onToast(isBn ? 'ছুটির এন্ট্রি মুছে ফেলা হয়েছে' : 'Leave entry removed');
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setDeletingLeaveId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & View Mode Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">{t.mealsTitle}</h2>
          <p className="text-sm text-zinc-400 mt-0.5">{t.mealsSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          {members.find((m) => m.uid === currentUserUid && m.status === 'active') && (
            <button
              type="button"
              onClick={() => setRequestModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF5A5F] via-[#E11D48] to-[#BE123C] hover:brightness-110 active:scale-[0.98] text-white text-xs font-bold shadow-[0_8px_22px_rgba(225,29,72,0.32)] transition cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {t.openMealRequestBtn}
            </button>
          )}

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#141419] border border-white/[0.08] rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'daily' ? 'bg-[#E11D48] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.dailySheetTab}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'matrix' ? 'bg-[#E11D48] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />
              {isBn ? 'গ্রিড ভিউ' : 'Grid View'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('history')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'history' ? 'bg-[#E11D48] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.monthlyHistoryTab}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('leaves')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'leaves' ? 'bg-[#E11D48] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <CalendarOff className="w-3.5 h-3.5" />
              {isBn ? 'ছুটি / অফ' : 'Leave / Off'}
            </button>
          </div>
        </div>
      </div>

      {/* Compact Personal Smart Meal Request Quick Card */}
      {(() => {
        const myMember = members.find((m) => m.uid === currentUserUid && m.status === 'active');
        if (!myMember) return null;
        const myMeal = dayMealsMap.get(currentUserUid);
        const myTotal = round2(
          (myMeal?.breakfast ?? 0) +
            (myMeal?.lunch ?? 0) +
            (myMeal?.dinner ?? 0) +
            (myMeal?.guestMeals ?? 0),
        );
        return (
          <button
            type="button"
            onClick={() => setRequestModalOpen(true)}
            className="w-full text-left p-[1px] rounded-2xl bg-gradient-to-r from-amber-400/30 via-blue-500/30 to-purple-500/30 hover:from-amber-400/50 hover:via-blue-500/50 hover:to-purple-500/50 transition-all duration-300 cursor-pointer group"
          >
            <div className="rounded-[calc(1rem-1px)] bg-[#10121A]/92 backdrop-blur-xl px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF5A5F]/20 to-purple-500/20 border border-white/10 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Sparkles className="w-4 h-4 text-[#FF7A7E]" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-bold text-white">{t.mealRequestTitle}</span>
                    {myMember.autoMeal && (
                      <span className="text-[11px] font-semibold text-emerald-400">
                        · {t.autoMealTitle}: {t.autoMealActiveBadge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 truncate mt-0.5">
                    {selectedDate} · {t.mealRequestSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <Sun className="w-3.5 h-3.5" />
                    {formatNumber(myMeal?.breakfast ?? 0)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-blue-300">
                    <Soup className="w-3.5 h-3.5" />
                    {formatNumber(myMeal?.lunch ?? 0)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-purple-300">
                    <Moon className="w-3.5 h-3.5" />
                    {formatNumber(myMeal?.dinner ?? 0)}
                  </span>
                </div>
                <span className="text-xs font-semibold text-white/90 group-hover:text-[#FF7A7E] transition-colors whitespace-nowrap">
                  {t.total}: <strong className="font-mono">{formatNumber(myTotal)}</strong>
                </span>
              </div>
            </div>
          </button>
        );
      })()}

      {isMonthClosed && !isAdmin && (
        <div className="px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-300">
          {t.mealsLockedNotice}
        </div>
      )}
      {mealCutoff?.enabled && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 rounded-xl bg-amber-500/[0.08] border border-amber-500/20 text-[11.5px] text-amber-300">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Clock className="w-3.5 h-3.5" />
            {isBn ? 'কাট-অফ সময়:' : 'Cut-off times:'}
          </span>
          <span className="font-mono">
            {isBn ? 'সকাল' : 'Breakfast'} {mealCutoff.breakfast}
          </span>
          <span className="font-mono">
            {isBn ? 'দুপুর' : 'Lunch'} {mealCutoff.lunch}
          </span>
          <span className="font-mono">
            {isBn ? 'রাত' : 'Dinner'} {mealCutoff.dinner}
          </span>
        </div>
      )}
      {!isAdmin && !isMonthClosed && (
        <div className="text-xs text-zinc-400">{t.ownMealsOnlyHint}</div>
      )}

      {viewMode === 'daily' ? (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.06]">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="meal-date-input" className="text-xs font-medium text-zinc-400 whitespace-nowrap">
                {t.selectDate}
              </label>
              <input
                id="meal-date-input"
                type="date"
                min={`${selectedMonth}-01`}
                max={`${selectedMonth}-31`}
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="px-3 py-1.5 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm font-mono text-white"
              />
              <span className="text-xs font-mono tabular-nums text-zinc-400">
                {t.total}: <strong className="text-white">{formatNumber(dayTotalMeals)}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleFillDefaults}
                  className="px-3 py-2 text-xs font-medium rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 transition-colors whitespace-nowrap"
                >
                  {t.fillDefaultMeals}
                </button>
              )}
              {dirtyCount > 0 && (
                <button
                  type="button"
                  disabled={savingAll}
                  onClick={handleSaveAll}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white transition-colors whitespace-nowrap"
                >
                  {savingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  {t.saveAllMeals} ({dirtyCount})
                </button>
              )}
            </div>
          </div>

          {activeMembers.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-400">
              {isBn ? 'কোনো সক্রিয় মেম্বার পাওয়া যায়নি।' : 'No active members found.'}
            </div>
          ) : (
            <div
              className={`grid gap-4 p-4 sm:p-5 ${
                activeMembers.length === 1
                  ? 'grid-cols-1 max-w-2xl'
                  : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
              }`}
            >
              {activeMembers.map((member) => {
                const row = drafts[member.uid] || {
                  breakfast: 0,
                  lunch: 0,
                  dinner: 0,
                  guestMeals: 0,
                  note: '',
                  dirty: false,
                };
                const editable = canEditMember(member.uid);
                const rowTotal = round2(row.breakfast + row.lunch + row.dinner + row.guestMeals);
                const onLeave = isMemberOnLeave(member.uid, selectedDate);
                const mealSlots: {
                  field: 'breakfast' | 'lunch' | 'dinner' | 'guestMeals';
                  label: string;
                  maxVal: number;
                  icon: React.ReactNode;
                  toneClass: string;
                  labelClass: string;
                }[] = [
                  {
                    field: 'breakfast',
                    label: t.breakfast,
                    maxVal: 10,
                    icon: <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />,
                    toneClass: 'bg-amber-400/[0.05] border-amber-400/20',
                    labelClass: 'text-amber-300',
                  },
                  {
                    field: 'lunch',
                    label: t.lunch,
                    maxVal: 10,
                    icon: <Soup className="w-3.5 h-3.5 text-blue-300 shrink-0" />,
                    toneClass: 'bg-blue-400/[0.05] border-blue-400/20',
                    labelClass: 'text-blue-300',
                  },
                  {
                    field: 'dinner',
                    label: t.dinner,
                    maxVal: 10,
                    icon: <Moon className="w-3.5 h-3.5 text-purple-300 shrink-0" />,
                    toneClass: 'bg-purple-400/[0.05] border-purple-400/20',
                    labelClass: 'text-purple-300',
                  },
                  {
                    field: 'guestMeals',
                    label: t.guest,
                    maxVal: 20,
                    icon: <UserPlus className="w-3.5 h-3.5 text-emerald-300 shrink-0" />,
                    toneClass: 'bg-emerald-400/[0.05] border-emerald-400/20',
                    labelClass: 'text-emerald-300',
                  },
                ];

                return (
                  <div
                    key={member.uid}
                    className={`rounded-2xl border p-4 flex flex-col gap-3.5 transition-colors ${
                      row.dirty
                        ? 'bg-[#E11D48]/[0.06] border-[#E11D48]/45 shadow-[0_0_0_1px_rgba(225,29,72,0.16)]'
                        : 'bg-[#09090B]/55 border-white/[0.08] hover:border-white/[0.15]'
                    }`}
                  >
                    {/* Card Header: Member info + total badge */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <MemberAvatar
                          name={member.displayName}
                          seed={member.uid}
                          photoURL={member.photoURL}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-sm text-zinc-100 truncate">
                              {member.displayName}
                            </span>
                            {onLeave && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-300 whitespace-nowrap">
                                <CalendarOff className="w-2.5 h-2.5" />
                                {isBn ? 'ছুটি / অফ' : 'OFF'}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-400 truncate mt-0.5">
                            {member.uid === currentUserUid
                              ? isBn
                                ? 'আপনি'
                                : 'You'
                              : member.role === 'admin'
                                ? t.roleAdmin
                                : member.role === 'manager'
                                  ? t.roleManager
                                  : t.roleMember}
                            {member.roomLabel ? ` · ${member.roomLabel}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 px-2.5 py-1 rounded-xl bg-white/[0.05] border border-white/[0.08] text-center min-w-[54px]">
                        <div className="text-[10px] leading-tight text-zinc-400">{t.total}</div>
                        <div className="text-sm font-bold font-mono tabular-nums text-white leading-tight mt-0.5">
                          {formatNumber(rowTotal)}
                        </div>
                      </div>
                    </div>

                    {/* Card Body: 2x2 Meal Stepper Grid */}
                    <div className="grid grid-cols-2 gap-2.5">
                      {mealSlots.map(({ field, label, maxVal, icon, toneClass, labelClass }) => {
                        const slotEditable = canEditSlot(member.uid, field);
                        const cutoffLocked = editable && !slotEditable;
                        return (
                          <div
                            key={field}
                            className={`rounded-xl border p-2.5 flex flex-col gap-2 ${toneClass}`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className={`inline-flex items-center gap-1.5 text-[11.5px] font-semibold truncate ${labelClass}`}>
                                {icon}
                                <span className="truncate">{label}</span>
                              </span>
                              {cutoffLocked && (
                                <Lock
                                  className="w-3 h-3 text-amber-400 shrink-0"
                                  aria-label="Cut-off locked"
                                />
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-1.5">
                              {slotEditable ? (
                                <button
                                  type="button"
                                  aria-label={`Decrease ${field}`}
                                  onClick={() => adjustField(member.uid, field, -0.5)}
                                  className="w-8 h-8 shrink-0 rounded-lg bg-[#09090B]/70 border border-white/10 hover:bg-white/[0.12] active:scale-95 flex items-center justify-center text-zinc-200 transition cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <span className="w-2" aria-hidden="true" />
                              )}

                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                max={maxVal}
                                disabled={!slotEditable}
                                value={row[field]}
                                onChange={(e) => setFieldValue(member.uid, field, e.target.value)}
                                className="w-full min-w-0 text-center py-1.5 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none disabled:opacity-60 rounded-lg font-mono tabular-nums text-xs font-semibold text-white"
                              />

                              {slotEditable ? (
                                <button
                                  type="button"
                                  aria-label={`Increase ${field}`}
                                  onClick={() => adjustField(member.uid, field, 0.5)}
                                  className="w-8 h-8 shrink-0 rounded-lg bg-[#09090B]/70 border border-white/10 hover:bg-white/[0.12] active:scale-95 flex items-center justify-center text-zinc-200 transition cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <span className="w-2" aria-hidden="true" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Card Footer: Optional note + Save button */}
                    <div className="flex items-center gap-2 pt-0.5">
                      <input
                        type="text"
                        maxLength={200}
                        disabled={!editable}
                        value={row.note}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [member.uid]: { ...row, note: e.target.value, dirty: true },
                          }))
                        }
                        placeholder={editable ? (isBn ? 'নোট (ঐচ্ছিক)...' : 'Note (optional)...') : '—'}
                        className="flex-1 min-w-0 px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none disabled:opacity-50 rounded-xl text-xs text-zinc-200 placeholder:text-zinc-500"
                      />
                      {editable && (
                        <button
                          type="button"
                          disabled={savingUid === member.uid}
                          onClick={() => handleSaveRow(member)}
                          className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                            row.dirty
                              ? 'bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-[0_6px_16px_rgba(225,29,72,0.28)]'
                              : 'bg-white/[0.08] hover:bg-white/[0.14] text-zinc-100'
                          }`}
                        >
                          {savingUid === member.uid ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          {t.saveMealRow}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : viewMode === 'matrix' ? (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-white/[0.06]">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Grid3x3 className="w-4 h-4 text-[#FF7A7E]" />
                {isBn ? `মাসিক মিল ম্যাট্রিক্স (${selectedMonth})` : `Monthly Meal Matrix (${selectedMonth})`}
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                {isBn
                  ? '১ থেকে মাসের শেষ দিন পর্যন্ত সবার প্রতিদিনের মোট মিল এক নজরে।'
                  : 'All members’ daily meal totals across the entire month at a glance.'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold text-[9px]">OFF</span>
                {isBn ? 'ছুটি / মিল অফ' : 'On Leave'}
              </span>
              <span className="font-mono text-white font-semibold">
                {t.total}: {formatNumber(matrixTotals.grandTotal)}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#101218]">
                  <th className="sticky left-0 z-20 bg-[#101218] py-3 px-4 text-left font-semibold text-zinc-300 min-w-[140px] border-r border-white/[0.06]">
                    {t.member}
                  </th>
                  {monthDays.map((day) => {
                    const isTodayCol = `${selectedMonth}-${day}` === today;
                    return (
                      <th
                        key={day}
                        className={`py-2.5 px-1.5 text-center font-mono tabular-nums min-w-[34px] border-r border-white/[0.04] ${
                          isTodayCol ? 'bg-[#E11D48]/20 text-[#FF9FA2] font-bold' : 'text-zinc-400 font-medium'
                        }`}
                      >
                        {Number(day)}
                      </th>
                    );
                  })}
                  <th className="sticky right-0 z-20 bg-[#101218] py-3 px-3 text-right font-semibold text-white min-w-[68px] border-l border-white/[0.08]">
                    {t.total}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {activeMembers.map((member) => (
                  <tr key={member.uid} className="hover:bg-white/[0.025] transition-colors">
                    <td className="sticky left-0 z-10 bg-[#121318] py-2.5 px-4 font-medium text-zinc-100 whitespace-nowrap border-r border-white/[0.06]">
                      {member.displayName}
                    </td>
                    {monthDays.map((day) => {
                      const dateISO = `${selectedMonth}-${day}`;
                      const mealVal = mealLookup.get(`${member.uid}_${dateISO}`);
                      const leave = isMemberOnLeave(member.uid, dateISO);
                      const isTodayCol = dateISO === today;
                      return (
                        <td
                          key={day}
                          title={
                            leave
                              ? `${member.displayName} — ${isBn ? 'ছুটি' : 'Leave'}${leave.reason ? `: ${leave.reason}` : ''}`
                              : `${member.displayName} (${dateISO}): ${mealVal ?? 0}`
                          }
                          className={`py-2 px-1 text-center font-mono tabular-nums border-r border-white/[0.04] ${
                            leave
                              ? 'bg-amber-500/[0.10]'
                              : isTodayCol
                                ? 'bg-[#E11D48]/[0.06]'
                                : ''
                          }`}
                        >
                          {leave ? (
                            <span className="inline-block px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold leading-none">
                              OFF
                            </span>
                          ) : mealVal && mealVal > 0 ? (
                            <span className="text-emerald-300 font-semibold">{formatNumber(mealVal)}</span>
                          ) : (
                            <span className="text-zinc-700">·</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="sticky right-0 z-10 bg-[#121318] py-2.5 px-3 text-right font-mono tabular-nums font-bold text-white border-l border-white/[0.08]">
                      {formatNumber(matrixTotals.memberTotals[member.uid] ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-white/[0.10] bg-[#101218] font-mono tabular-nums">
                  <td className="sticky left-0 z-20 bg-[#101218] py-3 px-4 font-sans font-semibold text-zinc-200 border-r border-white/[0.06]">
                    {isBn ? 'দিনের মোট' : 'Daily Total'}
                  </td>
                  {monthDays.map((day) => {
                    const sum = matrixTotals.dayTotals[day] ?? 0;
                    return (
                      <td
                        key={day}
                        className={`py-2.5 px-1 text-center text-[11px] font-semibold border-r border-white/[0.04] ${
                          sum > 0 ? 'text-white' : 'text-zinc-700'
                        }`}
                      >
                        {sum > 0 ? formatNumber(sum) : '0'}
                      </td>
                    );
                  })}
                  <td className="sticky right-0 z-20 bg-[#101218] py-3 px-3 text-right font-bold text-[#FF7A7E] border-l border-white/[0.08]">
                    {formatNumber(matrixTotals.grandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : viewMode === 'leaves' ? (
        <div className="space-y-4">
          {/* Add Leave Form */}
          <form onSubmit={handleSaveLeave} className="glass-card rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <CalendarOff className="w-4 h-4 text-amber-400" />
                {isBn ? 'ছুটি / লম্বা মিল অফ সেট করুন' : 'Schedule Leave / Off-Meal Range'}
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                {isBn
                  ? 'বাড়ি গেলে বা কয়েকদিন মেসের বাইরে থাকলে তারিখ সেট করুন। দৈনিক শিট ও গ্রিড ভিউতে OFF দেখাবে।'
                  : 'Mark a date range when away from the mess. Marked days appear as OFF on the daily sheet and matrix.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {isAdmin && (
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    {t.member}
                  </label>
                  <select
                    value={leaveMemberUid}
                    onChange={(e) => setLeaveMemberUid(e.target.value)}
                    className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-xs text-white"
                  >
                    {activeMembers.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  {isBn ? 'শুরুর তারিখ' : 'Start Date'}
                </label>
                <input
                  type="date"
                  required
                  value={leaveStartDate}
                  onChange={(e) => {
                    setLeaveStartDate(e.target.value);
                    if (leaveEndDate < e.target.value) setLeaveEndDate(e.target.value);
                  }}
                  className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-xs font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  {isBn ? 'শেষের তারিখ' : 'End Date'}
                </label>
                <input
                  type="date"
                  required
                  min={leaveStartDate}
                  value={leaveEndDate}
                  onChange={(e) => setLeaveEndDate(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-xs font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  {isBn ? 'কারণ (ঐচ্ছিক)' : 'Reason (optional)'}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder={isBn ? 'যেমন: বাড়ি যাওয়া' : 'e.g. Visiting home'}
                  className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-xs text-white placeholder:text-zinc-600"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingLeave}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] hover:brightness-110 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
              >
                {savingLeave ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                {isBn ? 'ছুটি যোগ করুন' : 'Add Leave'}
              </button>
            </div>
          </form>

          {/* Leave List */}
          <div className="glass-card rounded-2xl overflow-hidden">
            {sortedLeaves.length === 0 ? (
              <div className="p-10 text-center text-sm text-zinc-400">
                {isBn ? 'এখনো কোনো ছুটি বা মিল অফ সেট করা হয়নি।' : 'No leave or off-meal schedules recorded yet.'}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {sortedLeaves.map((leave) => {
                  const isActive = isDateInLeave(today, leave.startDate, leave.endDate);
                  const isUpcoming = leave.startDate > today;
                  const canDelete = isAdmin || leave.memberUid === currentUserUid;
                  return (
                    <div
                      key={leave.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-white">{leave.memberName}</span>
                          {isActive ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/30 text-[10px] font-semibold text-amber-300">
                              {isBn ? 'চলমান ছুটি' : 'Active'}
                            </span>
                          ) : isUpcoming ? (
                            <span className="px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-500/30 text-[10px] font-semibold text-blue-300">
                              {isBn ? 'আসন্ন' : 'Upcoming'}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-[10px] font-medium text-zinc-400">
                              {isBn ? 'সম্পন্ন' : 'Past'}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-zinc-300">
                          {leave.startDate} → {leave.endDate}
                          {leave.reason && (
                            <span className="font-sans text-zinc-400"> · {leave.reason}</span>
                          )}
                        </div>
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          disabled={deletingLeaveId === leave.id}
                          onClick={() => handleDeleteLeave(leave.id)}
                          aria-label={t.deleteEntry}
                          className="self-start sm:self-auto p-2 rounded-lg text-zinc-500 hover:text-[#F43F5E] hover:bg-[#F43F5E]/10 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {deletingLeaveId === leave.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="glass-card rounded-2xl overflow-hidden">
          {sortedHistory.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-400">{t.noDataYet}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-zinc-500 border-b border-white/[0.06]">
                    <th className="py-3 px-5 font-medium">{t.date}</th>
                    <th className="py-3 px-3 font-medium">{t.member}</th>
                    <th className="py-3 px-3 font-medium text-right">{t.breakfast}</th>
                    <th className="py-3 px-3 font-medium text-right">{t.lunch}</th>
                    <th className="py-3 px-3 font-medium text-right">{t.dinner}</th>
                    <th className="py-3 px-3 font-medium text-right">{t.guest}</th>
                    <th className="py-3 px-3 font-medium text-right">{t.total}</th>
                    <th className="py-3 px-5 font-medium text-right">{t.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {sortedHistory.map((m) => {
                    const editable = canEditMember(m.memberUid);
                    return (
                      <tr key={m.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-5 font-mono tabular-nums text-xs text-zinc-300 whitespace-nowrap">
                          {m.date}
                        </td>
                        <td className="py-3 px-3 text-zinc-100">
                          {m.memberName}
                          {m.note && <span className="block text-xs text-zinc-500 truncate max-w-[200px]">{m.note}</span>}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-400">{formatNumber(m.breakfast)}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-400">{formatNumber(m.lunch)}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-400">{formatNumber(m.dinner)}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-400">{formatNumber(m.guestMeals)}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-white">
                          {formatNumber(m.totalMeals)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          {editable ? (
                            confirmDeleteId === m.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(m.id)}
                                  className="px-2.5 py-1 rounded bg-[#E11D48] text-white text-xs font-medium"
                                >
                                  {t.confirmDelete}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2.5 py-1 rounded bg-white/[0.08] text-zinc-300 text-xs"
                                >
                                  {t.cancel}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(m.id)}
                                aria-label={t.deleteEntry}
                                className="p-1.5 text-zinc-500 hover:text-[#F43F5E] transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )
                          ) : (
                            <span className="text-xs text-zinc-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Ultra-Premium Smart Meal Request Interface */}
      {(() => {
        const myMember = members.find((m) => m.uid === currentUserUid && m.status === 'active');
        if (!myMember) return null;
        return (
          <MealRequestModal
            open={requestModalOpen}
            onClose={() => setRequestModalOpen(false)}
            messId={messId}
            member={myMember}
            meals={meals}
            mealLeaves={mealLeaves}
            initialDate={selectedDate}
            selectedMonth={selectedMonth}
            enteredByUid={currentUserUid}
            isMonthClosed={isMonthClosed}
            isAdmin={isAdmin}
            mealCutoff={mealCutoff}
            lang={lang}
            onToast={onToast}
          />
        );
      })()}
    </div>
  );
};
