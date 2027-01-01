import React, { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  ArrowLeftRight,
  CalendarDays,
  Download,
  History,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Trash2,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { db, handleFirestoreError } from '../lib/firebase';
import { exportActivityLogsCsv } from '../lib/exportUtils';
import { formatMonthLabel } from '../lib/i18n';
import {
  ActivityActionType,
  ActivityEntityType,
  ActivityLogEntry,
  Language,
  MessDoc,
  MessMember,
  OperationType,
} from '../types';
import { MemberAvatar } from './MemberAvatar';

interface ActivityLogTabProps {
  mess: MessDoc;
  members: MessMember[];
  selectedMonth: string;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

type CategoryFilter = 'all' | 'meal' | 'expense' | 'deposit' | 'other';

function toDateObj(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate();
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val && typeof (val as { seconds: number }).seconds === 'number') {
    return new Date((val as { seconds: number }).seconds * 1000);
  }
  return null;
}

function getDateKey(d: Date | null): string {
  if (!d) return 'recent';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDateHeading(dateKey: string, isBn: boolean): string {
  if (dateKey === 'recent') return isBn ? 'সাম্প্রতিক' : 'Recent';
  const now = new Date();
  const todayKey = getDateKey(now);
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const yestKey = getDateKey(yest);
  if (dateKey === todayKey) return isBn ? 'আজ' : 'Today';
  if (dateKey === yestKey) return isBn ? 'গতকাল' : 'Yesterday';
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const parsed = new Date(y, m - 1, d);
  return parsed.toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatTime(d: Date | null, isBn: boolean): string {
  if (!d) return '';
  return d.toLocaleTimeString(isBn ? 'bn-BD' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export const ActivityLogTab: React.FC<ActivityLogTabProps> = ({
  mess,
  members,
  selectedMonth,
  lang,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [scopeMode, setScopeMode] = useState<'all' | 'month'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const path = `messes/${mess.id}/activityLogs`;
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    setLoading(true);
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setLogs(
          snap.docs.map((docSnap) => ({
            id: docSnap.id,
            ...(docSnap.data() as Omit<ActivityLogEntry, 'id'>),
          })),
        );
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsubscribe;
  }, [mess.id]);

  const memberPhotoMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      if (m.photoURL) map.set(m.uid, m.photoURL);
    }
    return map;
  }, [members]);

  const scopedLogs = useMemo(
    () => (scopeMode === 'month' ? logs.filter((l) => l.month === selectedMonth) : logs),
    [logs, scopeMode, selectedMonth],
  );

  const stats = useMemo(() => {
    let meal = 0;
    let expense = 0;
    let deposit = 0;
    for (const l of scopedLogs) {
      if (l.entityType === 'meal') meal++;
      else if (l.entityType === 'expense') expense++;
      else if (l.entityType === 'deposit') deposit++;
    }
    return { total: scopedLogs.length, meal, expense, deposit };
  }, [scopedLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedLogs.filter((l) => {
      if (categoryFilter === 'meal' && l.entityType !== 'meal') return false;
      if (categoryFilter === 'expense' && l.entityType !== 'expense') return false;
      if (categoryFilter === 'deposit' && l.entityType !== 'deposit') return false;
      if (
        categoryFilter === 'other' &&
        (l.entityType === 'meal' || l.entityType === 'expense' || l.entityType === 'deposit')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        l.actorName.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.detail.toLowerCase().includes(q) ||
        l.targetName.toLowerCase().includes(q)
      );
    });
  }, [scopedLogs, categoryFilter, searchQuery]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, ActivityLogEntry[]>();
    for (const entry of filteredLogs) {
      const key = getDateKey(toDateObj(entry.createdAt));
      const existing = groups.get(key) || [];
      existing.push(entry);
      groups.set(key, existing);
    }
    return Array.from(groups.entries());
  }, [filteredLogs]);

  const getEntityMeta = (type: ActivityEntityType) => {
    switch (type) {
      case 'meal':
        return {
          label: isBn ? 'মিল' : 'Meal',
          icon: <UtensilsCrossed className="w-3.5 h-3.5" />,
          badge: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-500/20',
        };
      case 'expense':
        return {
          label: isBn ? 'খরচ' : 'Expense',
          icon: <ShoppingBasket className="w-3.5 h-3.5" />,
          badge: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/20',
        };
      case 'deposit':
        return {
          label: isBn ? 'জমা' : 'Deposit',
          icon: <Wallet className="w-3.5 h-3.5" />,
          badge: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
        };
      case 'utility':
        return {
          label: isBn ? 'ইউটিলিটি বিল' : 'Utility',
          icon: <Receipt className="w-3.5 h-3.5" />,
          badge: 'bg-purple-500/12 text-purple-600 dark:text-purple-400 border-purple-500/20',
        };
      case 'personal_charge':
        return {
          label: isBn ? 'একক খরচ' : 'Personal',
          icon: <Receipt className="w-3.5 h-3.5" />,
          badge: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/20',
        };
      case 'member':
        return {
          label: isBn ? 'সদস্য' : 'Member',
          icon: <Users className="w-3.5 h-3.5" />,
          badge: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400 border-cyan-500/20',
        };
      default:
        return {
          label: isBn ? 'মাস' : 'Month',
          icon: <CalendarDays className="w-3.5 h-3.5" />,
          badge: 'bg-zinc-500/12 text-zinc-600 dark:text-zinc-300 border-zinc-500/20',
        };
    }
  };

  const getActionMeta = (action: ActivityActionType) => {
    switch (action) {
      case 'create':
        return {
          label: isBn ? 'যোগ' : 'Added',
          dot: 'bg-emerald-500 text-white shadow-emerald-500/35',
          text: 'text-emerald-600 dark:text-emerald-400',
          icon: <Plus className="w-3 h-3" strokeWidth={2.5} />,
        };
      case 'update':
        return {
          label: isBn ? 'পরিবর্তন' : 'Edited',
          dot: 'bg-blue-500 text-white shadow-blue-500/35',
          text: 'text-blue-600 dark:text-blue-400',
          icon: <Pencil className="w-3 h-3" strokeWidth={2.4} />,
        };
      case 'delete':
        return {
          label: isBn ? 'ডিলিট' : 'Deleted',
          dot: 'bg-rose-500 text-white shadow-rose-500/35',
          text: 'text-rose-600 dark:text-rose-400',
          icon: <Trash2 className="w-3 h-3" strokeWidth={2.4} />,
        };
      default:
        return {
          label: isBn ? 'স্ট্যাটাস' : 'Status',
          dot: 'bg-amber-500 text-zinc-950 shadow-amber-500/35',
          text: 'text-amber-600 dark:text-amber-400',
          icon: <ArrowLeftRight className="w-3 h-3" strokeWidth={2.4} />,
        };
    }
  };

  const handleExport = () => {
    if (filteredLogs.length === 0) {
      onToast(isBn ? 'এক্সপোর্ট করার মতো কোনো ইতিহাস নেই।' : 'No logs to export.', 'error');
      return;
    }
    exportActivityLogsCsv(
      mess.name,
      scopeMode === 'month' ? selectedMonth : 'all-months',
      filteredLogs,
    );
    onToast(isBn ? 'ইতিহাস CSV ডাউনলোড হয়েছে!' : 'Activity log CSV downloaded!');
  };

  return (
    <div className="space-y-5 animate-enter">
      {/* Header Banner */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-teal-500/15 bg-gradient-to-br from-teal-500/[0.06] via-transparent to-blue-500/[0.04]">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-center shadow-lg shadow-teal-500/25 shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-white tracking-tight">
              {isBn ? 'হিসাব পরিবর্তনের ইতিহাস' : 'Activity & Audit Log'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              {isBn
                ? 'কে কখন কোন মিল, খরচ বা জমা যোগ, পরিবর্তন বা ডিলিট করেছে তার স্থায়ী ও নিরাপদ রেকর্ড।'
                : 'A permanent, tamper-proof record of who added, edited, or deleted mess entries.'}
            </p>
            <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{isBn ? 'কেউ এই ইতিহাস এডিট বা মুছে ফেলতে পারবে না' : 'Read-only · Cannot be edited or deleted'}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={filteredLogs.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.14] border border-black/[0.08] dark:border-white/[0.1] text-zinc-800 dark:text-white text-xs font-semibold transition-colors whitespace-nowrap self-start sm:self-center cursor-pointer disabled:opacity-45"
        >
          <Download className="w-3.5 h-3.5" />
          {isBn ? 'CSV ডাউনলোড' : 'Export CSV'}
        </button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            label: isBn ? 'মোট রেকর্ড' : 'Total Events',
            value: stats.total,
            icon: <History className="w-4 h-4 text-teal-500" />,
            tint: 'from-teal-500/10 to-transparent',
          },
          {
            label: isBn ? 'মিল আপডেট' : 'Meal Updates',
            value: stats.meal,
            icon: <UtensilsCrossed className="w-4 h-4 text-blue-500" />,
            tint: 'from-blue-500/10 to-transparent',
          },
          {
            label: isBn ? 'খরচ এন্ট্রি' : 'Expense Logs',
            value: stats.expense,
            icon: <ShoppingBasket className="w-4 h-4 text-rose-500" />,
            tint: 'from-rose-500/10 to-transparent',
          },
          {
            label: isBn ? 'জমা এন্ট্রি' : 'Deposit Logs',
            value: stats.deposit,
            icon: <Wallet className="w-4 h-4 text-emerald-500" />,
            tint: 'from-emerald-500/10 to-transparent',
          },
        ].map((card) => (
          <div
            key={card.label}
            className={`glass-card rounded-2xl p-4 bg-gradient-to-br ${card.tint}`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11.5px] font-medium text-zinc-500 dark:text-zinc-400">
                {card.label}
              </span>
              {card.icon}
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-zinc-900 dark:text-white">
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filter & Search Bar */}
      <div className="glass-card rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isBn ? 'নাম, মিল, খরচ বা তারিখ দিয়ে খুঁজুন...' : 'Search by member, item, or detail...'
              }
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-black/[0.035] dark:bg-black/30 border border-black/[0.07] dark:border-white/[0.08] focus:border-[#0F766E] dark:focus:border-teal-400 focus:outline-none text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Scope Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-black/[0.04] dark:bg-black/30 border border-black/[0.06] dark:border-white/[0.06] self-start">
            <button
              type="button"
              onClick={() => setScopeMode('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                scopeMode === 'all'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {isBn ? 'সাম্প্রতিক সব' : 'All Recent'}
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                scopeMode === 'month'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {formatMonthLabel(selectedMonth, lang)}
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { id: 'all', label: isBn ? 'সব কার্যক্রম' : 'All Activity' },
            { id: 'meal', label: isBn ? 'মিল' : 'Meals' },
            { id: 'expense', label: isBn ? 'বাজার খরচ' : 'Expenses' },
            { id: 'deposit', label: isBn ? 'জমা' : 'Deposits' },
            { id: 'other', label: isBn ? 'বিল ও অন্যান্য' : 'Bills & Other' },
          ] as const).map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                  active
                    ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 border-transparent shadow-sm'
                    : 'bg-black/[0.025] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-black/[0.06] dark:border-white/[0.06] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Timeline Content */}
      {loading ? (
        <div className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center gap-3 text-zinc-400">
          <Loader2 className="w-6 h-6 animate-spin text-teal-500" />
          <p className="text-xs">{isBn ? 'ইতিহাস লোড হচ্ছে...' : 'Loading activity timeline...'}</p>
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 sm:p-14 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] text-zinc-400 flex items-center justify-center mx-auto mb-3">
            <History className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            {isBn ? 'এখনো কোনো পরিবর্তনের ইতিহাস নেই' : 'No activity recorded yet'}
          </h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto leading-relaxed">
            {isBn
              ? 'এখন থেকে কেউ নতুন মিল, খরচ, জমা বা বিল যোগ, এডিট কিংবা ডিলিট করলে তা স্বয়ংক্রিয়ভাবে এখানে সময়সহ দেখা যাবে।'
              : 'Whenever someone adds, edits, or deletes a meal, expense, deposit, or bill, it will automatically appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map(([dateKey, entries]) => (
            <section key={dateKey} className="space-y-3">
              <div className="flex items-center gap-3 px-1">
                <span className="text-xs font-bold tracking-wide text-zinc-700 dark:text-zinc-200">
                  {formatDateHeading(dateKey, isBn)}
                </span>
                <span className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.08]" />
                <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                  {entries.length}
                </span>
              </div>

              <div className="relative pl-6 sm:pl-7 space-y-3 before:content-[''] before:absolute before:left-[10px] sm:before:left-[11px] before:top-3 before:bottom-3 before:w-[2px] before:bg-gradient-to-b before:from-teal-500/40 before:via-zinc-300/60 dark:before:via-white/10 before:to-transparent">
                {entries.map((entry) => {
                  const dateObj = toDateObj(entry.createdAt);
                  const entity = getEntityMeta(entry.entityType);
                  const action = getActionMeta(entry.action);

                  return (
                    <div key={entry.id} className="relative group">
                      {/* Action Timeline Node */}
                      <span
                        className={`absolute -left-[23px] sm:-left-[25px] top-4 w-5 h-5 rounded-full flex items-center justify-center ring-4 ring-white dark:ring-[#0B0C10] shadow-md ${action.dot}`}
                      >
                        {action.icon}
                      </span>

                      <div className="glass-card rounded-2xl p-4 sm:p-4.5 border border-black/[0.06] dark:border-white/[0.07] hover:border-teal-500/30 transition-all">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                          <div className="flex items-start gap-3 min-w-0">
                            <MemberAvatar
                              name={entry.actorName}
                              seed={entry.actorUid}
                              photoURL={memberPhotoMap.get(entry.actorUid)}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                                  {entry.actorName}
                                </span>
                                <span className={`text-[11px] font-semibold ${action.text}`}>
                                  · {action.label}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10.5px] font-medium ${entity.badge}`}
                                >
                                  {entity.icon}
                                  {entity.label}
                                </span>
                              </div>

                              <p className="text-xs sm:text-[13px] text-zinc-700 dark:text-zinc-200 leading-relaxed break-words">
                                {entry.summary}
                              </p>

                              {entry.detail && (
                                <div className="inline-flex items-center px-2.5 py-1 rounded-lg bg-black/[0.035] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.06] text-[11px] font-mono tabular-nums text-zinc-600 dark:text-zinc-300 mt-1">
                                  {entry.detail}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0 pl-11 sm:pl-0 sm:text-right">
                            {formatTime(dateObj, isBn)}
                            <span className="block text-[10px] text-zinc-400/80">
                              {entry.month}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
