import React, { useMemo, useState } from 'react';
import { CalendarDays, Loader2, Moon, Pencil, Save, Soup, Sun, X } from 'lucide-react';
import { saveWeeklyMenuDay } from '../lib/messService';
import { Language, WeekDayKey, WeeklyMenuDay } from '../types';

interface WeeklyMenuTabProps {
  messId: string;
  weeklyMenu: WeeklyMenuDay[];
  currentUserUid: string;
  isAdmin: boolean;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const WEEK_DAYS: { key: WeekDayKey; en: string; bn: string; jsDay: number }[] = [
  { key: 'sat', en: 'Saturday', bn: 'শনিবার', jsDay: 6 },
  { key: 'sun', en: 'Sunday', bn: 'রবিবার', jsDay: 0 },
  { key: 'mon', en: 'Monday', bn: 'সোমবার', jsDay: 1 },
  { key: 'tue', en: 'Tuesday', bn: 'মঙ্গলবার', jsDay: 2 },
  { key: 'wed', en: 'Wednesday', bn: 'বুধবার', jsDay: 3 },
  { key: 'thu', en: 'Thursday', bn: 'বৃহস্পতিবার', jsDay: 4 },
  { key: 'fri', en: 'Friday', bn: 'শুক্রবার', jsDay: 5 },
];

export const WeeklyMenuTab: React.FC<WeeklyMenuTabProps> = ({
  messId,
  weeklyMenu,
  currentUserUid,
  isAdmin,
  lang,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const todayJsDay = new Date().getDay();

  const menuMap = useMemo(() => {
    const map = new Map<WeekDayKey, WeeklyMenuDay>();
    for (const d of weeklyMenu) map.set(d.dayKey, d);
    return map;
  }, [weeklyMenu]);

  const [editingKey, setEditingKey] = useState<WeekDayKey | null>(null);
  const [breakfast, setBreakfast] = useState('');
  const [lunch, setLunch] = useState('');
  const [dinner, setDinner] = useState('');
  const [saving, setSaving] = useState(false);

  const openEditor = (key: WeekDayKey) => {
    const existing = menuMap.get(key);
    setEditingKey(key);
    setBreakfast(existing?.breakfast || '');
    setLunch(existing?.lunch || '');
    setDinner(existing?.dinner || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKey) return;
    setSaving(true);
    try {
      await saveWeeklyMenuDay({
        messId,
        dayKey: editingKey,
        breakfast,
        lunch,
        dinner,
        updatedBy: currentUserUid,
      });
      setEditingKey(null);
      onToast(isBn ? 'মেনু আপডেট হয়েছে!' : 'Weekly menu updated!');
    } catch {
      onToast(isBn ? 'মেনু সেভ করা যায়নি।' : 'Failed to save menu.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight theme-title text-zinc-900 dark:text-white">
          {isBn ? 'সাপ্তাহিক মেনু প্ল্যানার' : 'Weekly Menu Planner'}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          {isBn
            ? 'শনি থেকে শুক্র সকাল, দুপুর ও রাতে কী রান্না হবে তা আগে থেকেই সবাই দেখতে পারবে।'
            : 'See planned breakfast, lunch, and dinner dishes for every day of the week.'}
        </p>
      </div>

      {/* Inline Editor Modal */}
      {editingKey && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => !saving && setEditingKey(null)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md glass-card rounded-3xl p-6 space-y-4 border border-white/15 animate-enter"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#FF5A5F]" />
                {WEEK_DAYS.find((d) => d.key === editingKey)?.[lang]} —{' '}
                {isBn ? 'মেনু সম্পাদনা' : 'Edit Menu'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingKey(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-amber-400 mb-1">
                  <Sun className="w-3.5 h-3.5" />
                  {isBn ? 'সকালের নাস্তা' : 'Breakfast'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={breakfast}
                  onChange={(e) => setBreakfast(e.target.value)}
                  placeholder={isBn ? 'যেমন: খিচুড়ি ও ডিম ভাজি' : 'e.g., Paratha, egg & tea'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090D] border border-white/10 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-blue-400 mb-1">
                  <Soup className="w-3.5 h-3.5" />
                  {isBn ? 'দুপুরের খাবার' : 'Lunch'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={lunch}
                  onChange={(e) => setLunch(e.target.value)}
                  placeholder={isBn ? 'যেমন: ভাত, মাছের ঝোল, ডাল ও ভাজি' : 'e.g., Rice, fish curry, dal'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090D] border border-white/10 text-sm text-white focus:border-blue-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-purple-400 mb-1">
                  <Moon className="w-3.5 h-3.5" />
                  {isBn ? 'রাতের খাবার' : 'Dinner'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={dinner}
                  onChange={(e) => setDinner(e.target.value)}
                  placeholder={isBn ? 'যেমন: ভাত, মুরগির মাংস ও সবজি' : 'e.g., Rice, chicken curry & veggies'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090D] border border-white/10 text-sm text-white focus:border-purple-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingKey(null)}
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:bg-white/10 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {isBn ? 'সেভ করুন' : 'Save Menu'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 7-Day Gorgeous Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {WEEK_DAYS.map((day) => {
          const data = menuMap.get(day.key);
          const isToday = day.jsDay === todayJsDay;
          return (
            <div
              key={day.key}
              className={`relative overflow-hidden rounded-3xl p-[1px] transition ${
                isToday
                  ? 'bg-gradient-to-br from-[#FF5A5F]/65 via-purple-500/35 to-[#3B82F6]/50 shadow-xl shadow-[#FF5A5F]/10'
                  : 'bg-white/[0.08]'
              }`}
            >
              <div className="rounded-[calc(1.5rem-1px)] bg-white/95 dark:bg-[#11131B]/95 p-5 h-full flex flex-col gap-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                      {isBn ? day.bn : day.en}
                    </h2>
                    {isToday && (
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-[#FF5A5F]/15 text-[#FF5A5F]">
                        {isBn ? 'আজ' : 'Today'}
                      </span>
                    )}
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openEditor(day.key)}
                      aria-label="Edit menu"
                      className="p-1.5 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-2.5 flex-1">
                  <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/[0.07] border border-amber-500/15 px-3 py-2.5">
                    <Sun className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-amber-400/90">
                        {isBn ? 'সকাল' : 'Breakfast'}
                      </div>
                      <div className="text-xs sm:text-[13px] text-zinc-800 dark:text-zinc-200 leading-snug">
                        {data?.breakfast || (
                          <span className="text-zinc-500 italic">
                            {isBn ? 'নির্ধারণ করা হয়নি' : 'Not set'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-2xl bg-blue-500/[0.07] border border-blue-500/15 px-3 py-2.5">
                    <Soup className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-blue-400/90">
                        {isBn ? 'দুপুর' : 'Lunch'}
                      </div>
                      <div className="text-xs sm:text-[13px] text-zinc-800 dark:text-zinc-200 leading-snug">
                        {data?.lunch || (
                          <span className="text-zinc-500 italic">
                            {isBn ? 'নির্ধারণ করা হয়নি' : 'Not set'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-2xl bg-purple-500/[0.07] border border-purple-500/15 px-3 py-2.5">
                    <Moon className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-purple-400/90">
                        {isBn ? 'রাত' : 'Dinner'}
                      </div>
                      <div className="text-xs sm:text-[13px] text-zinc-800 dark:text-zinc-200 leading-snug">
                        {data?.dinner || (
                          <span className="text-zinc-500 italic">
                            {isBn ? 'নির্ধারণ করা হয়নি' : 'Not set'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
