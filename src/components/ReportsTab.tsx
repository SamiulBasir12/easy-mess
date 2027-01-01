import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  Copy,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  Loader2,
  Lock,
  LockOpen,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  Save,
  ShoppingBasket,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import {
  formatMoney,
  formatNumber,
  getDailyFinancialSeries,
  getExpenseCategorySeries,
  round2,
} from '../lib/calculations';
import {
  exportDepositsCsv,
  exportExpensesCsv,
  exportFullBackupCsv,
  exportMealsCsv,
  exportMonthlyExcelWorkbook,
  exportSummaryCsvUtf8,
} from '../lib/exportUtils';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { formatMonthLabel, getTranslations } from '../lib/i18n';
import { saveMonthSetting } from '../lib/messService';
import {
  DepositEntry,
  ExpenseEntry,
  Language,
  MealEntry,
  MessDoc,
  MonthSetting,
  MonthSummary,
  NavTab,
  PersonalCharge,
  UtilityBill,
} from '../types';

type ChartMetric = 'expenses' | 'deposits' | 'meals';
type ChartStyle = 'area' | 'bar';

const DONUT_COLORS = ['#FF5A5F', '#3B82F6', '#10B981', '#F59E0B', '#A855F7', '#06B6D4', '#64748B'];

interface ReportsTabProps {
  mess: MessDoc;
  summary: MonthSummary;
  meals: MealEntry[];
  expenses: ExpenseEntry[];
  deposits: DepositEntry[];
  utilities?: UtilityBill[];
  personalCharges?: PersonalCharge[];
  monthSetting: MonthSetting | null;
  selectedMonth: string;
  currentUserUid: string;
  isAdmin: boolean;
  lang: Language;
  onNavigate: (tab: NavTab) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({
  mess,
  summary,
  meals,
  expenses,
  deposits,
  utilities = [],
  personalCharges = [],
  monthSetting,
  selectedMonth,
  currentUserUid,
  isAdmin,
  lang,
  onNavigate,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const [fixedCost, setFixedCost] = useState(String(monthSetting?.fixedCostPerMember ?? 0));
  const [note, setNote] = useState(monthSetting?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [copiedSlip, setCopiedSlip] = useState(false);
  const [chartMetric, setChartMetric] = useState<ChartMetric>('expenses');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('area');

  const financialSeries = useMemo(
    () => getDailyFinancialSeries(meals, expenses, deposits),
    [meals, expenses, deposits],
  );

  const categorySeries = useMemo(
    () => getExpenseCategorySeries(expenses, lang),
    [expenses, lang],
  );

  const chartColor =
    chartMetric === 'expenses' ? '#FF5A5F' : chartMetric === 'deposits' ? '#10B981' : '#3B82F6';
  const chartLabel =
    chartMetric === 'expenses'
      ? isBn ? 'বাজার খরচ' : 'Expenses'
      : chartMetric === 'deposits'
        ? isBn ? 'জমা' : 'Deposits'
        : isBn ? 'মিল সংখ্যা' : 'Meals';

  const isClosed = monthSetting?.status === 'closed';

  useEffect(() => {
    setFixedCost(String(monthSetting?.fixedCostPerMember ?? 0));
    setNote(monthSetting?.note ?? '');
  }, [monthSetting, selectedMonth]);

  const handleSaveSettings = async (nextStatus?: 'open' | 'closed') => {
    const numFixed = Number(fixedCost);
    const safeFixed = Number.isFinite(numFixed) && numFixed >= 0 ? Math.min(100000, numFixed) : 0;
    setSaving(true);
    try {
      await saveMonthSetting({
        messId: mess.id,
        month: selectedMonth,
        status: nextStatus || (monthSetting?.status ?? 'open'),
        fixedCostPerMember: safeFixed,
        note: note.trim(),
        updatedBy: currentUserUid,
        carryForwardBalances: monthSetting?.carryForwardBalances,
      });
      onToast(
        nextStatus === 'closed'
          ? t.monthClosed
          : nextStatus === 'open'
            ? t.monthOpen
            : t.savedSuccess,
      );
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSaving(false);
    }
  };

  const totalMealCost = round2(summary.memberSummaries.reduce((a, b) => a + b.mealCost, 0));
  const totalCost = round2(summary.memberSummaries.reduce((a, b) => a + b.totalCost, 0));
  const totalBalance = round2(summary.memberSummaries.reduce((a, b) => a + b.balance, 0));

  const shareText = useMemo(() => {
    const monthLabel = formatMonthLabel(selectedMonth, lang);
    const lines: string[] = [
      `📊 *${mess.name}* — ${monthLabel}`,
      isBn ? 'মাসিক মেস হিসাব (Easy Mess)' : 'Monthly Mess Report (Easy Mess)',
      '────────────────────',
      isBn
        ? `• মিল রেট: ${formatMoney(summary.mealRate, mess.currency)} / মিল`
        : `• Meal Rate: ${formatMoney(summary.mealRate, mess.currency)} / meal`,
      isBn
        ? `• মোট মিল: ${formatNumber(summary.totalMeals)}`
        : `• Total Meals: ${formatNumber(summary.totalMeals)}`,
      isBn
        ? `• মোট বাজার: ${formatMoney(summary.totalExpenses, mess.currency)}`
        : `• Total Bazar: ${formatMoney(summary.totalExpenses, mess.currency)}`,
      isBn
        ? `• অনুমোদিত জমা: ${formatMoney(summary.totalConfirmedDeposits, mess.currency)}`
        : `• Confirmed Deposits: ${formatMoney(summary.totalConfirmedDeposits, mess.currency)}`,
      '────────────────────',
      isBn ? '*সদস্যদের হিসাব:*' : '*Member Summary:*',
    ];
    for (const row of summary.memberSummaries) {
      const sign = row.balance > 0.01 ? '+' : '';
      const status =
        row.balance > 0.01
          ? isBn
            ? 'পাবে'
            : 'Refund'
          : row.balance < -0.01
            ? isBn
              ? 'দিবে'
              : 'Due'
            : isBn
              ? 'সমান'
              : 'Settled';
      lines.push(
        `• ${row.member.displayName}: ${formatNumber(row.totalMeals)} ${isBn ? 'মিল' : 'meals'} | ${isBn ? 'জমা' : 'Dep'} ${formatMoney(row.confirmedDeposits, mess.currency)} | ${sign}${formatMoney(row.balance, mess.currency)} (${status})`,
      );
    }
    if (monthSetting?.note) {
      lines.push('────────────────────');
      lines.push(`${isBn ? 'নোট' : 'Note'}: ${monthSetting.note}`);
    }
    return lines.join('\n');
  }, [mess.name, mess.currency, selectedMonth, summary, monthSetting?.note, lang, isBn]);

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopySlip = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedSlip(true);
      onToast(isBn ? 'রিপোর্ট কপি হয়েছে!' : 'Report summary copied!');
      window.setTimeout(() => setCopiedSlip(false), 2000);
    } catch {
      onToast(isBn ? 'কপি করা যায়নি।' : 'Could not copy summary.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            {t.reportsTitle} · {formatMonthLabel(selectedMonth, lang)}
          </h2>
          <p className="text-sm text-zinc-400 mt-0.5">{t.reportsSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {isBn ? 'WhatsApp শেয়ার' : 'WhatsApp'}
          </a>
          <button
            type="button"
            onClick={handleCopySlip}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-100 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedSlip ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedSlip ? (isBn ? 'কপি হয়েছে' : 'Copied') : isBn ? 'কপি স্লিপ' : 'Copy Slip'}
          </button>
          <button
            type="button"
            onClick={() => {
              exportMonthlyExcelWorkbook({
                messName: mess.name,
                month: selectedMonth,
                currency: mess.currency,
                summary,
                meals,
                expenses,
                deposits,
                utilities,
                personalCharges,
              });
              onToast(isBn ? 'Excel ব্যাকআপ ডাউনলোড হয়েছে!' : 'Excel backup downloaded!');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E]/20 hover:bg-[#0F766E]/35 border border-teal-500/35 text-teal-300 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {isBn ? 'Excel ব্যাকআপ' : 'Excel Backup'}
          </button>
          <button
            type="button"
            onClick={() => {
              exportSummaryCsvUtf8(mess.name, summary, mess.currency);
              onToast(isBn ? 'সারাংশ CSV ডাউনলোড হয়েছে!' : 'Summary CSV downloaded!');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-100 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.exportCsv}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            {isBn ? 'PDF / প্রিন্ট' : 'PDF / Print'}
          </button>
        </div>
      </div>

      {/* Print-only header */}
      <div className="hidden print:block mb-4">
        <h1 className="text-2xl font-bold">{mess.name} — Easy Mess Report</h1>
        <p className="text-sm">{formatMonthLabel(selectedMonth, lang)}</p>
      </div>

      {/* Report Headline KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print-surface">
        <div className="p-5 glass-card rounded-2xl print-surface">
          <div className="text-xs text-zinc-400 mb-1">{t.kpiMealRate}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white print:text-black">
            {formatMoney(summary.mealRate, mess.currency)}
          </div>
        </div>
        <div className="p-5 glass-card rounded-2xl print-surface">
          <div className="text-xs text-zinc-400 mb-1">{t.kpiTotalMeals}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white print:text-black">
            {formatNumber(summary.totalMeals)}
          </div>
        </div>
        <div className="p-5 glass-card rounded-2xl print-surface">
          <div className="text-xs text-zinc-400 mb-1">{t.kpiTotalExpenses}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white print:text-black">
            {formatMoney(summary.totalExpenses, mess.currency)}
          </div>
        </div>
        <div className="p-5 glass-card rounded-2xl print-surface">
          <div className="text-xs text-zinc-400 mb-1">{t.kpiTotalDeposits}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 print:text-black">
            {formatMoney(summary.totalConfirmedDeposits, mess.currency)}
          </div>
        </div>
      </div>

      {/* Admin Monthly Configuration & Closing Control */}
      {isAdmin && (
        <div className="p-6 glass-card rounded-2xl space-y-4 no-print">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">{t.fixedCostPerMember}</h3>
              <p className="text-xs text-zinc-400 mt-0.5">{t.fixedCostDesc}</p>
            </div>
            <span className={`text-xs font-medium whitespace-nowrap ${isClosed ? 'text-amber-400' : 'text-emerald-400'}`}>
              {isClosed ? t.monthClosed : t.monthOpen}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-3">
              <label className="block text-xs text-zinc-400 mb-1.5">
                {t.fixedCostPerMember} ({mess.currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100000"
                value={fixedCost}
                onChange={(e) => setFixedCost(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm font-mono tabular-nums text-white"
              />
            </div>

            <div className="md:col-span-6">
              <label className="block text-xs text-zinc-400 mb-1.5">{t.monthNoteLabel}</label>
              <input
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isBn ? 'যেমন: বুয়া বিল ও ওয়াইফাই বিল যুক্ত হয়েছে' : 'e.g., Includes cook, gas, and WiFi bill'}
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600"
              />
            </div>

            <div className="md:col-span-3 flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveSettings()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {t.save}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveSettings(isClosed ? 'open' : 'closed')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  isClosed
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300'
                    : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                }`}
              >
                {isClosed ? <LockOpen className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {isClosed ? t.reopenMonthBtn : t.closeMonthBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settlement Table */}
      <div className="glass-card rounded-2xl overflow-hidden print-surface">
        <div className="px-6 py-4 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white print:text-black">{t.summaryTableTitle}</h3>
          <span className="text-xs text-zinc-500">{isClosed ? t.monthClosed : t.monthOpen}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-zinc-500 border-b border-white/[0.06]">
                <th className="py-3 px-6 font-medium">{t.colMember}</th>
                <th className="py-3 px-3 font-medium text-right">{t.colMeals}</th>
                <th className="py-3 px-3 font-medium text-right">{t.colMealCost}</th>
                <th className="py-3 px-3 font-medium text-right">{t.colFixedCost}</th>
                <th className="py-3 px-3 font-medium text-right">{t.colTotalCost}</th>
                <th className="py-3 px-3 font-medium text-right">{t.colDeposited}</th>
                <th className="py-3 px-3 font-medium text-right">{t.colBazarPaid}</th>
                <th className="py-3 px-6 font-medium text-right">{t.colBalance}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {summary.memberSummaries.map((row) => {
                const label =
                  row.balance > 0.01 ? t.balanceRefund : row.balance < -0.01 ? t.balanceDue : t.balanceSettled;
                return (
                  <tr key={row.member.uid} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="font-medium text-zinc-100 print:text-black">{row.member.displayName}</div>
                      <div className="text-xs text-zinc-500">
                        {row.member.role === 'admin' ? t.roleAdmin : row.member.role === 'manager' ? t.roleManager : t.roleMember}
                        {row.member.roomLabel ? ` · ${row.member.roomLabel}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-zinc-300 print:text-black">
                      {formatNumber(row.totalMeals)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-zinc-300 print:text-black">
                      {formatMoney(row.mealCost, mess.currency)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-zinc-400 print:text-black">
                      {formatMoney(row.fixedCost + row.personalOtherCost, mess.currency)}
                      {row.personalOtherCost > 0.01 && (
                        <span className="block text-[10px] text-amber-400">
                          +{formatMoney(row.personalOtherCost, mess.currency)} {isBn ? 'একক' : 'pers.'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-white font-medium print:text-black">
                      {formatMoney(row.totalCost, mess.currency)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-zinc-200 print:text-black">
                      {formatMoney(row.confirmedDeposits, mess.currency)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-zinc-400 print:text-black">
                      {formatMoney(row.bazarPaid, mess.currency)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          row.balance > 0.01
                            ? 'text-emerald-400 print:text-black'
                            : row.balance < -0.01
                              ? 'text-[#F43F5E] print:text-black'
                              : 'text-zinc-400'
                        }`}
                      >
                        {row.balance > 0.01 ? '+' : ''}
                        {formatMoney(row.balance, mess.currency)}
                      </span>
                      <span className="block text-[11px] font-sans text-zinc-500">
                        {label}
                        {Math.abs(row.carryForward) >= 0.01 && (
                          <span className="ml-1 font-mono text-[10px] text-zinc-400">
                            (CF {row.carryForward > 0 ? '+' : ''}
                            {formatMoney(row.carryForward, mess.currency)})
                          </span>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-white/[0.1] bg-white/[0.02] font-semibold">
                <td className="py-3.5 px-6 text-xs text-zinc-300 print:text-black">{t.totalsRow}</td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums text-white print:text-black">
                  {formatNumber(summary.totalMeals)}
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums text-white print:text-black">
                  {formatMoney(totalMealCost, mess.currency)}
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums text-white print:text-black">
                  {formatMoney(summary.totalFixedCost + summary.totalPersonalOtherCost, mess.currency)}
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums text-white print:text-black">
                  {formatMoney(totalCost, mess.currency)}
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-400 print:text-black">
                  {formatMoney(summary.totalConfirmedDeposits, mess.currency)}
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums text-zinc-300 print:text-black">
                  {formatMoney(summary.totalExpenses, mess.currency)}
                </td>
                <td className="py-3.5 px-6 text-right font-mono tabular-nums text-white print:text-black">
                  {totalBalance > 0.01 ? '+' : ''}
                  {formatMoney(totalBalance, mess.currency)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="px-6 py-3.5 border-t border-white/[0.06] text-xs text-zinc-500">
          {t.formulaCaption}
          {monthSetting?.note ? ` · ${monthSetting.note}` : ''}
        </div>
      </div>

      {/* Interactive Monthly Charts (moved from Home/Overview) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 no-print">
        {/* Daily Activity Multi-Metric Chart */}
        <div className="xl:col-span-7 glass-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">
                {isBn ? 'মাসিক লেনদেন ও মিল বিশ্লেষণ' : 'Monthly Flow Analytics'}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                {formatMonthLabel(selectedMonth, lang)} · {chartLabel}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-black/30 border border-white/[0.06] rounded-xl">
                {([
                  { key: 'expenses', label: isBn ? 'খরচ' : 'Expenses', active: 'bg-[#FF5A5F] text-white' },
                  { key: 'deposits', label: isBn ? 'জমা' : 'Deposits', active: 'bg-[#10B981] text-zinc-950' },
                  { key: 'meals', label: isBn ? 'মিল' : 'Meals', active: 'bg-[#3B82F6] text-white' },
                ] as const).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setChartMetric(item.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      chartMetric === item.key ? item.active : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 bg-black/30 border border-white/[0.06] rounded-xl">
                {(['area', 'bar'] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setChartStyle(style)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-all capitalize cursor-pointer ${
                      chartStyle === style ? 'bg-white/12 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {style === 'area' ? (isBn ? 'এরিয়া' : 'Area') : (isBn ? 'বার' : 'Bar')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {financialSeries.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm text-zinc-300 mb-1">{t.noDataYet}</p>
              <p className="text-xs text-zinc-500 mb-4 max-w-xs">{t.noDataMonthHint}</p>
              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-[#FF5A5F] text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.addExpense}
              </button>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chartStyle === 'area' ? (
                  <AreaChart data={financialSeries} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                    <defs>
                      <linearGradient id="reportSeriesFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartColor} stopOpacity={0.34} />
                        <stop offset="95%" stopColor={chartColor} stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#71717A"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                    />
                    <YAxis
                      stroke="#71717A"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={chartMetric !== 'meals' ? true : false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(18, 20, 27, 0.96)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F4F4F7',
                        backdropFilter: 'blur(12px)',
                      }}
                      formatter={(value) => {
                        const num = Number(value ?? 0);
                        return chartMetric === 'meals'
                          ? [formatNumber(num), chartLabel]
                          : [formatMoney(num, mess.currency), chartLabel];
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey={chartMetric}
                      stroke={chartColor}
                      strokeWidth={2.5}
                      fill="url(#reportSeriesFill)"
                      activeDot={{ r: 5, fill: chartColor, stroke: '#0B0C10', strokeWidth: 2 }}
                    />
                  </AreaChart>
                ) : (
                  <BarChart data={financialSeries} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#71717A"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                    />
                    <YAxis
                      stroke="#71717A"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      contentStyle={{
                        backgroundColor: 'rgba(18, 20, 27, 0.96)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F4F4F7',
                      }}
                      formatter={(value) => {
                        const num = Number(value ?? 0);
                        return chartMetric === 'meals'
                          ? [formatNumber(num), chartLabel]
                          : [formatMoney(num, mess.currency), chartLabel];
                      }}
                    />
                    <Bar
                      dataKey={chartMetric}
                      fill={chartColor}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={30}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Interactive Category Donut Breakdown */}
        <div className="xl:col-span-5 glass-card rounded-3xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">{t.expenseBreakdownTitle}</h2>
              <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                {formatMoney(summary.totalExpenses, mess.currency)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="text-xs font-medium text-[#60A5FA] hover:text-blue-300 transition-colors cursor-pointer"
            >
              {isBn ? 'সব দেখুন' : 'View all'}
            </button>
          </div>

          {categorySeries.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm text-zinc-400 mb-3">{t.noExpensesYet}</p>
              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-[#FF5A5F] text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.addExpense}
              </button>
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
              <div className="sm:col-span-6 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categorySeries}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke="rgba(11,12,16,0.9)"
                      strokeWidth={2}
                    >
                      {categorySeries.map((entry, idx) => (
                        <Cell key={entry.category} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(18, 20, 27, 0.96)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F4F4F7',
                      }}
                      formatter={(value) => formatMoney(Number(value ?? 0), mess.currency)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="sm:col-span-6 space-y-2.5">
                {categorySeries.slice(0, 6).map((item, idx) => {
                  const pct = summary.totalExpenses > 0 ? (item.value / summary.totalExpenses) * 100 : 0;
                  return (
                    <div key={item.category} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                        />
                        <span className="text-zinc-300 truncate">{item.name}</span>
                      </div>
                      <span className="font-mono tabular-nums text-zinc-200 shrink-0">
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Excel / CSV Data Backup Center */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 border border-teal-500/20 bg-gradient-to-br from-teal-500/[0.06] via-transparent to-emerald-500/[0.04] no-print space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#10B981] text-white flex items-center justify-center shadow-lg shadow-teal-500/25 shrink-0">
              <DatabaseBackup className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">
                {isBn ? 'Excel ও CSV ডেটা ব্যাকআপ সেন্টার' : 'Excel & CSV Data Backup Center'}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed max-w-xl">
                {isBn
                  ? `${formatMonthLabel(selectedMonth, lang)}-এর সম্পূর্ণ হিসাব নিজের ফোন বা কম্পিউটারে স্থায়ীভাবে সেভ রাখুন (বাংলা ফন্ট Excel-এ একদম পরিষ্কার দেখাবে)।`
                  : `Keep a permanent offline copy of ${formatMonthLabel(selectedMonth, lang)} on your phone or PC (full UTF-8 Bangla support for Excel & Google Sheets).`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              exportMonthlyExcelWorkbook({
                messName: mess.name,
                month: selectedMonth,
                currency: mess.currency,
                summary,
                meals,
                expenses,
                deposits,
                utilities,
                personalCharges,
              });
              onToast(isBn ? 'সম্পূর্ণ Excel ওয়ার্কবুক ডাউনলোড হয়েছে!' : 'Full Excel workbook downloaded!');
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#10B981] hover:brightness-110 text-white text-xs font-semibold shadow-lg shadow-teal-500/25 transition-all whitespace-nowrap self-start sm:self-center cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {isBn ? 'সম্পূর্ণ Excel (.xls) ডাউনলোড' : 'Download Full Excel (.xls)'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => {
              exportFullBackupCsv({
                messName: mess.name,
                month: selectedMonth,
                currency: mess.currency,
                summary,
                meals,
                expenses,
                deposits,
                utilities,
                personalCharges,
              });
              onToast(isBn ? 'সম্পূর্ণ মাসিক CSV ব্যাকআপ ডাউনলোড হয়েছে!' : 'Full monthly CSV backup downloaded!');
            }}
            className="group p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] hover:border-teal-500/35 text-left transition-all cursor-pointer flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center shrink-0">
              <DatabaseBackup className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {isBn ? 'সম্পূর্ণ ব্যাকআপ (.csv)' : 'Full Bundle (.csv)'}
              </div>
              <div className="text-[11px] text-zinc-400 truncate">
                {isBn ? 'সব হিসাব এক ফাইলে' : 'All sheets in 1 file'}
              </div>
            </div>
            <Download className="w-3.5 h-3.5 text-zinc-500 group-hover:text-teal-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              exportMealsCsv(mess.name, selectedMonth, meals);
              onToast(isBn ? 'মিল তালিকা CSV ডাউনলোড হয়েছে!' : 'Meals CSV downloaded!');
            }}
            className="group p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] hover:border-blue-500/35 text-left transition-all cursor-pointer flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {isBn ? 'মিল তালিকা (.csv)' : 'Meals Sheet (.csv)'}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono tabular-nums">
                {meals.length} {isBn ? 'টি এন্ট্রি' : 'rows'}
              </div>
            </div>
            <Download className="w-3.5 h-3.5 text-zinc-500 group-hover:text-blue-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              exportExpensesCsv(mess.name, selectedMonth, mess.currency, expenses);
              onToast(isBn ? 'বাজার খরচ CSV ডাউনলোড হয়েছে!' : 'Expenses CSV downloaded!');
            }}
            className="group p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] hover:border-rose-500/35 text-left transition-all cursor-pointer flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
              <ShoppingBasket className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {isBn ? 'বাজার খরচ (.csv)' : 'Expenses (.csv)'}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono tabular-nums">
                {expenses.length} {isBn ? 'টি এন্ট্রি' : 'rows'}
              </div>
            </div>
            <Download className="w-3.5 h-3.5 text-zinc-500 group-hover:text-rose-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              exportDepositsCsv(mess.name, selectedMonth, mess.currency, deposits);
              onToast(isBn ? 'জমা তালিকা CSV ডাউনলোড হয়েছে!' : 'Deposits CSV downloaded!');
            }}
            className="group p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] hover:border-emerald-500/35 text-left transition-all cursor-pointer flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {isBn ? 'জমা তালিকা (.csv)' : 'Deposits (.csv)'}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono tabular-nums">
                {deposits.length} {isBn ? 'টি এন্ট্রি' : 'rows'}
              </div>
            </div>
            <Download className="w-3.5 h-3.5 text-zinc-500 group-hover:text-emerald-400 shrink-0" />
          </button>
        </div>

        {(utilities.length > 0 || personalCharges.length > 0) && (
          <div className="flex items-center gap-2 text-[11px] text-zinc-400 pt-1 border-t border-white/[0.06]">
            <Receipt className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span>
              {isBn
                ? `সম্পূর্ণ Excel ও CSV ব্যাকআপে ${utilities.length}টি ইউটিলিটি বিল এবং ${personalCharges.length}টি একক খরচও স্বয়ংক্রিয়ভাবে যুক্ত থাকবে।`
                : `Full Excel & CSV backups also include ${utilities.length} utility bill(s) and ${personalCharges.length} personal charge(s).`}
            </span>
          </div>
        )}
      </section>
    </div>
  );
};
