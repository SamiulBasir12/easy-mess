import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  Check,
  Copy,
  DoorOpen,
  Edit3,
  Loader2,
  Lock,
  Mail,
  Phone,
  Shield,
  ShoppingBag,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import {
  Language,
  MemberRole,
  MemberSummary,
  MessDoc,
  MessMember,
  UserProfile,
} from '../types';
import { formatMoney, formatNumber } from '../lib/calculations';
import { CATEGORY_LABELS, formatMonthLabel, Translations } from '../lib/i18n';
import { fetchMemberHistory, MemberHistoryPayload } from '../lib/memberHistory';
import { DEFAULT_PRIVACY, formatFirestoreDate, generateMemberCode } from '../lib/messService';
import { MemberAvatar } from './MemberAvatar';

interface MemberProfileModalProps {
  member: MessMember;
  summary: MemberSummary | null;
  mess: MessDoc;
  currentUserProfile: UserProfile;
  selectedMonth: string;
  currency: string;
  lang: Language;
  t: Translations;
  onClose: () => void;
  onEditMyProfile: () => void;
}

function getRoleLabel(role: MemberRole, t: Translations): string {
  if (role === 'admin') return t.roleAdmin;
  if (role === 'manager') return t.roleManager;
  return t.roleMember;
}

export const MemberProfileModal: React.FC<MemberProfileModalProps> = ({
  member,
  summary,
  mess,
  currentUserProfile,
  selectedMonth,
  currency,
  lang,
  t,
  onClose,
  onEditMyProfile,
}) => {
  const isMe = member.uid === currentUserProfile.uid;
  const privacy = { ...DEFAULT_PRIVACY, ...(member.privacy || {}) };
  const memberCode = member.memberCode || generateMemberCode(member.uid);
  const photoURL = member.photoURL || (isMe ? currentUserProfile.photoURL : '');
  const username = member.username || (isMe ? currentUserProfile.username : '');
  const aboutMe = member.aboutMe || (isMe ? currentUserProfile.aboutMe : '');

  const visibleEmail = isMe
    ? currentUserProfile.email
    : privacy.showEmail && member.sharedEmail
      ? member.sharedEmail
      : '';
  const visiblePhone = isMe
    ? currentUserProfile.phone || ''
    : privacy.showPhone && member.sharedPhone
      ? member.sharedPhone
      : '';
  const canSeeAboutMe = isMe || privacy.showAboutMe;
  const canSeeRoom = isMe || privacy.showRoom;
  const canSeeHistory = isMe || privacy.showHistory;

  const [copied, setCopied] = useState(false);
  const [subTab, setSubTab] = useState<'monthly' | 'transactions'>('monthly');
  const [history, setHistory] = useState<MemberHistoryPayload | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(canSeeHistory);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!canSeeHistory) {
      setLoadingHistory(false);
      setHistory(null);
      return;
    }
    let active = true;
    setLoadingHistory(true);
    fetchMemberHistory(mess.id, member.uid)
      .then((res) => {
        if (active) setHistory(res);
      })
      .catch(() => {
        if (active) setHistory({ monthlyRows: [], transactions: [] });
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [mess.id, member.uid, canSeeHistory]);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(memberCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const bal = summary?.balance ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={member.displayName}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#111216] border border-zinc-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="relative px-5 sm:px-6 pt-5 pb-5 border-b border-zinc-200/80 dark:border-white/[0.08] shrink-0">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-28 bg-gradient-to-br from-[#FF5A5F]/15 via-transparent to-[#3B82F6]/10 pointer-events-none"
          />

          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <MemberAvatar
                name={member.displayName}
                seed={member.uid}
                photoURL={photoURL}
                size="xl"
                className="ring-2 ring-white/20 shadow-lg"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h3 className="text-xl font-extrabold text-zinc-900 dark:text-white truncate">
                    {member.displayName}
                  </h3>
                  {username && (
                    <span className="text-xs font-medium text-[#3B82F6]">@{username}</span>
                  )}
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-[#FF5A5F]">
                    {getRoleLabel(member.role, t)}
                  </span>
                  <span className="text-zinc-400">·</span>
                  <span>{mess.name}</span>
                  {canSeeRoom && member.roomLabel && (
                    <>
                      <span className="text-zinc-400">·</span>
                      <span className="inline-flex items-center gap-1">
                        <DoorOpen className="w-3 h-3 opacity-70" />
                        {member.roomLabel}
                      </span>
                    </>
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/[0.05] dark:bg-white/[0.08] text-[11px] font-mono font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.12] transition"
                  >
                    {memberCode}
                    {copied ? (
                      <Check className="w-3 h-3 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-70" />
                    )}
                  </button>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
                    <CalendarDays className="w-3 h-3" />
                    {t.joiningDateLabel} {formatFirestoreDate(member.joinedAt, lang)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="w-9 h-9 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.08] hover:bg-zinc-900/[0.1] dark:hover:bg-white/[0.14] text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {/* About Me & Contact Details (Privacy-filtered) */}
          <div className="space-y-3">
            {canSeeAboutMe && aboutMe && (
              <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed bg-zinc-900/[0.03] dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] rounded-2xl px-4 py-3">
                {aboutMe}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-900/[0.03] dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] text-xs">
                <Mail className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                {visibleEmail ? (
                  <span className="text-zinc-800 dark:text-zinc-200 truncate">{visibleEmail}</span>
                ) : (
                  <span className="text-zinc-400 inline-flex items-center gap-1 italic">
                    <Lock className="w-3 h-3" />
                    {t.privateHiddenNotice}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-900/[0.03] dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] text-xs">
                <Phone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                {visiblePhone ? (
                  <span className="text-zinc-800 dark:text-zinc-200 font-mono truncate">
                    {visiblePhone}
                  </span>
                ) : (
                  <span className="text-zinc-400 inline-flex items-center gap-1 italic">
                    <Lock className="w-3 h-3" />
                    {t.privateHiddenNotice}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Current Month Financial Cards */}
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400 mb-2.5">
              {t.currentMonthStats} · {formatMonthLabel(selectedMonth, lang)}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-zinc-900/[0.03] dark:bg-white/[0.04] border border-zinc-200/70 dark:border-white/[0.06] p-3.5">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{t.colMeals}</p>
                <p className="text-lg font-bold font-mono tabular-nums text-zinc-900 dark:text-white mt-0.5">
                  {formatNumber(summary?.totalMeals ?? 0)}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-900/[0.03] dark:bg-white/[0.04] border border-zinc-200/70 dark:border-white/[0.06] p-3.5">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{t.colDeposited}</p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#10B981] mt-0.5">
                  {formatMoney(summary?.confirmedDeposits ?? 0, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-900/[0.03] dark:bg-white/[0.04] border border-zinc-200/70 dark:border-white/[0.06] p-3.5">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{t.colMealCost}</p>
                <p className="text-lg font-bold font-mono tabular-nums text-zinc-900 dark:text-white mt-0.5">
                  {formatMoney(summary?.mealCost ?? 0, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-900/[0.03] dark:bg-white/[0.04] border border-zinc-200/70 dark:border-white/[0.06] p-3.5">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {t.otherExpensesLabel}
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-zinc-900 dark:text-white mt-0.5">
                  {formatMoney(summary?.fixedCost ?? 0, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-900/[0.03] dark:bg-white/[0.04] border border-zinc-200/70 dark:border-white/[0.06] p-3.5">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{t.colBazarPaid}</p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#3B82F6] mt-0.5">
                  {formatMoney(summary?.bazarPaid ?? 0, currency)}
                </p>
              </div>
              <div
                className={`rounded-2xl border p-3.5 ${
                  bal > 0
                    ? 'bg-[#10B981]/10 border-[#10B981]/25'
                    : bal < 0
                      ? 'bg-[#FF5A5F]/10 border-[#FF5A5F]/25'
                      : 'bg-zinc-900/[0.03] dark:bg-white/[0.04] border-zinc-200/70 dark:border-white/[0.06]'
                }`}
              >
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300">{t.colBalance}</p>
                <p
                  className={`text-lg font-extrabold font-mono tabular-nums mt-0.5 ${
                    bal > 0
                      ? 'text-[#10B981]'
                      : bal < 0
                        ? 'text-[#FF5A5F]'
                        : 'text-zinc-900 dark:text-white'
                  }`}
                >
                  {bal > 0 ? '+' : ''}
                  {formatMoney(bal, currency)}
                </p>
              </div>
            </div>
          </div>

          {/* Monthly & Transaction History */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-xl p-1 bg-zinc-900/[0.05] dark:bg-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setSubTab('monthly')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    subTab === 'monthly'
                      ? 'bg-[#FF5A5F] text-white'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {t.monthlyHistoryTitle}
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('transactions')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    subTab === 'transactions'
                      ? 'bg-[#FF5A5F] text-white'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {t.transactionHistoryTitle}
                </button>
              </div>

              {isMe && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditMyProfile();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF5A5F]/12 hover:bg-[#FF5A5F]/20 text-[#FF5A5F] text-xs font-semibold transition cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {t.editMyProfileBtn}
                </button>
              )}
            </div>

            {!canSeeHistory ? (
              <div className="rounded-2xl border border-zinc-200/80 dark:border-white/[0.07] bg-zinc-900/[0.02] dark:bg-white/[0.02] py-8 px-4 text-center">
                <Shield className="w-6 h-6 text-zinc-400 mx-auto mb-2" />
                <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.historyHiddenNotice}</p>
              </div>
            ) : loadingHistory ? (
              <div className="py-10 flex items-center justify-center gap-2 text-sm text-zinc-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.loadingText}
              </div>
            ) : subTab === 'monthly' ? (
              !history || history.monthlyRows.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  {t.noDataYet}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-zinc-200/70 dark:border-white/[0.06]">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="bg-zinc-900/[0.03] dark:bg-white/[0.03]">
                      <tr className="text-left text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        <th className="py-2.5 px-3">{t.monthLabel}</th>
                        <th className="py-2.5 px-2 text-right">{t.colMeals}</th>
                        <th className="py-2.5 px-2 text-right">{t.colTotalCost}</th>
                        <th className="py-2.5 px-2 text-right">{t.colDeposited}</th>
                        <th className="py-2.5 px-3 text-right">{t.colBalance}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.05]">
                      {history.monthlyRows.map((row) => (
                        <tr key={row.month}>
                          <td className="py-2.5 px-3 font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                            {formatMonthLabel(row.month, lang)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                            {formatNumber(row.meals)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                            {formatMoney(row.totalCost, currency)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#10B981]">
                            {formatMoney(row.deposited, currency)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${
                              row.balance > 0
                                ? 'text-[#10B981]'
                                : row.balance < 0
                                  ? 'text-[#FF5A5F]'
                                  : 'text-zinc-500'
                            }`}
                          >
                            {row.balance > 0 ? '+' : ''}
                            {formatMoney(row.balance, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : !history || history.transactions.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                {t.noTransactionsYet}
              </p>
            ) : (
              <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] rounded-2xl border border-zinc-200/70 dark:border-white/[0.06] px-3.5 max-h-64 overflow-y-auto">
                {history.transactions.map((tx) => (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          tx.type === 'deposit'
                            ? 'bg-[#10B981]/12 text-[#10B981]'
                            : tx.type === 'expense'
                              ? 'bg-[#FF5A5F]/12 text-[#FF5A5F]'
                              : 'bg-[#3B82F6]/12 text-[#3B82F6]'
                        }`}
                      >
                        {tx.type === 'deposit' ? (
                          <Wallet className="w-3.5 h-3.5" />
                        ) : tx.type === 'expense' ? (
                          <ShoppingBag className="w-3.5 h-3.5" />
                        ) : (
                          <Utensils className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {tx.type === 'deposit'
                            ? `${t.txDeposit} · ${tx.title}`
                            : tx.type === 'expense'
                              ? tx.title
                              : `${t.txMeal} · ${tx.title}`}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {tx.date}
                          {tx.type === 'expense' && tx.detail in CATEGORY_LABELS
                            ? ` · ${CATEGORY_LABELS[tx.detail as keyof typeof CATEGORY_LABELS][lang]}`
                            : tx.detail
                              ? ` · ${tx.detail}`
                              : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold font-mono tabular-nums shrink-0 ${
                        tx.type === 'deposit'
                          ? 'text-[#10B981]'
                          : tx.type === 'expense'
                            ? 'text-[#FF5A5F]'
                            : 'text-[#3B82F6]'
                      }`}
                    >
                      {tx.type === 'meal'
                        ? formatNumber(tx.amountOrCount)
                        : `${tx.type === 'deposit' ? '+' : ''}${formatMoney(tx.amountOrCount, currency)}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
