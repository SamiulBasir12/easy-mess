import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  Flame,
  Home,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  Wifi,
  X,
  Zap,
  Receipt,
} from 'lucide-react';
import { formatMoney, getTodayISO, round2 } from '../lib/calculations';
import { formatMonthLabel, UTILITY_CATEGORY_LABELS } from '../lib/i18n';
import {
  deletePersonalCharge,
  deleteUtilityBill,
  saveMonthSetting,
  savePersonalCharge,
  saveUtilityBill,
  updateUtilityPaidMembers,
} from '../lib/messService';
import {
  Language,
  MessMember,
  MonthSetting,
  PersonalCharge,
  UtilityBill,
  UtilityCategory,
} from '../types';
import { MemberAvatar } from './MemberAvatar';

interface UtilityBillsTabProps {
  messId: string;
  currency: string;
  members: MessMember[];
  utilities: UtilityBill[];
  personalCharges: PersonalCharge[];
  monthSetting: MonthSetting | null;
  selectedMonth: string;
  currentUserUid: string;
  isAdmin: boolean;
  isMonthClosed: boolean;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const CATEGORY_ORDER: UtilityCategory[] = [
  'rent',
  'wifi',
  'gas',
  'electricity',
  'maid',
  'water',
  'trash',
  'other',
];

function CategoryIcon({ category, className = 'w-4 h-4' }: { category: UtilityCategory; className?: string }) {
  switch (category) {
    case 'rent':
      return <Home className={className} />;
    case 'wifi':
      return <Wifi className={className} />;
    case 'gas':
      return <Flame className={className} />;
    case 'electricity':
      return <Zap className={className} />;
    case 'maid':
      return <Sparkles className={className} />;
    case 'water':
      return <Droplets className={className} />;
    case 'trash':
      return <Trash2 className={className} />;
    default:
      return <Receipt className={className} />;
  }
}

function categoryAccent(category: UtilityCategory): string {
  switch (category) {
    case 'rent':
      return 'bg-[#FF5A5F]/15 text-[#FF5A5F] ring-[#FF5A5F]/25';
    case 'wifi':
      return 'bg-[#3B82F6]/15 text-[#60A5FA] ring-[#3B82F6]/25';
    case 'gas':
      return 'bg-amber-500/15 text-amber-400 ring-amber-500/25';
    case 'electricity':
      return 'bg-yellow-500/15 text-yellow-400 ring-yellow-500/25';
    case 'maid':
      return 'bg-purple-500/15 text-purple-400 ring-purple-500/25';
    case 'water':
      return 'bg-cyan-500/15 text-cyan-400 ring-cyan-500/25';
    case 'trash':
      return 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/25';
    default:
      return 'bg-zinc-500/15 text-zinc-300 ring-zinc-500/25';
  }
}

export const UtilityBillsTab: React.FC<UtilityBillsTabProps> = ({
  messId,
  currency,
  members,
  utilities,
  personalCharges,
  monthSetting,
  selectedMonth,
  currentUserUid,
  isAdmin,
  isMonthClosed,
  lang,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const activeMembers = useMemo(() => members.filter((m) => m.status === 'active'), [members]);

  const [sectionTab, setSectionTab] = useState<'fixed' | 'personal'>('fixed');
  const [formOpen, setFormOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<UtilityBill | null>(null);
  const [category, setCategory] = useState<UtilityCategory>('rent');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [splitCount, setSplitCount] = useState(String(Math.max(1, activeMembers.length)));
  const [dueDate, setDueDate] = useState(`${selectedMonth}-05`);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [syncingReport, setSyncingReport] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [expandedBillId, setExpandedBillId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Personal Other Charges state
  const defaultChargeDate = getTodayISO().startsWith(selectedMonth)
    ? getTodayISO()
    : `${selectedMonth}-01`;
  const [pFormOpen, setPFormOpen] = useState(false);
  const [editingCharge, setEditingCharge] = useState<PersonalCharge | null>(null);
  const [pMemberUid, setPMemberUid] = useState(activeMembers[0]?.uid || currentUserUid);
  const [pTitle, setPTitle] = useState('');
  const [pAmount, setPAmount] = useState('');
  const [pDate, setPDate] = useState(defaultChargeDate);
  const [pNote, setPNote] = useState('');
  const [pSaving, setPSaving] = useState(false);
  const [pConfirmDeleteId, setPConfirmDeleteId] = useState<string | null>(null);

  const sortedPersonal = useMemo(
    () =>
      [...personalCharges].sort(
        (a, b) => b.date.localeCompare(a.date) || a.memberName.localeCompare(b.memberName),
      ),
    [personalCharges],
  );
  const totalPersonalAmount = useMemo(
    () => round2(sortedPersonal.reduce((s, c) => s + Number(c.amount || 0), 0)),
    [sortedPersonal],
  );
  const myPersonalAmount = useMemo(
    () =>
      round2(
        sortedPersonal
          .filter((c) => c.memberUid === currentUserUid)
          .reduce((s, c) => s + Number(c.amount || 0), 0),
      ),
    [sortedPersonal, currentUserUid],
  );

  const openCreateCharge = () => {
    setEditingCharge(null);
    setPMemberUid(activeMembers[0]?.uid || currentUserUid);
    setPTitle('');
    setPAmount('');
    setPDate(getTodayISO().startsWith(selectedMonth) ? getTodayISO() : `${selectedMonth}-01`);
    setPNote('');
    setPFormOpen(true);
  };

  const openEditCharge = (charge: PersonalCharge) => {
    setEditingCharge(charge);
    setPMemberUid(charge.memberUid);
    setPTitle(charge.title);
    setPAmount(String(charge.amount));
    setPDate(charge.date);
    setPNote(charge.note);
    setPFormOpen(true);
  };

  const handleSaveCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(pAmount);
    if (!Number.isFinite(num) || num <= 0) {
      onToast(isBn ? 'সঠিক টাকার পরিমাণ লিখুন।' : 'Enter a valid amount.', 'error');
      return;
    }
    const targetMember = members.find((m) => m.uid === pMemberUid) || activeMembers[0];
    if (!targetMember) return;
    setPSaving(true);
    try {
      await savePersonalCharge({
        messId,
        date: pDate.startsWith(selectedMonth) ? pDate : `${selectedMonth}-01`,
        memberUid: targetMember.uid,
        memberName: targetMember.displayName,
        title: pTitle.trim() || (isBn ? 'একক খরচ' : 'Personal Charge'),
        amount: num,
        note: pNote.trim(),
        createdBy: currentUserUid,
        existingId: editingCharge?.id,
      });
      setPFormOpen(false);
      setEditingCharge(null);
      onToast(isBn ? 'একক খরচ সংরক্ষিত হয়েছে!' : 'Personal charge saved!');
    } catch {
      onToast(isBn ? 'সেভ করা যায়নি।' : 'Failed to save charge.', 'error');
    } finally {
      setPSaving(false);
    }
  };

  const handleDeleteCharge = async (id: string) => {
    try {
      await deletePersonalCharge(messId, id);
      setPConfirmDeleteId(null);
      onToast(isBn ? 'একক খরচ মুছে ফেলা হয়েছে।' : 'Personal charge deleted.');
    } catch {
      onToast(isBn ? 'মোছা যায়নি।' : 'Failed to delete charge.', 'error');
    }
  };

  const sortedBills = useMemo(
    () => [...utilities].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title)),
    [utilities],
  );

  const stats = useMemo(() => {
    const totalBills = round2(sortedBills.reduce((s, b) => s + Number(b.amount || 0), 0));
    const perMemberTotal = round2(sortedBills.reduce((s, b) => s + Number(b.perMemberAmount || 0), 0));
    const myPaidTotal = round2(
      sortedBills
        .filter((b) => b.paidMemberUids.includes(currentUserUid))
        .reduce((s, b) => s + Number(b.perMemberAmount || 0), 0),
    );
    const myDueTotal = round2(Math.max(0, perMemberTotal - myPaidTotal));
    return { totalBills, perMemberTotal, myPaidTotal, myDueTotal };
  }, [sortedBills, currentUserUid]);

  const syncedFixedCost = monthSetting?.fixedCostPerMember ?? 0;
  const isOutOfSync = Math.abs(syncedFixedCost - stats.perMemberTotal) > 0.01;

  const openCreateForm = () => {
    setEditingBill(null);
    setCategory('rent');
    setTitle('');
    setAmount('');
    setSplitCount(String(Math.max(1, activeMembers.length)));
    setDueDate(`${selectedMonth}-05`);
    setNote('');
    setFormOpen(true);
  };

  const openEditForm = (bill: UtilityBill) => {
    setEditingBill(bill);
    setCategory(bill.category);
    setTitle(bill.title);
    setAmount(String(bill.amount));
    setSplitCount(String(bill.splitCount));
    setDueDate(bill.dueDate);
    setNote(bill.note);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    const numSplit = Math.max(1, Math.round(Number(splitCount) || activeMembers.length || 1));
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      onToast(isBn ? 'সঠিক টাকার পরিমাণ লিখুন।' : 'Enter a valid amount.', 'error');
      return;
    }
    const finalTitle = title.trim() || UTILITY_CATEGORY_LABELS[category][lang];
    setSaving(true);
    try {
      await saveUtilityBill({
        messId,
        month: selectedMonth,
        category,
        title: finalTitle,
        amount: numAmount,
        splitCount: numSplit,
        dueDate,
        note,
        createdBy: currentUserUid,
        existingId: editingBill?.id,
        paidMemberUids: editingBill?.paidMemberUids || [],
      });
      setFormOpen(false);
      setEditingBill(null);
      onToast(isBn ? 'ইউটিলিটি বিল সংরক্ষিত হয়েছে!' : 'Utility bill saved!');
    } catch {
      onToast(isBn ? 'বিল সেভ করা যায়নি।' : 'Failed to save bill.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMemberPaid = async (bill: UtilityBill, memberUid: string) => {
    if (!isAdmin) return;
    const key = `${bill.id}_${memberUid}`;
    setTogglingKey(key);
    try {
      const exists = bill.paidMemberUids.includes(memberUid);
      const next = exists
        ? bill.paidMemberUids.filter((id) => id !== memberUid)
        : [...bill.paidMemberUids, memberUid];
      await updateUtilityPaidMembers(messId, bill.id, next);
      onToast(
        exists
          ? isBn
            ? 'অপরিশোধিত হিসেবে চিহ্নিত।'
            : 'Marked as unpaid.'
          : isBn
            ? 'পরিশোধিত হিসেবে চিহ্নিত!'
            : 'Marked as paid!',
      );
    } catch {
      onToast(isBn ? 'আপডেট করা যায়নি।' : 'Failed to update payment status.', 'error');
    } finally {
      setTogglingKey(null);
    }
  };

  const handleDelete = async (billId: string) => {
    try {
      await deleteUtilityBill(messId, billId);
      setConfirmDeleteId(null);
      onToast(isBn ? 'বিল মুছে ফেলা হয়েছে।' : 'Utility bill deleted.');
    } catch {
      onToast(isBn ? 'বিল মোছা যায়নি।' : 'Failed to delete bill.', 'error');
    }
  };

  const handleSyncToMonthlyReport = async () => {
    if (!isAdmin) return;
    setSyncingReport(true);
    try {
      await saveMonthSetting({
        messId,
        month: selectedMonth,
        status: monthSetting?.status || 'open',
        fixedCostPerMember: stats.perMemberTotal,
        note: monthSetting?.note || '',
        updatedBy: currentUserUid,
        carryForwardBalances: monthSetting?.carryForwardBalances,
      });
      onToast(
        isBn
          ? 'ফিক্সড খরচ মাসিক রিপোর্টে সিঙ্ক হয়েছে!'
          : 'Fixed cost synced to monthly report!',
      );
    } catch {
      onToast(isBn ? 'রিপোর্টে সিঙ্ক করা যায়নি।' : 'Failed to sync fixed cost.', 'error');
    } finally {
      setSyncingReport(false);
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight theme-title text-zinc-900 dark:text-white">
            {isBn ? 'ফিক্সড ও ইউটিলিটি বিল' : 'Utility & Fixed Bills'}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {isBn
              ? `${formatMonthLabel(selectedMonth, lang)} মাসের বাসা ভাড়া, ওয়াইফাই, গ্যাস, বিদ্যুৎ ও বুয়ার বিল সমান ভাগে হিসাব করুন।`
              : `Split monthly rent, WiFi, gas, electricity & maid bills equally for ${formatMonthLabel(selectedMonth, lang)}.`}
          </p>
        </div>

        {isAdmin && sectionTab === 'fixed' && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {sortedBills.length > 0 && isOutOfSync && (
              <button
                type="button"
                onClick={handleSyncToMonthlyReport}
                disabled={syncingReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#10B981]/15 hover:bg-[#10B981]/25 text-emerald-600 dark:text-emerald-300 border border-[#10B981]/30 transition-colors cursor-pointer disabled:opacity-50"
              >
                {syncingReport ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                {isBn ? 'মাসিক রিপোর্টে সিঙ্ক' : 'Sync to Report'}
              </button>
            )}
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] hover:opacity-95 text-white shadow-lg shadow-[#FF5A5F]/20 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {isBn ? 'নতুন বিল যোগ করুন' : 'Add Fixed Bill'}
            </button>
          </div>
        )}

        {isAdmin && sectionTab === 'personal' && (
          <button
            type="button"
            onClick={openCreateCharge}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] hover:opacity-95 text-white shadow-lg shadow-[#FF5A5F]/20 transition cursor-pointer shrink-0 self-start"
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'একক খরচ যোগ করুন' : 'Add Personal Charge'}
          </button>
        )}
      </div>

      {/* Segmented Switcher: Fixed Bills | Personal Other Cost */}
      <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-black/[0.04] dark:bg-[#14151C] border border-black/[0.06] dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => setSectionTab('fixed')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
            sectionTab === 'fixed'
              ? 'bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-md shadow-[#FF5A5F]/20'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          <Receipt className="w-3.5 h-3.5" />
          {isBn ? `ফিক্সড বিল (${sortedBills.length})` : `Fixed Bills (${sortedBills.length})`}
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('personal')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
            sectionTab === 'personal'
              ? 'bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-md shadow-[#FF5A5F]/20'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          <UserRound className="w-3.5 h-3.5" />
          {isBn ? `একক খরচ (${sortedPersonal.length})` : `Personal Costs (${sortedPersonal.length})`}
        </button>
      </div>

      {sectionTab === 'personal' ? (
        <div className="space-y-5">
          {/* Personal Charges Summary KPIs */}
          <section className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white/90 dark:bg-[#11131A]/90 border border-black/[0.06] dark:border-white/[0.08] p-4 shadow-sm">
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                {isBn ? 'মোট একক অন্যান্য খরচ' : 'Total Personal Charges'}
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-zinc-900 dark:text-white">
                {formatMoney(totalPersonalAmount, currency)}
              </div>
            </div>
            <div className="rounded-2xl bg-white/90 dark:bg-[#11131A]/90 border border-black/[0.06] dark:border-white/[0.08] p-4 shadow-sm">
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                {isBn ? 'আমার একক খরচ' : 'My Personal Charges'}
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#FF5A5F]">
                {formatMoney(myPersonalAmount, currency)}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white/90 dark:bg-[#11131A]/90 border border-black/[0.06] dark:border-white/[0.08] p-4 shadow-sm">
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                {isBn ? 'এন্ট্রি সংখ্যা' : 'Entries'}
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#3B82F6]">
                {sortedPersonal.length}
              </div>
            </div>
          </section>

          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {isBn
              ? 'কোনো সদস্যের ব্যক্তিগত অতিরিক্ত খরচ (যেমন: জরিমানা, ভাঙচুর, আলাদা পানির জার বা সিঙ্গেল খরচ) যোগ করলে তা সাথে সাথে তাঁর ব্যালেন্স কার্ডের “একক অন্যান্য খরচ” ঘরে যুক্ত হবে।'
              : 'Individual extra charges appear live under "Personal Other Cost" on that member’s balance card and deduct from their monthly balance.'}
          </p>

          {pFormOpen && isAdmin && (
            <form
              onSubmit={handleSaveCharge}
              className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 border border-[#FF5A5F]/25 animate-enter"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                  {editingCharge
                    ? isBn ? 'একক খরচ এডিট করুন' : 'Edit Personal Charge'
                    : isBn ? 'নতুন একক খরচ যোগ করুন' : 'Add Personal Charge'}
                </h2>
                <button
                  type="button"
                  onClick={() => setPFormOpen(false)}
                  className="p-1.5 rounded-xl text-zinc-500 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {isBn ? 'সদস্য নির্বাচন' : 'Member'}
                  </label>
                  <select
                    value={pMemberUid}
                    onChange={(e) => setPMemberUid(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#0D0F16] border border-white/10 text-sm text-white focus:border-[#FF5A5F] focus:outline-none"
                  >
                    {activeMembers.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {isBn ? 'খরচের বিবরণ' : 'Title'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    placeholder={isBn ? 'যেমন: জরিমানা / আলাদা খরচ' : 'e.g., Late fee / Water jar'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {isBn ? `টাকার পরিমাণ (${currency})` : `Amount (${currency})`}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="500000"
                    required
                    value={pAmount}
                    onChange={(e) => setPAmount(e.target.value)}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm font-mono text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {isBn ? 'তারিখ' : 'Date'}
                  </label>
                  <input
                    type="date"
                    min={`${selectedMonth}-01`}
                    max={`${selectedMonth}-31`}
                    value={pDate}
                    onChange={(e) => setPDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
                  />
                </div>
              </div>

              <input
                type="text"
                maxLength={200}
                value={pNote}
                onChange={(e) => setPNote(e.target.value)}
                placeholder={isBn ? 'অতিরিক্ত নোট (ঐচ্ছিক)' : 'Optional note...'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPFormOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:bg-white/10 cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={pSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white cursor-pointer disabled:opacity-60"
                >
                  {pSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingCharge ? (isBn ? 'আপডেট' : 'Update') : isBn ? 'সেভ করুন' : 'Save Charge'}
                </button>
              </div>
            </form>
          )}

          {sortedPersonal.length === 0 ? (
            <div className="glass-card rounded-3xl p-10 text-center space-y-2">
              <UserRound className="w-8 h-8 text-zinc-500 mx-auto" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                {isBn ? 'এই মাসে কোনো একক অন্যান্য খরচ নেই' : 'No personal charges logged this month'}
              </p>
            </div>
          ) : (
            <div className="glass-card rounded-3xl overflow-hidden">
              <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {sortedPersonal.map((charge) => {
                  const member = members.find((m) => m.uid === charge.memberUid);
                  return (
                    <div
                      key={charge.id}
                      className="px-4 sm:px-6 py-4 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <MemberAvatar
                          name={charge.memberName}
                          seed={charge.memberUid}
                          photoURL={member?.photoURL}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                            {charge.title}
                          </div>
                          <div className="text-xs text-zinc-500 truncate mt-0.5">
                            {charge.memberName} · {charge.date}
                            {charge.note ? ` · ${charge.note}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums font-bold text-sm text-[#FF5A5F]">
                          {formatMoney(charge.amount, currency)}
                        </span>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditCharge(charge)}
                              aria-label="Edit charge"
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {pConfirmDeleteId === charge.id ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteCharge(charge.id)}
                                className="px-2 py-1 rounded-lg bg-[#FF5A5F] text-white text-[10.5px] font-semibold cursor-pointer"
                              >
                                {isBn ? 'মুছুন' : 'Delete'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPConfirmDeleteId(charge.id)}
                                aria-label="Delete charge"
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
      <>
      {/* Compact 4-Card KPI Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <div className="relative overflow-hidden rounded-2xl bg-white/90 dark:bg-[#11131A]/90 border border-black/[0.06] dark:border-white/[0.08] p-3.5 sm:p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {isBn ? 'মোট ফিক্সড বিল' : 'Total Fixed Bills'}
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#3B82F6]/12 text-[#3B82F6] flex items-center justify-center shrink-0">
              <Receipt className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-[19px] sm:text-[22px] font-bold font-mono tabular-nums text-zinc-900 dark:text-white leading-none truncate">
            {formatMoney(stats.totalBills, currency)}
          </div>
          <div className="text-[10.5px] text-zinc-500 dark:text-zinc-400 mt-2 truncate">
            {sortedBills.length} {isBn ? 'টি বিল যোগ করা' : 'bill items'}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-white/90 dark:bg-[#11131A]/90 border border-black/[0.06] dark:border-white/[0.08] p-3.5 sm:p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {isBn ? 'জনপ্রতি ভাগ' : 'Per Member'}
            </span>
            <div className="w-7 h-7 rounded-xl bg-purple-500/12 text-purple-400 flex items-center justify-center shrink-0">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-[19px] sm:text-[22px] font-bold font-mono tabular-nums text-zinc-900 dark:text-white leading-none truncate">
            {formatMoney(stats.perMemberTotal, currency)}
          </div>
          <div className="text-[10.5px] text-zinc-500 dark:text-zinc-400 mt-2 truncate">
            {activeMembers.length} {isBn ? 'জন সক্রিয় সদস্য' : 'active members'}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-white/90 dark:bg-[#11131A]/90 border border-black/[0.06] dark:border-white/[0.08] p-3.5 sm:p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {isBn ? 'আমার পরিশোধিত' : 'My Paid'}
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#10B981]/12 text-[#10B981] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-[19px] sm:text-[22px] font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 leading-none truncate">
            {formatMoney(stats.myPaidTotal, currency)}
          </div>
          <div className="text-[10.5px] text-zinc-500 dark:text-zinc-400 mt-2 truncate">
            {isBn ? 'অ্যাডমিন অনুমোদিত' : 'Marked by admin'}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-white/90 dark:bg-[#11131A]/90 border border-black/[0.06] dark:border-white/[0.08] p-3.5 sm:p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {isBn ? 'আমার বাকি' : 'My Remaining'}
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#FF5A5F]/12 text-[#FF5A5F] flex items-center justify-center shrink-0">
              <Flame className="w-3.5 h-3.5" />
            </div>
          </div>
          <div
            className={`text-[19px] sm:text-[22px] font-bold font-mono tabular-nums leading-none truncate ${
              stats.myDueTotal > 0 ? 'text-[#FF5A5F]' : 'text-emerald-500'
            }`}
          >
            {formatMoney(stats.myDueTotal, currency)}
          </div>
          <div className="text-[10.5px] text-zinc-500 dark:text-zinc-400 mt-2 truncate">
            {stats.myDueTotal === 0
              ? isBn
                ? 'সব পরিশোধিত'
                : 'All settled'
              : isBn
                ? 'পরিশোধ বাকি আছে'
                : 'Payment due'}
          </div>
        </div>
      </section>

      {/* Sync status notice */}
      {isAdmin && sortedBills.length > 0 && (
        <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.03] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span className="text-zinc-600 dark:text-zinc-300">
            {isBn ? (
              <>
                মাসিক রিপোর্টে বর্তমান ফিক্সড খরচ:{' '}
                <strong className="font-mono text-zinc-900 dark:text-white">
                  {formatMoney(syncedFixedCost, currency)}
                </strong>{' '}
                / সদস্য। এটি মিল রেটের হিসাবকে প্রভাবিত করে না।
              </>
            ) : (
              <>
                Monthly Report fixed cost:{' '}
                <strong className="font-mono text-zinc-900 dark:text-white">
                  {formatMoney(syncedFixedCost, currency)}
                </strong>{' '}
                / member. Does not alter your meal rate calculation.
              </>
            )}
          </span>
          {!isOutOfSync ? (
            <span className="inline-flex items-center gap-1 text-emerald-500 font-medium shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isBn ? 'সিঙ্কড' : 'Synced'}
            </span>
          ) : (
            <span className="text-amber-500 font-medium shrink-0">
              {isBn ? 'রিপোর্টে আপডেট বাকি' : 'Needs sync'}
            </span>
          )}
        </div>
      )}

      {/* Add / Edit Bill Form */}
      {formOpen && isAdmin && (
        <form
          onSubmit={handleSubmit}
          className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 animate-enter border border-[#FF5A5F]/25"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
              {editingBill
                ? isBn
                  ? 'ফিক্সড বিল এডিট করুন'
                  : 'Edit Fixed Bill'
                : isBn
                  ? 'নতুন ফিক্সড বিল যোগ করুন'
                  : 'Add Fixed Utility Bill'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1.5 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CATEGORY_ORDER.map((cat) => {
              const selected = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    if (!editingBill && !title.trim()) {
                      setTitle(UTILITY_CATEGORY_LABELS[cat][lang]);
                    }
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                    selected
                      ? 'bg-[#FF5A5F]/15 border-[#FF5A5F]/50 text-[#FF5A5F]'
                      : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.07] text-zinc-600 dark:text-zinc-300 hover:bg-white/[0.08]'
                  }`}
                >
                  <CategoryIcon category={cat} className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{UTILITY_CATEGORY_LABELS[cat][lang]}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                {isBn ? 'বিলের নাম' : 'Bill Title'}
              </label>
              <input
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={UTILITY_CATEGORY_LABELS[category][lang]}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                {isBn ? `মোট বিল (${currency})` : `Total Amount (${currency})`}
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                max="1000000"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm font-mono text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                {isBn ? 'কতজনের মধ্যে ভাগ?' : 'Split Between (count)'}
              </label>
              <input
                type="number"
                min="1"
                max="500"
                required
                value={splitCount}
                onChange={(e) => setSplitCount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm font-mono text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                {isBn ? 'শেষ তারিখ' : 'Due Date'}
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                {isBn ? 'নোট (ঐচ্ছিক)' : 'Note (optional)'}
              </label>
              <input
                type="text"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isBn ? 'যেমন: মালিককে ৫ তারিখের মধ্যে দিতে হবে' : 'e.g., Pay landlord by the 5th'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
              />
            </div>
          </div>

          {Number(amount) > 0 && Number(splitCount) > 0 && (
            <div className="rounded-xl bg-[#10B981]/10 border border-[#10B981]/25 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
              <span>{isBn ? 'প্রতি সদস্যের ভাগ (অটো হিসাব)' : 'Auto split per member'}</span>
              <span className="font-mono font-bold text-sm">
                {formatMoney(round2(Number(amount) / Math.max(1, Math.round(Number(splitCount)))), currency)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-md cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingBill ? (isBn ? 'আপডেট করুন' : 'Update Bill') : isBn ? 'বিল সেভ করুন' : 'Save Bill'}
            </button>
          </div>
        </form>
      )}

      {/* Bills List */}
      {sortedBills.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FF5A5F]/12 text-[#FF5A5F] flex items-center justify-center mx-auto">
            <Receipt className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
            {isBn ? 'এই মাসে এখনো কোনো ফিক্সড বিল নেই' : 'No fixed utility bills for this month'}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
            {isAdmin
              ? isBn
                ? 'বাসা ভাড়া, ওয়াইফাই, গ্যাস, বিদ্যুৎ বা বুয়ার বিল যোগ করলে অটোমেটিক সবার মাঝে সমান ভাগ হয়ে যাবে।'
                : 'Add rent, WiFi, gas, electricity, or maid bills to automatically split them equally across members.'
              : isBn
                ? 'অ্যাডমিন বা ম্যানেজার ফিক্সড বিল যোগ করলে এখানে সবার ভাগ ও পরিশোধের অবস্থা দেখা যাবে।'
                : 'Once an admin or manager adds fixed bills, everyone’s share and payment status will appear here.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white cursor-pointer mt-2"
            >
              <Plus className="w-4 h-4" />
              {isBn ? 'প্রথম বিল যোগ করুন' : 'Add First Bill'}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {sortedBills.map((bill) => {
            const paidCount = activeMembers.filter((m) => bill.paidMemberUids.includes(m.uid)).length;
            const totalMembers = activeMembers.length || bill.splitCount;
            const pct = totalMembers > 0 ? Math.min(100, Math.round((paidCount / totalMembers) * 100)) : 0;
            const iPaid = bill.paidMemberUids.includes(currentUserUid);
            const isExpanded = expandedBillId === bill.id;

            return (
              <div
                key={bill.id}
                className="glass-card rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5 transition-all"
              >
                {/* Card Top */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl ring-1 flex items-center justify-center shrink-0 ${categoryAccent(bill.category)}`}
                    >
                      <CategoryIcon category={bill.category} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white truncate">
                        {bill.title}
                      </h3>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{UTILITY_CATEGORY_LABELS[bill.category][lang]}</span>
                        <span>·</span>
                        <span className="tabular-nums">
                          {isBn ? 'শেষ তারিখ' : 'Due'}: {bill.dueDate}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-zinc-900 dark:text-white leading-tight">
                      {formatMoney(bill.amount, currency)}
                    </div>
                    <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                      {formatMoney(bill.perMemberAmount, currency)} / {isBn ? 'জন' : 'person'}
                    </div>
                  </div>
                </div>

                {bill.note && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 bg-black/[0.03] dark:bg-white/[0.03] rounded-xl px-3 py-2">
                    {bill.note}
                  </p>
                )}

                {/* Progress Bar */}
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1.5">
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {isBn
                        ? `পরিশোধ করেছেন: ${paidCount} / ${totalMembers} জন`
                        : `Paid: ${paidCount} / ${totalMembers} members`}
                    </span>
                    <span
                      className={`font-semibold ${
                        iPaid ? 'text-emerald-500' : 'text-[#FF5A5F]'
                      }`}
                    >
                      {iPaid
                        ? isBn
                          ? 'আপনি পরিশোধ করেছেন'
                          : 'You paid'
                        : isBn
                          ? 'আপনার বাকি'
                          : 'Unpaid'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-emerald-400 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Member checklist toggle + Admin Actions */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-black/[0.05] dark:border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setExpandedBillId(isExpanded ? null : bill.id)}
                    className="text-xs font-medium text-[#3B82F6] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    {isExpanded
                      ? isBn
                        ? 'তালিকা লুকান'
                        : 'Hide checklist'
                      : isBn
                        ? 'সদস্যদের পেমেন্ট তালিকা'
                        : 'Member payment status'}
                  </button>

                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(bill)}
                        aria-label="Edit bill"
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteId === bill.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(bill.id)}
                            className="px-2 py-1 rounded-lg bg-[#FF5A5F] text-white text-[10.5px] font-semibold cursor-pointer"
                          >
                            {isBn ? 'মুছুন' : 'Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-white/10 text-zinc-400 text-[10.5px] cursor-pointer"
                          >
                            {isBn ? 'না' : 'No'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(bill.id)}
                          aria-label="Delete bill"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Expanded Member Paid Checklist */}
                {isExpanded && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {activeMembers.map((member) => {
                      const paid = bill.paidMemberUids.includes(member.uid);
                      const busy = togglingKey === `${bill.id}_${member.uid}`;
                      return (
                        <button
                          key={member.uid}
                          type="button"
                          disabled={!isAdmin || busy}
                          onClick={() => handleToggleMemberPaid(bill, member.uid)}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition ${
                            paid
                              ? 'bg-[#10B981]/10 border-[#10B981]/30'
                              : 'bg-black/[0.025] dark:bg-white/[0.03] border-black/[0.06] dark:border-white/[0.07]'
                          } ${isAdmin ? 'cursor-pointer hover:opacity-90' : 'cursor-default'}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <MemberAvatar
                              name={member.displayName}
                              seed={member.uid}
                              photoURL={member.photoURL}
                              size="sm"
                            />
                            <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {member.displayName}
                            </span>
                          </div>
                          {busy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-400 shrink-0" />
                          ) : (
                            <span
                              className={`text-[10.5px] font-semibold shrink-0 ${
                                paid ? 'text-emerald-500' : 'text-[#FF5A5F]'
                              }`}
                            >
                              {paid
                                ? isBn
                                  ? 'পরিশোধিত'
                                  : 'Paid'
                                : isBn
                                  ? 'বাকি'
                                  : 'Due'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {!isAdmin && (
                      <p className="sm:col-span-2 text-[11px] text-zinc-500 mt-1">
                        {isBn
                          ? 'পেমেন্ট পরিশোধ করলে অ্যাডমিন/ম্যানেজার এখান থেকে Paid চিহ্নিত করে দেবেন।'
                          : 'An admin or manager marks your payment as paid once received.'}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isMonthClosed && (
        <p className="text-xs text-amber-500 text-center">
          {isBn
            ? 'এই মাসটি ক্লোজ করা আছে, তবে প্রয়োজনে অ্যাডমিন ইউটিলিটি বিলের তালিকা দেখতে ও পরিচালনা করতে পারবেন।'
            : 'This month is marked closed; admins can still manage utility bill payment checklists.'}
        </p>
      )}
      </>
      )}
    </div>
  );
};
