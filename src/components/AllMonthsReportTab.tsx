import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CalendarRange, Loader2, RefreshCw } from 'lucide-react';
import { formatMoney, formatNumber, round2 } from '../lib/calculations';
import { db, handleFirestoreError, parseFirestoreErrorMessage } from '../lib/firebase';
import { formatMonthLabel, getTranslations } from '../lib/i18n';
import {
  DepositEntry,
  ExpenseEntry,
  Language,
  MealEntry,
  MessDoc,
  MonthSetting,
  OperationType,
} from '../types';

interface AllMonthsReportTabProps {
  mess: MessDoc;
  lang: Language;
  selectedMonth: string;
  onOpenMonth: (month: string) => void;
}

interface MonthAggregate {
  month: string;
  totalMeals: number;
  totalExpenses: number;
  totalConfirmedDeposits: number;
  totalPendingDeposits: number;
  mealRate: number;
  cashBalance: number;
  status: 'open' | 'closed';
  fixedCostPerMember: number;
}

export const AllMonthsReportTab: React.FC<AllMonthsReportTabProps> = ({
  mess,
  lang,
  selectedMonth,
  onOpenMonth,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<MonthAggregate[]>([]);

  const loadAllMonths = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mealsSnap, expSnap, depSnap, monthSnap] = await Promise.all([
        getDocs(query(collection(db, 'messes', mess.id, 'meals'), limit(1500))),
        getDocs(query(collection(db, 'messes', mess.id, 'expenses'), limit(1000))),
        getDocs(query(collection(db, 'messes', mess.id, 'deposits'), limit(1000))),
        getDocs(query(collection(db, 'messes', mess.id, 'months'), limit(60))),
      ]);

      const meals = mealsSnap.docs.map((d) => d.data() as MealEntry);
      const expenses = expSnap.docs.map((d) => d.data() as ExpenseEntry);
      const deposits = depSnap.docs.map((d) => d.data() as DepositEntry);
      const settingsMap = new Map<string, MonthSetting>();
      for (const docSnap of monthSnap.docs) {
        const s = docSnap.data() as MonthSetting;
        settingsMap.set(s.month, s);
      }

      const monthSet = new Set<string>([selectedMonth]);
      meals.forEach((m) => monthSet.add(m.month));
      expenses.forEach((e) => monthSet.add(e.month));
      deposits.forEach((d) => monthSet.add(d.month));
      settingsMap.forEach((_, k) => monthSet.add(k));

      const aggregates: MonthAggregate[] = Array.from(monthSet)
        .filter(Boolean)
        .sort((a, b) => b.localeCompare(a))
        .map((month) => {
          const totalMeals = round2(
            meals.filter((m) => m.month === month).reduce((s, m) => s + Number(m.totalMeals || 0), 0),
          );
          const totalExpenses = round2(
            expenses.filter((e) => e.month === month).reduce((s, e) => s + Number(e.amount || 0), 0),
          );
          const totalConfirmedDeposits = round2(
            deposits
              .filter((d) => d.month === month && d.status === 'confirmed')
              .reduce((s, d) => s + Number(d.amount || 0), 0),
          );
          const totalPendingDeposits = round2(
            deposits
              .filter((d) => d.month === month && d.status === 'pending')
              .reduce((s, d) => s + Number(d.amount || 0), 0),
          );
          const mealRate = totalMeals > 0 ? round2(totalExpenses / totalMeals) : 0;
          const setting = settingsMap.get(month);
          return {
            month,
            totalMeals,
            totalExpenses,
            totalConfirmedDeposits,
            totalPendingDeposits,
            mealRate,
            cashBalance: round2(totalConfirmedDeposits - totalExpenses),
            status: setting?.status ?? 'open',
            fixedCostPerMember: setting?.fixedCostPerMember ?? 0,
          };
        });

      setRows(aggregates);
    } catch (err) {
      const msg = parseFirestoreErrorMessage(err, isBn);
      setError(msg);
      if (String(err).toLowerCase().includes('permission')) {
        handleFirestoreError(err, OperationType.LIST, `messes/${mess.id}/months`);
      }
    } finally {
      setLoading(false);
    }
  }, [mess.id, selectedMonth, isBn]);

  useEffect(() => {
    loadAllMonths();
  }, [loadAllMonths]);

  const totals = useMemo(() => {
    const totalMeals = round2(rows.reduce((s, r) => s + r.totalMeals, 0));
    const totalExpenses = round2(rows.reduce((s, r) => s + r.totalExpenses, 0));
    const totalDeposits = round2(rows.reduce((s, r) => s + r.totalConfirmedDeposits, 0));
    const avgRate = totalMeals > 0 ? round2(totalExpenses / totalMeals) : 0;
    return { totalMeals, totalExpenses, totalDeposits, avgRate };
  }, [rows]);

  const chartData = useMemo(
    () =>
      [...rows]
        .reverse()
        .map((r) => ({
          name: formatMonthLabel(r.month, lang).slice(0, 6),
          expenses: r.totalExpenses,
          deposits: r.totalConfirmedDeposits,
        })),
    [rows, lang],
  );

  return (
    <div className="space-y-6 animate-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight theme-surface-text">{t.navAllMonths}</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            {isBn
              ? 'সব মাসের মোট মিল, বাজার খরচ, জমা এবং গড় মিল রেটের তুলনামূলক হিসাব।'
              : 'Historical comparison of meals, grocery expenses, deposits, and meal rates across every month.'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadAllMonths}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-medium transition-colors whitespace-nowrap self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {isBn ? 'রিফ্রেশ' : 'Refresh'}
        </button>
      </div>

      {/* Lifetime KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="text-xs text-zinc-400 mb-1">{isBn ? 'মোট মাস' : 'Recorded Months'}</div>
          <div className="text-2xl font-bold font-mono tabular-nums theme-surface-text">{rows.length}</div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-xs text-zinc-400 mb-1">{isBn ? 'মোট মিল (সব মাস)' : 'Lifetime Meals'}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#3B82F6]">
            {formatNumber(totals.totalMeals)}
          </div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-xs text-zinc-400 mb-1">{isBn ? 'মোট বাজার খরচ' : 'Lifetime Expenses'}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#FF5A5F]">
            {formatMoney(totals.totalExpenses, mess.currency)}
          </div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-xs text-zinc-400 mb-1">{isBn ? 'গড় মিল রেট' : 'Overall Meal Rate'}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
            {formatMoney(totals.avgRate, mess.currency)}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FF5A5F]/10 border border-[#FF5A5F]/30 text-xs text-[#FF8A8E]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-card rounded-2xl p-12 flex items-center justify-center gap-2 text-sm text-zinc-400">
          <Loader2 className="w-5 h-5 animate-spin text-[#FF5A5F]" />
          {t.loadingText}
        </div>
      ) : (
        <>
          {/* Multi-Month Comparison Bar Chart */}
          {chartData.length > 0 && (
            <div className="glass-card rounded-3xl p-6">
              <div className="flex items-center gap-2 mb-5">
                <CalendarRange className="w-4 h-4 text-[#60A5FA]" />
                <h3 className="text-sm font-semibold theme-surface-text">
                  {isBn ? 'জমা বনাম খরচ (মাসভিত্তিক)' : 'Deposits vs Expenses by Month'}
                </h3>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                    <XAxis dataKey="name" stroke="#71717A" fontSize={11} tickLine={false} />
                    <YAxis stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(18, 20, 27, 0.96)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F4F4F7',
                      }}
                      formatter={(val) => formatMoney(Number(val ?? 0), mess.currency)}
                    />
                    <Bar dataKey="deposits" name={isBn ? 'জমা' : 'Deposits'} fill="#10B981" radius={[5, 5, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="expenses" name={isBn ? 'খরচ' : 'Expenses'} fill="#FF5A5F" radius={[5, 5, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* All Months Table */}
          <div className="glass-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-zinc-500 border-b border-white/[0.06]">
                    <th className="py-3.5 px-6 font-medium">{t.monthLabel}</th>
                    <th className="py-3.5 px-3 font-medium text-right">{t.colMeals}</th>
                    <th className="py-3.5 px-3 font-medium text-right">{t.kpiTotalExpenses}</th>
                    <th className="py-3.5 px-3 font-medium text-right">{t.kpiTotalDeposits}</th>
                    <th className="py-3.5 px-3 font-medium text-right">{t.kpiMealRate}</th>
                    <th className="py-3.5 px-3 font-medium text-right">{t.kpiMessCash}</th>
                    <th className="py-3.5 px-3 font-medium">{t.status}</th>
                    <th className="py-3.5 px-6 font-medium text-right">{t.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {rows.map((r) => (
                    <tr key={r.month} className="hover:bg-white/[0.025] transition-colors">
                      <td className="py-3.5 px-6 font-medium theme-surface-text whitespace-nowrap">
                        {formatMonthLabel(r.month, lang)}
                        {r.month === selectedMonth && (
                          <span className="text-xs text-[#FF5A5F] ml-2">· {isBn ? 'বর্তমান' : 'Active'}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#3B82F6]">
                        {formatNumber(r.totalMeals)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums theme-surface-text">
                        {formatMoney(r.totalExpenses, mess.currency)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-400">
                        {formatMoney(r.totalConfirmedDeposits, mess.currency)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold theme-surface-text">
                        {formatMoney(r.mealRate, mess.currency)}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono tabular-nums font-medium ${
                          r.cashBalance < 0 ? 'text-[#FF5A5F]' : 'text-emerald-400'
                        }`}
                      >
                        {r.cashBalance > 0 ? '+' : ''}
                        {formatMoney(r.cashBalance, mess.currency)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className={`text-xs font-medium ${r.status === 'closed' ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {r.status === 'closed' ? t.monthClosed : t.monthOpen}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenMonth(r.month)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FF5A5F]/15 hover:bg-[#FF5A5F] text-[#FF7A7E] hover:text-white text-xs font-medium transition-colors cursor-pointer"
                        >
                          {isBn ? 'দেখুন' : 'Open'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
