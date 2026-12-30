import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarOff,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Lock,
  Minus,
  Moon,
  Plus,
  Soup,
  Sparkles,
  Sun,
  UserPlus,
  X,
} from 'lucide-react';
import { formatNumber, getTodayISO, round2 } from '../lib/calculations';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import { isDateInLeave, isMealSlotLockedByCutoff, saveAutoMealPreference, saveMealEntry } from '../lib/messService';
import { Language, MealCutoffConfig, MealEntry, MealLeave, MessMember } from '../types';

interface MealRequestModalProps {
  open: boolean;
  onClose: () => void;
  messId: string;
  member: MessMember;
  meals: MealEntry[];
  mealLeaves?: MealLeave[];
  initialDate: string;
  selectedMonth: string;
  enteredByUid: string;
  isMonthClosed: boolean;
  isAdmin: boolean;
  mealCutoff?: MealCutoffConfig;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

function shiftDateWithinMonth(dateISO: string, delta: number, monthISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const next = new Date(y, m - 1, d + delta);
  const ny = next.getFullYear();
  const nm = String(next.getMonth() + 1).padStart(2, '0');
  const nd = String(next.getDate()).padStart(2, '0');
  const formatted = `${ny}-${nm}-${nd}`;
  if (!formatted.startsWith(monthISO)) return dateISO;
  return formatted;
}

function formatReadableDate(dateISO: string, lang: Language): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function getTomorrowISO(): string {
  const now = new Date();
  now.setDate(now.getDate() + 1);
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

type MealKey = 'breakfast' | 'lunch' | 'dinner';

export const MealRequestModal: React.FC<MealRequestModalProps> = ({
  open,
  onClose,
  messId,
  member,
  meals,
  mealLeaves = [],
  initialDate,
  selectedMonth,
  enteredByUid,
  isMonthClosed,
  isAdmin,
  mealCutoff,
  lang,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';
  const todayISO = getTodayISO();
  const tomorrowISO = getTomorrowISO();

  const [date, setDate] = useState(initialDate);
  const [breakfast, setBreakfast] = useState(0);
  const [lunch, setLunch] = useState(0);
  const [dinner, setDinner] = useState(0);
  const [guestMeals, setGuestMeals] = useState(0);
  const [note, setNote] = useState('');
  const [stepSize, setStepSize] = useState<0.5 | 1>(1);
  const [showExtras, setShowExtras] = useState(false);

  const [autoMeal, setAutoMeal] = useState<boolean>(Boolean(member.autoMeal));
  const [togglingAuto, setTogglingAuto] = useState(false);

  const [stage, setStage] = useState<'edit' | 'confirm' | 'success'>('edit');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');
  const submittingRef = useRef(false);

  const existingEntry = useMemo(
    () => meals.find((m) => m.date === date && m.memberUid === member.uid),
    [meals, date, member.uid],
  );

  const activeLeave = useMemo(
    () => mealLeaves.find((l) => l.memberUid === member.uid && isDateInLeave(date, l.startDate, l.endDate)),
    [mealLeaves, member.uid, date],
  );

  // Sync date when opened
  useEffect(() => {
    if (open) {
      setDate(initialDate);
      setStage('edit');
      setErrorText('');
      setAutoMeal(Boolean(member.autoMeal));
    }
  }, [open, initialDate, member.autoMeal]);

  // Load values whenever date or existingEntry changes while editing
  useEffect(() => {
    if (!open) return;
    if (existingEntry) {
      setBreakfast(existingEntry.breakfast ?? 0);
      setLunch(existingEntry.lunch ?? 0);
      setDinner(existingEntry.dinner ?? 0);
      setGuestMeals(existingEntry.guestMeals ?? 0);
      setNote(existingEntry.note ?? '');
      if (
        (existingEntry.breakfast % 1 !== 0) ||
        (existingEntry.lunch % 1 !== 0) ||
        (existingEntry.dinner % 1 !== 0)
      ) {
        setStepSize(0.5);
      }
      setShowExtras((existingEntry.guestMeals ?? 0) > 0 || Boolean(existingEntry.note));
    } else if (member.autoMeal && member.autoMealDefaults) {
      setBreakfast(member.autoMealDefaults.breakfast ?? 1);
      setLunch(member.autoMealDefaults.lunch ?? 1);
      setDinner(member.autoMealDefaults.dinner ?? 1);
      setGuestMeals(0);
      setNote('');
      setShowExtras(false);
    } else {
      setBreakfast(0);
      setLunch(0);
      setDinner(0);
      setGuestMeals(0);
      setNote('');
      setShowExtras(false);
    }
    setStage('edit');
    setErrorText('');
  }, [open, date, existingEntry, member.autoMeal, member.autoMealDefaults]);

  // Esc key closes modal safely
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const locked = isMonthClosed && !isAdmin;
  const slotLocked: Record<MealKey, boolean> = {
    breakfast: locked || (!isAdmin && isMealSlotLockedByCutoff(mealCutoff, date, 'breakfast')),
    lunch: locked || (!isAdmin && isMealSlotLockedByCutoff(mealCutoff, date, 'lunch')),
    dinner: locked || (!isAdmin && isMealSlotLockedByCutoff(mealCutoff, date, 'dinner')),
  };
  const allSlotsLocked = slotLocked.breakfast && slotLocked.lunch && slotLocked.dinner;
  const totalMeals = round2(breakfast + lunch + dinner + guestMeals);

  const adjust = (key: MealKey | 'guestMeals', delta: number) => {
    if (locked || submitting) return;
    if (key !== 'guestMeals' && slotLocked[key]) return;
    const clamp = (val: number, max: number) => Math.min(max, Math.max(0, round2(val)));
    if (key === 'breakfast') setBreakfast((v) => clamp(v + delta, 10));
    if (key === 'lunch') setLunch((v) => clamp(v + delta, 10));
    if (key === 'dinner') setDinner((v) => clamp(v + delta, 10));
    if (key === 'guestMeals') setGuestMeals((v) => clamp(v + delta, 20));
    setErrorText('');
  };

  const handleToggleAutoMeal = async () => {
    if (locked || togglingAuto || submitting) return;
    const nextVal = !autoMeal;
    const nextDefaults = nextVal && breakfast === 0 && lunch === 0 && dinner === 0
      ? {
          breakfast: member.autoMealDefaults?.breakfast ?? 1,
          lunch: member.autoMealDefaults?.lunch ?? 1,
          dinner: member.autoMealDefaults?.dinner ?? 1,
        }
      : { breakfast, lunch, dinner };

    setAutoMeal(nextVal);
    if (nextVal && breakfast === 0 && lunch === 0 && dinner === 0) {
      setBreakfast(nextDefaults.breakfast);
      setLunch(nextDefaults.lunch);
      setDinner(nextDefaults.dinner);
    }

    setTogglingAuto(true);
    setErrorText('');
    try {
      await saveAutoMealPreference(messId, member.uid, nextVal, nextDefaults);
      onToast(nextVal ? t.autoMealSavedOn : t.autoMealSavedOff, 'success');
    } catch (err) {
      setAutoMeal(!nextVal);
      const msg = parseFirestoreErrorMessage(err, isBn);
      setErrorText(msg);
      onToast(msg, 'error');
    } finally {
      setTogglingAuto(false);
    }
  };

  const handleRequestConfirm = () => {
    if (locked || submitting) return;
    setErrorText('');
    setStage('confirm');
  };

  const handleConfirmSubmit = async () => {
    if (locked || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setErrorText('');

    try {
      const safeBreakfast = slotLocked.breakfast ? (existingEntry?.breakfast ?? breakfast) : breakfast;
      const safeLunch = slotLocked.lunch ? (existingEntry?.lunch ?? lunch) : lunch;
      const safeDinner = slotLocked.dinner ? (existingEntry?.dinner ?? dinner) : dinner;
      await saveMealEntry({
        messId,
        memberUid: member.uid,
        memberName: member.displayName,
        date,
        breakfast: safeBreakfast,
        lunch: safeLunch,
        dinner: safeDinner,
        guestMeals,
        note: note.trim(),
        enteredBy: enteredByUid,
        existingId: existingEntry?.id,
      });

      // Keep Auto Meal default quantities synchronized if Auto Meal is enabled
      if (autoMeal) {
        await saveAutoMealPreference(messId, member.uid, true, {
          breakfast,
          lunch,
          dinner,
        }).catch(() => {});
      }

      setStage('success');
      onToast(t.mealRequestSaved, 'success');
      window.setTimeout(() => {
        submittingRef.current = false;
        setSubmitting(false);
        onClose();
      }, 1150);
    } catch (err) {
      const msg = parseFirestoreErrorMessage(err, isBn);
      setErrorText(msg);
      onToast(msg, 'error');
      setStage('edit');
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const dateTag =
    date === todayISO
      ? t.todayLabel
      : date === tomorrowISO
        ? t.tomorrowLabel
        : '';

  const mealCards: {
    key: MealKey;
    label: string;
    hint: string;
    value: number;
    icon: React.ReactNode;
    borderGradient: string;
    glowBg: string;
    iconWrap: string;
    countColor: string;
    plusBtn: string;
  }[] = [
    {
      key: 'breakfast',
      label: t.breakfast,
      hint: t.mealBreakfastHint,
      value: breakfast,
      icon: <Sun className="w-5 h-5" strokeWidth={2} />,
      borderGradient:
        breakfast > 0
          ? 'from-amber-400/55 via-amber-500/20 to-white/[0.06]'
          : 'from-amber-400/25 via-white/[0.08] to-white/[0.04]',
      glowBg: 'bg-amber-500/[0.10]',
      iconWrap: 'bg-amber-500/15 text-amber-400 ring-1 ring-amber-400/30',
      countColor: breakfast > 0 ? 'text-amber-300' : 'text-zinc-500',
      plusBtn: 'bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-zinc-950 border border-amber-400/30',
    },
    {
      key: 'lunch',
      label: t.lunch,
      hint: t.mealLunchHint,
      value: lunch,
      icon: <Soup className="w-5 h-5" strokeWidth={2} />,
      borderGradient:
        lunch > 0
          ? 'from-blue-400/55 via-blue-500/20 to-white/[0.06]'
          : 'from-blue-400/25 via-white/[0.08] to-white/[0.04]',
      glowBg: 'bg-blue-500/[0.10]',
      iconWrap: 'bg-blue-500/15 text-blue-400 ring-1 ring-blue-400/30',
      countColor: lunch > 0 ? 'text-blue-300' : 'text-zinc-500',
      plusBtn: 'bg-blue-500/20 hover:bg-blue-500 text-blue-300 hover:text-white border border-blue-400/30',
    },
    {
      key: 'dinner',
      label: t.dinner,
      hint: t.mealDinnerHint,
      value: dinner,
      icon: <Moon className="w-5 h-5" strokeWidth={2} />,
      borderGradient:
        dinner > 0
          ? 'from-purple-400/55 via-purple-500/20 to-white/[0.06]'
          : 'from-purple-400/25 via-white/[0.08] to-white/[0.04]',
      glowBg: 'bg-purple-500/[0.10]',
      iconWrap: 'bg-purple-500/15 text-purple-400 ring-1 ring-purple-400/30',
      countColor: dinner > 0 ? 'text-purple-300' : 'text-zinc-500',
      plusBtn: 'bg-purple-500/20 hover:bg-purple-500 text-purple-300 hover:text-white border border-purple-400/30',
    },
  ];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-md animate-backdrop ${isBn ? 'lang-bn' : ''}`}
      onClick={() => !submitting && onClose()}
    >
      {/* Gradient Border Shell */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.mealRequestTitle}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[440px] max-h-[94vh] p-[1px] rounded-t-[2rem] sm:rounded-[2rem] bg-gradient-to-b from-white/20 via-white/[0.07] to-white/[0.04] shadow-[0_30px_90px_rgba(0,0,0,0.75)] animate-sheet-rise overflow-hidden"
      >
        <div className="relative flex flex-col max-h-[calc(94vh-2px)] rounded-t-[calc(2rem-1px)] sm:rounded-[calc(2rem-1px)] bg-[#0C0D12]/95 text-white overflow-hidden">
          {/* Ambient Corner Glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full bg-purple-500/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -left-20 w-56 h-56 rounded-full bg-amber-500/10 blur-3xl"
          />

          {/* Grab Handle (mobile) */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0 relative z-10">
            <span className="w-10 h-1 rounded-full bg-white/15" />
          </div>

          {/* Header */}
          <header className="relative z-10 px-5 pt-3.5 sm:pt-5 pb-3.5 flex items-start justify-between gap-3 border-b border-white/[0.07] shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2
                  className="text-[20px] sm:text-[22px] font-bold tracking-tight text-white leading-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {t.mealRequestTitle}
                </h2>
              </div>

              {/* Compact Date Indicator & Quick Switcher */}
              <div className="mt-2 inline-flex items-center gap-1 rounded-xl bg-white/[0.05] border border-white/[0.08] px-1 py-0.5">
                <button
                  type="button"
                  aria-label="Previous day"
                  disabled={submitting}
                  onClick={() => setDate((d) => shiftDateWithinMonth(d, -1, selectedMonth))}
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="inline-flex items-center gap-1.5 px-1.5 text-[11.5px] font-medium text-zinc-200 whitespace-nowrap tabular-nums">
                  <CalendarDays className="w-3.5 h-3.5 text-[#FF5A5F]" />
                  {formatReadableDate(date, lang)}
                  {dateTag && (
                    <span className="text-[10px] font-semibold text-emerald-400">
                      · {dateTag}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  aria-label="Next day"
                  disabled={submitting}
                  onClick={() => setDate((d) => shiftDateWithinMonth(d, 1, selectedMonth))}
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              aria-label={t.close}
              disabled={submitting}
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.10] text-zinc-300 hover:text-white flex items-center justify-center transition-all duration-200 hover:rotate-90 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          {/* Scrollable Body */}
          <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3">
            {locked && (
              <div className="px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-300">
                {t.mealsLockedNotice}
              </div>
            )}

            {activeLeave && (
              <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
                <CalendarOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">
                    {isBn ? 'এই তারিখে আপনার ছুটি / মিল অফ সেট করা আছে।' : 'You have a scheduled leave / off-meal on this date.'}
                  </span>
                  {activeLeave.reason && (
                    <span className="block text-[11px] text-amber-300/80 mt-0.5">{activeLeave.reason}</span>
                  )}
                </div>
              </div>
            )}

            {errorText && (
              <div className="px-3.5 py-2.5 rounded-2xl bg-[#FF5A5F]/12 border border-[#FF5A5F]/35 text-xs text-[#FFA5A8]">
                {errorText}
              </div>
            )}

            {stage === 'success' ? (
              <div className="py-14 px-4 text-center space-y-4 animate-enter">
                <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shadow-[0_0_40px_rgba(16,185,129,0.28)]">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{t.mealRequestSaved}</h3>
                  <p className="text-xs text-zinc-400 mt-1 tabular-nums">
                    {formatReadableDate(date, lang)} · {t.totalMealsSelected}:{' '}
                    <span className="font-mono font-semibold text-emerald-400">
                      {formatNumber(totalMeals)}
                    </span>
                  </p>
                </div>
              </div>
            ) : stage === 'confirm' ? (
              <div className="space-y-4 py-2 animate-enter">
                <div className="text-center space-y-1">
                  <h3 className="text-lg font-bold text-white">{t.confirmMealRequestTitle}</h3>
                  <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                    {t.confirmMealRequestDesc}
                  </p>
                </div>

                <div className="p-[1px] rounded-2xl bg-gradient-to-br from-white/15 via-white/[0.06] to-white/[0.03]">
                  <div className="rounded-[calc(1rem-1px)] bg-[#13151D]/95 p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs pb-2.5 border-b border-white/[0.07]">
                      <span className="text-zinc-400">{t.selectDate}</span>
                      <span className="font-semibold text-white tabular-nums">
                        {formatReadableDate(date, lang)}
                        {dateTag ? ` (${dateTag})` : ''}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl bg-amber-500/[0.08] border border-amber-400/20 p-2.5 text-center">
                        <Sun className="w-4 h-4 text-amber-400 mx-auto mb-1" />
                        <div className="text-[11px] text-amber-200/80">{t.breakfast}</div>
                        <div className="text-lg font-bold font-mono tabular-nums text-amber-300">
                          {formatNumber(breakfast)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-blue-500/[0.08] border border-blue-400/20 p-2.5 text-center">
                        <Soup className="w-4 h-4 text-blue-400 mx-auto mb-1" />
                        <div className="text-[11px] text-blue-200/80">{t.lunch}</div>
                        <div className="text-lg font-bold font-mono tabular-nums text-blue-300">
                          {formatNumber(lunch)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-purple-500/[0.08] border border-purple-400/20 p-2.5 text-center">
                        <Moon className="w-4 h-4 text-purple-400 mx-auto mb-1" />
                        <div className="text-[11px] text-purple-200/80">{t.dinner}</div>
                        <div className="text-lg font-bold font-mono tabular-nums text-purple-300">
                          {formatNumber(dinner)}
                        </div>
                      </div>
                    </div>

                    {(guestMeals > 0 || note.trim()) && (
                      <div className="pt-2 border-t border-white/[0.07] space-y-1 text-xs">
                        {guestMeals > 0 && (
                          <div className="flex justify-between">
                            <span className="text-zinc-400">{t.guest}</span>
                            <span className="font-mono text-white font-semibold">
                              {formatNumber(guestMeals)}
                            </span>
                          </div>
                        )}
                        {note.trim() && (
                          <div className="text-zinc-400 truncate">
                            {t.noteOptional}: <span className="text-zinc-200">{note.trim()}</span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.07] text-xs">
                      <span className="text-zinc-400">{t.autoMealTitle}</span>
                      <span className={`font-semibold ${autoMeal ? 'text-emerald-400' : 'text-zinc-500'}`}>
                        {autoMeal ? t.autoMealActiveBadge : t.autoMealOffBadge}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* 1. Large Premium Auto Meal Toggle Card */}
                <div
                  className={`p-[1px] rounded-2xl transition-all duration-300 bg-gradient-to-br ${
                    autoMeal
                      ? 'from-emerald-400/70 via-emerald-500/25 to-emerald-400/10 shadow-[0_0_32px_rgba(16,185,129,0.18)]'
                      : 'from-white/15 via-white/[0.06] to-white/[0.03]'
                  }`}
                >
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoMeal}
                    disabled={locked || togglingAuto}
                    onClick={handleToggleAutoMeal}
                    className={`w-full flex items-center justify-between gap-3.5 p-4 rounded-[calc(1rem-1px)] text-left transition-all duration-300 cursor-pointer disabled:opacity-60 ${
                      autoMeal
                        ? 'bg-gradient-to-br from-emerald-500/[0.16] via-[#101A17] to-[#0E1314]'
                        : 'bg-white/[0.035] hover:bg-white/[0.055]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 ${
                          autoMeal
                            ? 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-400/40 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
                            : 'bg-white/[0.06] text-zinc-400 ring-1 ring-white/10'
                        }`}
                      >
                        {togglingAuto ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{t.autoMealTitle}</span>
                          <span
                            className={`text-[10px] font-bold tracking-wider uppercase transition-colors ${
                              autoMeal ? 'text-emerald-400' : 'text-zinc-500'
                            }`}
                          >
                            · {autoMeal ? t.autoMealActiveBadge : t.autoMealOffBadge}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-zinc-400 mt-0.5 leading-snug">
                          {t.autoMealSubtitle}
                        </p>
                      </div>
                    </div>

                    {/* Animated ON/OFF Switch */}
                    <span
                      className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full p-0.5 transition-all duration-300 ${
                        autoMeal
                          ? 'bg-gradient-to-r from-emerald-500 to-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.45)]'
                          : 'bg-zinc-800 border border-white/10'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-md transform transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                          autoMeal ? 'translate-x-6' : 'translate-x-0'
                        }`}
                      >
                        {autoMeal && <Check className="w-3 h-3 text-emerald-600" strokeWidth={3} />}
                      </span>
                    </span>
                  </button>
                </div>

                {/* Tiny Step Switch Row (1 / 0.5) */}
                <div className="flex items-center justify-between px-1 pt-0.5">
                  <span className="text-[11px] font-medium text-zinc-500">
                    {member.displayName}
                  </span>
                  <div className="inline-flex items-center gap-1 bg-white/[0.04] border border-white/[0.07] rounded-lg p-0.5">
                    <span className="text-[10px] text-zinc-500 px-1.5">{t.stepSizeLabel}:</span>
                    {([1, 0.5] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setStepSize(sz)}
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-mono font-semibold transition cursor-pointer ${
                          stepSize === sz
                            ? 'bg-white/15 text-white'
                            : 'text-zinc-500 hover:text-zinc-200'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Three Separate Premium Meal Cards */}
                <div className="space-y-2.5">
                  {mealCards.map((card) => {
                    const isSlotLocked = slotLocked[card.key];
                    const cutoffTime = mealCutoff?.[card.key];
                    return (
                      <div
                        key={card.key}
                        className={`p-[1px] rounded-2xl bg-gradient-to-br ${card.borderGradient} transition-all duration-300 ${isSlotLocked ? 'opacity-70' : ''}`}
                      >
                        <div className="relative overflow-hidden rounded-[calc(1rem-1px)] bg-[#13151D]/92 backdrop-blur-xl px-4 py-3.5 flex items-center justify-between gap-3">
                          {/* Subtle radial glow behind icon */}
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute -left-8 top-1/2 -translate-y-1/2 w-28 h-28 rounded-full blur-2xl transition-opacity duration-300 ${card.glowBg} ${
                              card.value > 0 ? 'opacity-100' : 'opacity-30'
                            }`}
                          />

                          <div className="relative flex items-center gap-3 min-w-0">
                            <div
                              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 ${card.iconWrap} ${
                                card.value > 0 ? 'scale-105' : 'scale-100'
                              }`}
                            >
                              {card.icon}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[15px] font-bold text-white leading-tight truncate">
                                  {card.label}
                                </span>
                                {isSlotLocked && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-400 shrink-0">
                                    <Lock className="w-2.5 h-2.5" />
                                    {cutoffTime && !locked ? cutoffTime : isBn ? 'বন্ধ' : 'Locked'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                                {isSlotLocked && !locked
                                  ? isBn
                                    ? 'কাট-অফ সময় শেষ হয়ে গেছে'
                                    : 'Cut-off deadline passed'
                                  : card.hint}
                              </div>
                            </div>
                          </div>

                          {/* Tactile Minus / Animated Quantity / Plus */}
                          <div className="relative flex items-center gap-2.5 shrink-0">
                            <button
                              type="button"
                              aria-label={`Decrease ${card.key}`}
                              disabled={isSlotLocked || card.value <= 0}
                              onClick={() => adjust(card.key, -stepSize)}
                              className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] active:scale-90 border border-white/10 text-zinc-200 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-all duration-150 cursor-pointer"
                            >
                              <Minus className="w-4 h-4" strokeWidth={2.4} />
                            </button>

                            <div className="w-11 text-center overflow-hidden">
                              <span
                                key={`${card.key}-${card.value}`}
                                className={`block text-[26px] font-extrabold font-mono tabular-nums leading-none animate-number-pop ${card.countColor}`}
                              >
                                {formatNumber(card.value)}
                              </span>
                            </div>

                            <button
                              type="button"
                              aria-label={`Increase ${card.key}`}
                              disabled={isSlotLocked || card.value >= 10}
                              onClick={() => adjust(card.key, stepSize)}
                              className={`w-9 h-9 rounded-xl active:scale-90 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-all duration-150 cursor-pointer ${card.plusBtn}`}
                            >
                              <Plus className="w-4 h-4" strokeWidth={2.4} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {allSlotsLocked && !locked && (
                  <p className="text-[11px] text-amber-400/90 text-center">
                    {isBn
                      ? 'আজকের সব বেলার কাট-অফ সময় শেষ। পরিবর্তন করতে অ্যাডমিনকে বলুন।'
                      : "Today's meal cut-off deadlines have passed. Ask an admin to adjust."}
                  </p>
                )}

                {/* Compact Collapsible Guest Meals & Note */}
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => setShowExtras((s) => !s)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.07] text-xs font-medium text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <UserPlus className="w-3.5 h-3.5 text-zinc-400" />
                      {t.guestMealsOptional}
                      {guestMeals > 0 && (
                        <span className="font-mono text-[#FF7A7E]">+{formatNumber(guestMeals)}</span>
                      )}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${showExtras ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {showExtras && (
                    <div className="mt-2 p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] space-y-3 animate-enter">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-zinc-200">{t.guest}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={locked || guestMeals <= 0}
                            onClick={() => adjust('guestMeals', -stepSize)}
                            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-200 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span
                            key={`guest-${guestMeals}`}
                            className="w-9 text-center text-base font-bold font-mono tabular-nums text-white animate-number-pop"
                          >
                            {formatNumber(guestMeals)}
                          </span>
                          <button
                            type="button"
                            disabled={locked || guestMeals >= 20}
                            onClick={() => adjust('guestMeals', stepSize)}
                            className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-white disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        maxLength={200}
                        disabled={locked}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={isBn ? 'সংক্ষিপ্ত নোট (ঐচ্ছিক)...' : 'Short note (optional)...'}
                        className="w-full px-3 py-2 rounded-xl bg-[#09090D] border border-white/10 focus:border-[#FF5A5F] focus:outline-none text-xs text-zinc-100 placeholder:text-zinc-500"
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Sticky Footer with Total Meal Counter & Submit Button */}
          {stage !== 'success' && (
            <footer className="relative z-10 px-4 sm:px-5 pt-3 pb-4 sm:pb-5 border-t border-white/[0.08] bg-[#0B0C11]/95 backdrop-blur-xl shrink-0">
              <div className="flex items-center justify-between mb-3 px-0.5">
                <div>
                  <span className="text-[11px] font-medium text-zinc-400 block leading-none">
                    {t.totalMealsSelected}
                  </span>
                  <div className="flex items-center gap-2 mt-1.5 text-[10.5px] font-mono tabular-nums text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      {formatNumber(breakfast)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                      {formatNumber(lunch)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                      {formatNumber(dinner)}
                    </span>
                    {guestMeals > 0 && (
                      <span className="inline-flex items-center gap-1 text-[#FF7A7E]">
                        +{formatNumber(guestMeals)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-baseline gap-1">
                  <span
                    key={`total-${totalMeals}`}
                    className="text-3xl font-extrabold font-mono tabular-nums text-white tracking-tight animate-number-pop"
                  >
                    {formatNumber(totalMeals)}
                  </span>
                </div>
              </div>

              {stage === 'confirm' ? (
                <div className="grid grid-cols-5 gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setStage('edit')}
                    className="col-span-2 py-3 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-zinc-200 text-sm font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {t.editRequestBtn}
                  </button>
                  <button
                    type="button"
                    disabled={submitting || locked}
                    onClick={handleConfirmSubmit}
                    className="col-span-3 py-3 rounded-2xl bg-gradient-to-r from-[#FF5A5F] via-[#E11D48] to-[#BE123C] hover:brightness-110 active:scale-[0.985] text-white text-sm font-bold shadow-[0_10px_28px_rgba(225,29,72,0.38)] inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" strokeWidth={2.6} />
                    )}
                    {t.confirmMealRequestBtn}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={locked || submitting}
                  onClick={handleRequestConfirm}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FF5A5F] via-[#E11D48] to-[#BE123C] hover:brightness-110 active:scale-[0.985] text-white text-[14.5px] font-bold shadow-[0_12px_32px_rgba(225,29,72,0.36)] inline-flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Sparkles className="w-4 h-4" />
                  {t.submitMealRequest}
                </button>
              )}
            </footer>
          )}
        </div>
      </div>
    </div>
  );
};
