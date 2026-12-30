import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Loader2, Lock, LockOpen, MessageCircle, Printer, Save } from 'lucide-react';
import {
  exportMonthlyReportCsv,
  formatMoney,
  formatNumber,
  round2,
} from '../lib/calculations';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { formatMonthLabel, getTranslations } from '../lib/i18n';
import { saveMonthSetting } from '../lib/messService';
import { Language, MessDoc, MonthSetting, MonthSummary } from '../types';

interface ReportsTabProps {
  mess: MessDoc;
  summary: MonthSummary;
  monthSetting: MonthSetting | null;
  selectedMonth: string;
  currentUserUid: string;
  isAdmin: boolean;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({
  mess,
  summary,
  monthSetting,
  selectedMonth,
  currentUserUid,
  isAdmin,
  lang,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const [fixedCost, setFixedCost] = useState(String(monthSetting?.fixedCostPerMember ?? 0));
  const [note, setNote] = useState(monthSetting?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [copiedSlip, setCopiedSlip] = useState(false);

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
            onClick={() => exportMonthlyReportCsv(mess.name, summary, mess.currency)}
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
    </div>
  );
};
