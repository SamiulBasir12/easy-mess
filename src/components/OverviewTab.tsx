import React, { useMemo, useState } from 'react';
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
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  Check,
  Clock3,
  Copy,
  MessageCircle,
  Plus,
  Receipt,
  Search,
  ShoppingBasket,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import {
  formatMoney,
  formatNumber,
  getDailyFinancialSeries,
  getExpenseCategorySeries,
  getTodayISO,
} from '../lib/calculations';
import { CATEGORY_LABELS, formatMonthLabel, getTranslations } from '../lib/i18n';
import {
  DepositEntry,
  ExpenseEntry,
  Language,
  MealEntry,
  MemberRole,
  MessDoc,
  MonthSummary,
  NavTab,
  UserProfile,
} from '../types';
import { MemberAvatar } from './MemberAvatar';

interface OverviewTabProps {
  profile: UserProfile;
  mess: MessDoc;
  currentUserUid: string;
  selectedMonth: string;
  summary: MonthSummary;
  meals: MealEntry[];
  expenses: ExpenseEntry[];
  deposits: DepositEntry[];
  lang: Language;
  isAdmin: boolean;
  myRole?: MemberRole;
  isMonthClosed: boolean;
  onNavigate: (tab: NavTab) => void;
  onViewMemberProfile: (uid: string) => void;
  onCopyInvite: () => void;
  inviteCopied: boolean;
}

type ChartMetric = 'expenses' | 'deposits' | 'meals';
type ChartStyle = 'area' | 'bar';
type BalanceFilter = 'all' | 'receivable' | 'payable' | 'settled';

const DONUT_COLORS = ['#FF5A5F', '#3B82F6', '#10B981', '#F59E0B', '#A855F7', '#06B6D4', '#64748B'];

function getGreeting(lang: Language): string {
  const hour = new Date().getHours();
  if (lang === 'bn') {
    if (hour < 12) return 'সুপ্রভাত';
    if (hour < 17) return 'শুভ দুপুর';
    if (hour < 20) return 'শুভ সন্ধ্যা';
    return 'শুভ রাত্রি';
  }
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatCardMoney(amount: number, currency = '৳'): string {
  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100;
  const abs = Math.abs(rounded).toFixed(2);
  return rounded < 0 ? `-${abs}${currency}` : `${abs}${currency}`;
}

function formatCardMeals(count: number): string {
  const rounded = Math.round((count + Number.EPSILON) * 100) / 100;
  return rounded.toFixed(2);
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  profile,
  mess,
  currentUserUid,
  selectedMonth,
  summary,
  meals,
  expenses,
  deposits,
  lang,
  isAdmin,
  myRole,
  isMonthClosed,
  onNavigate,
  onViewMemberProfile,
  onCopyInvite,
  inviteCopied,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const [chartMetric, setChartMetric] = useState<ChartMetric>('expenses');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('area');
  const [memberSearch, setMemberSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<BalanceFilter>('all');

  const todayISO = getTodayISO();
  const todayMealsCount = useMemo(
    () => meals.filter((m) => m.date === todayISO).reduce((s, m) => s + Number(m.totalMeals || 0), 0),
    [meals, todayISO],
  );

  const financialSeries = useMemo(
    () => getDailyFinancialSeries(meals, expenses, deposits),
    [meals, expenses, deposits],
  );

  const categorySeries = useMemo(
    () => getExpenseCategorySeries(expenses, lang),
    [expenses, lang],
  );

  const pendingDepositsCount = useMemo(
    () => deposits.filter((d) => d.status === 'pending').length,
    [deposits],
  );

  const mySummary = useMemo(
    () => summary.memberSummaries.find((m) => m.member.uid === currentUserUid),
    [summary.memberSummaries, currentUserUid],
  );

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return summary.memberSummaries.filter((row) => {
      const matchesSearch =
        !q ||
        row.member.displayName.toLowerCase().includes(q) ||
        row.member.roomLabel.toLowerCase().includes(q) ||
        row.member.role.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (balanceFilter === 'receivable') return row.balance > 0.01;
      if (balanceFilter === 'payable') return row.balance < -0.01;
      if (balanceFilter === 'settled') return Math.abs(row.balance) <= 0.01;
      return true;
    });
  }, [summary.memberSummaries, memberSearch, balanceFilter]);

  const recentItems = useMemo(
    () =>
      [
        ...expenses.slice(0, 8).map((e) => ({
          id: `e_${e.id}`,
          date: e.date,
          title: e.items,
          meta: `${e.paidByName} · ${CATEGORY_LABELS[e.category][lang]}`,
          amountText: `-${formatMoney(e.amount, mess.currency)}`,
          tone: 'expense' as const,
        })),
        ...deposits.slice(0, 8).map((d) => ({
          id: `d_${d.id}`,
          date: d.date,
          title: `${d.memberName} — ${d.status === 'confirmed' ? t.confirmed : t.pending}`,
          meta: `${d.method.toUpperCase()}${d.note ? ` · ${d.note}` : ''}`,
          amountText: `+${formatMoney(d.amount, mess.currency)}`,
          tone: d.status === 'confirmed' ? ('deposit' as const) : ('pending' as const),
        })),
      ]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 6),
    [expenses, deposits, lang, mess.currency, t.confirmed, t.pending],
  );

  const chartColor =
    chartMetric === 'expenses' ? '#FF5A5F' : chartMetric === 'deposits' ? '#10B981' : '#3B82F6';
  const chartLabel =
    chartMetric === 'expenses'
      ? isBn ? 'বাজার খরচ' : 'Expenses'
      : chartMetric === 'deposits'
        ? isBn ? 'জমা' : 'Deposits'
        : isBn ? 'মিল সংখ্যা' : 'Meals';

  const myBalance = mySummary?.balance ?? 0;

  return (
    <div className="space-y-6 animate-enter">
      {/* 1. Welcome Hero Header with Profile Picture & Quick Actions */}
      <section className="glass-hero rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-4 min-w-0 text-left group cursor-pointer"
          >
            <MemberAvatar
              name={profile.displayName}
              seed={profile.uid}
              photoURL={profile.photoURL}
              size="xl"
              className="ring-2 ring-white/15 group-hover:ring-[#FF5A5F]/60 shadow-lg transition"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-zinc-400">
                {getGreeting(lang)} · {formatMonthLabel(selectedMonth, lang)}
              </p>
              <h1
                className="text-2xl sm:text-3xl font-bold tracking-tight text-white group-hover:text-[#FF7A7E] truncate mt-0.5 transition-colors"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {profile.displayName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400 mt-1">
                <span className="text-zinc-200 font-medium">{mess.name}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {myRole === 'admin'
                    ? t.roleAdmin
                    : myRole === 'manager'
                      ? t.roleManager
                      : isAdmin
                        ? t.roleAdmin
                        : t.roleMember}
                </span>
                <span aria-hidden="true">·</span>
                <span className={isMonthClosed ? 'text-amber-400' : 'text-emerald-400'}>
                  {isMonthClosed ? t.monthClosed : t.monthOpen}
                </span>
              </div>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('meals')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF5A5F] hover:bg-[#E8484D] text-white text-xs font-semibold shadow-lg shadow-[#FF5A5F]/20 transition-all whitespace-nowrap cursor-pointer"
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              {t.logMeal}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-100 text-xs font-medium transition-all whitespace-nowrap cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5 text-[#FF5A5F]" />
              {t.addExpense}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('deposits')}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-100 text-xs font-medium transition-all whitespace-nowrap cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              {t.addDeposit}
            </button>
            <button
              type="button"
              onClick={onCopyInvite}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-100 text-xs font-medium transition-all whitespace-nowrap cursor-pointer"
            >
              {inviteCopied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-blue-400" />
              )}
              {inviteCopied ? t.inviteCopied : t.copyInviteLink}
            </button>
          </div>
        </div>

        {/* Quiet Inline Personal Snapshot Divider */}
        <div className="mt-6 pt-5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div>
              <span className="text-zinc-500 mr-1.5">{t.kpiMyBalance}:</span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  myBalance > 0.01
                    ? 'text-emerald-400'
                    : myBalance < -0.01
                      ? 'text-[#FF5A5F]'
                      : 'text-zinc-200'
                }`}
              >
                {myBalance > 0.01 ? '+' : ''}
                {formatMoney(myBalance, mess.currency)}
              </span>
              <span className="text-zinc-500 ml-1.5">
                ({myBalance > 0.01 ? (isBn ? 'পাবে' : 'Receivable') : myBalance < -0.01 ? (isBn ? 'দিতে হবে' : 'Payable') : t.balanceSettled})
              </span>
            </div>
            <div>
              <span className="text-zinc-500 mr-1.5">{t.kpiMessCash}:</span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  summary.messCashBalance < 0 ? 'text-[#FF5A5F]' : 'text-emerald-400'
                }`}
              >
                {summary.messCashBalance > 0 ? '+' : ''}
                {formatMoney(summary.messCashBalance, mess.currency)}
              </span>
            </div>
          </div>

          {pendingDepositsCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('deposits')}
              className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
            >
              <Clock3 className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums font-medium">{pendingDepositsCount}</span>
              <span>{t.pendingCountSuffix}</span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Four Compact Premium Statistics Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        {/* 1. Total Meals — Subtle Blue Accent */}
        <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#11131A]/90 border border-zinc-200/80 dark:border-white/[0.08] hover:border-[#3B82F6]/35 dark:hover:border-[#3B82F6]/35 p-3.5 sm:p-4 shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.32)] transition-all duration-200 flex flex-col justify-between min-w-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 -right-8 w-20 h-20 rounded-full bg-[#3B82F6]/[0.14] blur-2xl"
          />
          <div className="relative flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {t.kpiTotalMeals}
            </span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#3B82F6]/12 text-[#3B82F6] dark:text-[#60A5FA] flex items-center justify-center ring-1 ring-[#3B82F6]/20 shrink-0">
              <UtensilsCrossed className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2} />
            </div>
          </div>
          <div className="relative text-[19px] sm:text-[23px] font-bold font-mono tabular-nums text-zinc-900 dark:text-white tracking-tight leading-none truncate">
            {formatNumber(summary.totalMeals)}
          </div>
          <div className="relative text-[10.5px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 mt-2 flex items-center gap-1 tabular-nums min-w-0">
            <Users className="w-3 h-3 text-[#3B82F6] dark:text-[#60A5FA] shrink-0" />
            <span className="truncate">
              {summary.activeMemberCount} {isBn ? 'সদস্য' : 'members'}
              {selectedMonth === todayISO.slice(0, 7)
                ? ` · ${isBn ? 'আজ' : 'Today'} ${formatNumber(todayMealsCount)}`
                : ''}
            </span>
          </div>
        </div>

        {/* 2. Approved Deposits — Emerald Green Accent */}
        <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#11131A]/90 border border-zinc-200/80 dark:border-white/[0.08] hover:border-[#10B981]/35 dark:hover:border-[#10B981]/35 p-3.5 sm:p-4 shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.32)] transition-all duration-200 flex flex-col justify-between min-w-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 -right-8 w-20 h-20 rounded-full bg-[#10B981]/[0.14] blur-2xl"
          />
          <div className="relative flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {t.kpiTotalDeposits}
            </span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#10B981]/12 text-[#059669] dark:text-[#34D399] flex items-center justify-center ring-1 ring-[#10B981]/20 shrink-0">
              <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2} />
            </div>
          </div>
          <div className="relative text-[19px] sm:text-[23px] font-bold font-mono tabular-nums text-zinc-900 dark:text-white tracking-tight leading-none truncate">
            {formatMoney(summary.totalConfirmedDeposits, mess.currency)}
          </div>
          <div className="relative text-[10.5px] sm:text-[11px] mt-2 flex items-center gap-1 tabular-nums min-w-0">
            <ArrowDownLeft className="w-3 h-3 text-[#10B981] dark:text-[#34D399] shrink-0" />
            <span className="text-[#059669] dark:text-emerald-400/90 truncate">
              {summary.totalPendingDeposits > 0
                ? `${formatMoney(summary.totalPendingDeposits, mess.currency)} ${t.pending}`
                : isBn ? 'সব অনুমোদিত' : 'All verified'}
            </span>
          </div>
        </div>

        {/* 3. Total Grocery — Coral Red Accent */}
        <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#11131A]/90 border border-zinc-200/80 dark:border-white/[0.08] hover:border-[#FF5A5F]/35 dark:hover:border-[#FF5A5F]/35 p-3.5 sm:p-4 shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.32)] transition-all duration-200 flex flex-col justify-between min-w-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 -right-8 w-20 h-20 rounded-full bg-[#FF5A5F]/[0.14] blur-2xl"
          />
          <div className="relative flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {t.kpiTotalExpenses}
            </span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#FF5A5F]/12 text-[#E11D48] dark:text-[#FF7A7E] flex items-center justify-center ring-1 ring-[#FF5A5F]/20 shrink-0">
              <ShoppingBasket className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2} />
            </div>
          </div>
          <div className="relative text-[19px] sm:text-[23px] font-bold font-mono tabular-nums text-zinc-900 dark:text-white tracking-tight leading-none truncate">
            {formatMoney(summary.totalExpenses, mess.currency)}
          </div>
          <div className="relative text-[10.5px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 mt-2 flex items-center gap-1 tabular-nums min-w-0">
            <ArrowUpRight className="w-3 h-3 text-[#FF5A5F] shrink-0" />
            <span className="truncate">
              {expenses.length} {isBn ? 'টি বাজার' : 'bazar entries'}
            </span>
          </div>
        </div>

        {/* 4. Meal Rate — Subtle Violet/Coral Highlight Accent */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#FF5A5F]/[0.09] via-white to-[#3B82F6]/[0.07] dark:from-[#FF5A5F]/[0.13] dark:via-[#12141E] dark:to-[#3B82F6]/[0.10] border border-[#FF5A5F]/20 dark:border-[#FF5A5F]/25 hover:border-[#FF5A5F]/45 p-3.5 sm:p-4 shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.34)] transition-all duration-200 flex flex-col justify-between min-w-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 -right-8 w-20 h-20 rounded-full bg-[#FF5A5F]/[0.16] blur-2xl"
          />
          <div className="relative flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[11px] sm:text-xs font-medium text-zinc-600 dark:text-zinc-300 truncate">
              {t.kpiMealRate}
            </span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#FF5A5F]/14 dark:bg-white/10 text-[#E11D48] dark:text-white flex items-center justify-center ring-1 ring-[#FF5A5F]/25 dark:ring-white/15 shrink-0">
              <Calculator className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2} />
            </div>
          </div>
          <div className="relative flex items-baseline gap-1 min-w-0">
            <span className="text-[19px] sm:text-[23px] font-bold font-mono tabular-nums text-zinc-900 dark:text-white tracking-tight leading-none truncate">
              {formatMoney(summary.mealRate, mess.currency)}
            </span>
            <span className="text-[10.5px] sm:text-[11px] font-medium text-zinc-500 dark:text-zinc-300/80 shrink-0 whitespace-nowrap">
              {isBn ? '/ মিল' : '/ meal'}
            </span>
          </div>
          <div className="relative text-[10.5px] sm:text-[11px] text-zinc-500 dark:text-zinc-300/80 mt-2 flex items-center gap-1 min-w-0">
            <TrendingUp className="w-3 h-3 text-[#3B82F6] dark:text-[#60A5FA] shrink-0" />
            <span className="truncate">
              {isBn ? 'প্রতি মিল · খরচ / মোট মিল' : 'Per meal · Expense / Meals'}
            </span>
          </div>
        </div>
      </section>

      {/* 3. Interactive Monthly Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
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
                      <linearGradient id="easyMessSeriesFill" x1="0" y1="0" x2="0" y2="1">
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
                      fill="url(#easyMessSeriesFill)"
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

      {/* 4. Premium Member Balance Cards with Search & Filter */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">{t.memberBalancesTitle}</h2>
            <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
              {filteredMembers.length} / {summary.memberSummaries.length}{' '}
              {isBn ? 'সদস্য প্রদর্শিত হচ্ছে' : 'members shown'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder={isBn ? 'সদস্য বা রুম খুঁজুন...' : 'Search member or room...'}
                className="w-full sm:w-56 pl-9 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] focus:border-[#3B82F6] focus:outline-none text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-black/30 border border-white/[0.07] rounded-xl overflow-x-auto">
              {([
                { id: 'all', label: isBn ? 'সবাই' : 'All' },
                { id: 'receivable', label: isBn ? 'পাবে' : 'Receivable' },
                { id: 'payable', label: isBn ? 'দিতে হবে' : 'Payable' },
                { id: 'settled', label: t.balanceSettled },
              ] as const).map((f) => {
                const activeClass =
                  f.id === 'receivable'
                    ? 'bg-[#10B981]/20 text-emerald-300'
                    : f.id === 'payable'
                      ? 'bg-[#FF5A5F]/20 text-[#FF8A8E]'
                      : 'bg-white/12 text-white';
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setBalanceFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      balanceFilter === f.id ? activeClass : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {filteredMembers.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center">
            <p className="text-sm text-zinc-400">
              {isBn ? 'খুঁজে পাওয়া কোনো সদস্য নেই।' : 'No members match your current filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
            {filteredMembers.map((row) => {
              const isMe = row.member.uid === currentUserUid;
              const isReceivable = row.balance > 0.01;
              const isPayable = row.balance < -0.01;
              const individualOtherCost = row.personalOtherCost;
              const sharedOtherCost = row.fixedCost;
              const hasCarry = Math.abs(row.carryForward) >= 0.01;

              const cleanPhone = (row.member.sharedPhone || '').replace(/[^0-9]/g, '');
              const normalizedWaPhone = cleanPhone.startsWith('01') && cleanPhone.length === 11
                ? `88${cleanPhone}`
                : cleanPhone;
              const paymentNote = mess.paymentInfo?.trim();
              const dueText = isBn
                ? `আসসালামু আলাইকুম ${row.member.displayName} ভাই,\n${mess.name} (${formatMonthLabel(selectedMonth, lang)})-এর হিসাব অনুযায়ী আপনার বকেয়া রয়েছে ${formatCardMoney(Math.abs(row.balance), mess.currency)}।\n\nমোট মিল: ${formatCardMeals(row.totalMeals)}\nমিল খরচ: ${formatCardMoney(row.mealCost, mess.currency)}\nমোট খরচ: ${formatCardMoney(row.totalCost, mess.currency)}\nমোট জমা: ${formatCardMoney(row.confirmedDeposits, mess.currency)}${hasCarry ? `\nআগের মাস: ${row.carryForward > 0 ? '+' : ''}${formatCardMoney(row.carryForward, mess.currency)}` : ''}${paymentNote ? `\n\nপেমেন্ট মাধ্যম: ${paymentNote}` : ''}\n\nঅনুগ্রহ করে সুবিধামতো পরিশোধ করে জানাবেন। ধন্যবাদ!`
                : `Hello ${row.member.displayName},\nYour current due for ${mess.name} (${formatMonthLabel(selectedMonth, lang)}) is ${formatCardMoney(Math.abs(row.balance), mess.currency)}.\n\nTotal Meals: ${formatCardMeals(row.totalMeals)}\nMeal Cost: ${formatCardMoney(row.mealCost, mess.currency)}\nTotal Cost: ${formatCardMoney(row.totalCost, mess.currency)}\nDeposits: ${formatCardMoney(row.confirmedDeposits, mess.currency)}${hasCarry ? `\nPrevious Month: ${row.carryForward > 0 ? '+' : ''}${formatCardMoney(row.carryForward, mess.currency)}` : ''}${paymentNote ? `\n\nPayment Info: ${paymentNote}` : ''}\n\nPlease clear the balance when convenient. Thank you!`;
              const waHref = normalizedWaPhone
                ? `https://wa.me/${normalizedWaPhone}?text=${encodeURIComponent(dueText)}`
                : `https://wa.me/?text=${encodeURIComponent(dueText)}`;

              const statusText = isReceivable
                ? isBn
                  ? 'পাবে'
                  : 'Refund'
                : isPayable
                  ? isBn
                    ? 'দিবে'
                    : 'Due'
                  : isBn
                    ? 'সমান'
                    : 'Settled';

              const statusColor = isReceivable
                ? 'text-emerald-600 dark:text-[#34D399]'
                : isPayable
                  ? 'text-[#E11D48] dark:text-[#FF5A5F]'
                  : 'text-zinc-500 dark:text-zinc-400';

              const dotColor = isReceivable
                ? 'bg-emerald-500 dark:bg-[#34D399]'
                : isPayable
                  ? 'bg-[#E11D48] dark:bg-[#FF5A5F]'
                  : 'bg-zinc-400 dark:bg-zinc-500';

              return (
                <article
                  key={row.member.uid}
                  role="button"
                  tabIndex={0}
                  onClick={() => onViewMemberProfile(row.member.uid)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onViewMemberProfile(row.member.uid);
                    }
                  }}
                  className={`group rounded-2xl p-4 sm:p-5 bg-white dark:bg-[#17181D] border transition-all duration-200 cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-[#FF5A5F]/40 shadow-sm dark:shadow-[0_10px_28px_rgba(0,0,0,0.34)] ${
                    isPayable
                      ? 'border-[#FF5A5F]/20 dark:border-white/[0.07] hover:border-[#FF5A5F]/45'
                      : isReceivable
                        ? 'border-emerald-500/20 dark:border-white/[0.07] hover:border-emerald-500/45'
                        : 'border-zinc-200/80 dark:border-white/[0.07] hover:border-white/20'
                  }`}
                >
                  {/* Top Identity & Balance */}
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar
                        name={row.member.displayName}
                        seed={row.member.uid}
                        photoURL={row.member.photoURL || (isMe ? profile.photoURL : undefined)}
                        size="lg"
                        className="rounded-full shrink-0"
                      />
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-bold text-zinc-900 dark:text-white truncate leading-tight">
                          {row.member.displayName}
                          {isMe && (
                            <span className="text-[11px] font-normal text-zinc-500 ml-1.5">
                              ({isBn ? 'আপনি' : 'You'})
                            </span>
                          )}
                        </h3>
                        <div className={`mt-1 flex items-center gap-1.5 text-xs font-semibold ${statusColor}`}>
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                          <span>{statusText}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-0.5">
                        {isBn ? 'ব্যালেন্স' : 'Balance'}
                      </div>
                      <div
                        className={`text-[19px] sm:text-[21px] font-bold font-mono tabular-nums tracking-tight leading-none ${statusColor}`}
                      >
                        {isReceivable ? '+' : ''}
                        {formatCardMoney(row.balance, mess.currency)}
                      </div>
                    </div>
                  </div>

                  {/* Inner Rounded Cost Breakdown Panel */}
                  <div className="rounded-xl bg-zinc-50 dark:bg-[#101115] border border-zinc-200/70 dark:border-white/[0.04] px-3.5 sm:px-4 py-3.5 space-y-2.5 text-[12.5px] sm:text-[13px]">
                    {/* Row 1: Total Meals & Total Deposits */}
                    <div className="grid grid-cols-2 gap-3 pb-0.5">
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <span className="text-zinc-500 dark:text-zinc-400 truncate">
                          {isBn ? 'মোট মিল' : 'Total Meals'}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-zinc-900 dark:text-zinc-100 shrink-0">
                          {formatCardMeals(row.totalMeals)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <span className="text-zinc-500 dark:text-zinc-400 truncate">
                          {isBn ? 'মোট জমা' : 'Deposit'}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-zinc-900 dark:text-zinc-100 shrink-0">
                          {formatCardMoney(row.confirmedDeposits, mess.currency)}
                        </span>
                      </div>
                    </div>

                    {/* Row 2: Meal Cost */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        {isBn ? 'মিল খরচ' : 'Meal Cost'}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-zinc-900 dark:text-zinc-100">
                        {formatCardMoney(row.mealCost, mess.currency)}
                      </span>
                    </div>

                    {/* Row 3: Individual Other Cost */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        {isBn ? 'একক অন্যান্য খরচ' : 'Personal Other Cost'}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-zinc-900 dark:text-zinc-100">
                        {formatCardMoney(individualOtherCost, mess.currency)}
                      </span>
                    </div>

                    {/* Row 4: Shared Other Cost */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        {isBn ? 'যৌথ অন্যান্য খরচ' : 'Shared Other Cost'}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-zinc-900 dark:text-zinc-100">
                        {formatCardMoney(sharedOtherCost, mess.currency)}
                      </span>
                    </div>

                    {/* Optional Carry-Forward from previous month */}
                    {hasCarry && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-zinc-500 dark:text-zinc-400">
                          {isBn ? 'আগের মাসের ব্যালেন্স' : 'Previous Month'}
                        </span>
                        <span
                          className={`font-mono tabular-nums font-bold ${
                            row.carryForward > 0
                              ? 'text-emerald-600 dark:text-[#34D399]'
                              : 'text-[#E11D48] dark:text-[#FF5A5F]'
                          }`}
                        >
                          {row.carryForward > 0 ? '+' : ''}
                          {formatCardMoney(row.carryForward, mess.currency)}
                        </span>
                      </div>
                    )}

                    {/* Divider & Total Cost */}
                    <div className="pt-2.5 mt-0.5 border-t border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2">
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">
                        {isBn ? 'মোট খরচ (মিল+অন্যান্য)' : 'Total Cost (Meal+Other)'}
                      </span>
                      <span
                        className={`font-mono tabular-nums font-bold text-[14px] ${
                          isPayable
                            ? 'text-[#E11D48] dark:text-[#FF5A5F]'
                            : isReceivable
                              ? 'text-emerald-600 dark:text-[#34D399]'
                              : 'text-zinc-900 dark:text-white'
                        }`}
                      >
                        {formatCardMoney(row.totalCost, mess.currency)}
                      </span>
                    </div>
                  </div>

                  {/* One-click WhatsApp Due Reminder for payable members */}
                  {isPayable && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-500/25 text-emerald-600 dark:text-emerald-300 text-xs font-semibold transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {isBn ? 'WhatsApp তাগাদা পাঠান' : 'Send WhatsApp Reminder'}
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Recent Activity Feed */}
      <section className="glass-card rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">{t.recentActivityTitle}</h2>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="text-xs font-medium text-[#60A5FA] hover:text-blue-300 transition-colors cursor-pointer"
          >
            {t.navReports}
          </button>
        </div>

        {recentItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">{t.noDataYet}</div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {recentItems.map((item) => (
              <div
                key={item.id}
                className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      item.tone === 'deposit'
                        ? 'bg-[#10B981]/15 text-emerald-400'
                        : item.tone === 'pending'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-[#FF5A5F]/15 text-[#FF7A7E]'
                    }`}
                  >
                    {item.tone === 'deposit' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : item.tone === 'pending' ? (
                      <Clock3 className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm text-zinc-100 truncate">{item.title}</div>
                    <div className="text-xs text-zinc-500 truncate mt-0.5">
                      {item.date} · {item.meta}
                    </div>
                  </div>
                </div>
                <div
                  className={`font-mono tabular-nums text-sm font-semibold shrink-0 ${
                    item.tone === 'deposit'
                      ? 'text-emerald-400'
                      : item.tone === 'pending'
                        ? 'text-amber-300'
                        : 'text-zinc-100'
                  }`}
                >
                  {item.amountText}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
