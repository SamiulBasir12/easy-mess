import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Check,
  CheckCircle2,
  ListChecks,
  Loader2,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { formatMoney, getTodayISO, round2 } from '../lib/calculations';
import { formatMonthLabel } from '../lib/i18n';
import {
  addShoppingItem,
  deleteBazarDuty,
  deleteShoppingItem,
  saveBazarDuty,
  saveExpenseEntry,
  updateBazarDutyStatus,
  updateShoppingItem,
} from '../lib/messService';
import { BazarDuty, ExpenseCategory, Language, MessMember, ShoppingItem } from '../types';
import { MemberAvatar } from './MemberAvatar';

interface BazarPlanTabProps {
  messId: string;
  currency: string;
  members: MessMember[];
  bazarDuties: BazarDuty[];
  shoppingItems: ShoppingItem[];
  selectedMonth: string;
  currentUserUid: string;
  currentUserName: string;
  isAdmin: boolean;
  isMonthClosed: boolean;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export const BazarPlanTab: React.FC<BazarPlanTabProps> = ({
  messId,
  currency,
  members,
  bazarDuties,
  shoppingItems,
  selectedMonth,
  currentUserUid,
  currentUserName,
  isAdmin,
  isMonthClosed,
  lang,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const todayISO = getTodayISO();
  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'active').sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [members],
  );

  const [subTab, setSubTab] = useState<'shopping' | 'duty'>('shopping');

  // Shopping list form
  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('');
  const [itemEst, setItemEst] = useState('');
  const [addingItem, setAddingItem] = useState(false);

  // Convert-to-expense modal
  const [expenseModalItem, setExpenseModalItem] = useState<ShoppingItem | null>(null);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCat, setExpenseCat] = useState<ExpenseCategory>('groceries');
  const [loggingExpense, setLoggingExpense] = useState(false);

  // Bazar duty form
  const [dutyFormOpen, setDutyFormOpen] = useState(false);
  const [dutyDate, setDutyDate] = useState(todayISO.startsWith(selectedMonth) ? todayISO : `${selectedMonth}-01`);
  const [dutyMemberUid, setDutyMemberUid] = useState(activeMembers[0]?.uid || currentUserUid);
  const [dutyNote, setDutyNote] = useState('');
  const [savingDuty, setSavingDuty] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const sortedItems = useMemo(
    () =>
      [...shoppingItems].sort((a, b) => {
        if (a.bought !== b.bought) return a.bought ? 1 : -1;
        return a.name.localeCompare(b.name);
      }),
    [shoppingItems],
  );

  const sortedDuties = useMemo(
    () => [...bazarDuties].sort((a, b) => a.date.localeCompare(b.date)),
    [bazarDuties],
  );

  const todayDuty = useMemo(
    () => sortedDuties.find((d) => d.date === todayISO),
    [sortedDuties, todayISO],
  );

  const pendingItemsCount = sortedItems.filter((i) => !i.bought).length;
  const estTotalPending = round2(
    sortedItems.filter((i) => !i.bought).reduce((s, i) => s + Number(i.estimatedCost || 0), 0),
  );

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    setAddingItem(true);
    try {
      await addShoppingItem({
        messId,
        name: itemName,
        quantity: itemQty,
        estimatedCost: Number(itemEst) || 0,
        addedByUid: currentUserUid,
        addedByName: currentUserName,
      });
      setItemName('');
      setItemQty('');
      setItemEst('');
      onToast(isBn ? 'ফর্দে যোগ হয়েছে!' : 'Added to shopping list!');
    } catch {
      onToast(isBn ? 'যোগ করা যায়নি।' : 'Could not add item.', 'error');
    } finally {
      setAddingItem(false);
    }
  };

  const handleToggleBought = async (item: ShoppingItem) => {
    setBusyId(item.id);
    try {
      await updateShoppingItem(messId, item.id, { bought: !item.bought });
    } catch {
      onToast(isBn ? 'আপডেট হয়নি।' : 'Update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteItem = async (id: string) => {
    setBusyId(id);
    try {
      await deleteShoppingItem(messId, id);
      onToast(isBn ? 'আইটেম মুছে ফেলা হয়েছে।' : 'Item removed.');
    } catch {
      onToast(isBn ? 'মোছা যায়নি।' : 'Failed to remove item.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openConvertExpense = (item: ShoppingItem) => {
    setExpenseModalItem(item);
    setExpenseAmount(item.estimatedCost > 0 ? String(item.estimatedCost) : '');
    setExpenseCat('groceries');
  };

  const handleLogExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseModalItem) return;
    const num = Number(expenseAmount);
    if (!Number.isFinite(num) || num <= 0) {
      onToast(isBn ? 'সঠিক টাকার পরিমাণ দিন।' : 'Enter a valid amount.', 'error');
      return;
    }
    setLoggingExpense(true);
    try {
      await saveExpenseEntry({
        messId,
        date: todayISO.startsWith(selectedMonth) ? todayISO : `${selectedMonth}-01`,
        category: expenseCat,
        items: `${expenseModalItem.name}${expenseModalItem.quantity ? ` (${expenseModalItem.quantity})` : ''}`,
        amount: num,
        paidByUid: currentUserUid,
        paidByName: currentUserName,
        createdBy: currentUserUid,
      });
      await updateShoppingItem(messId, expenseModalItem.id, {
        bought: true,
        expenseLogged: true,
      });
      setExpenseModalItem(null);
      onToast(isBn ? 'বাজার খরচে যোগ হয়েছে!' : 'Logged to Bazar Expenses!');
    } catch {
      onToast(isBn ? 'খরচে যোগ করা যায়নি।' : 'Failed to log expense.', 'error');
    } finally {
      setLoggingExpense(false);
    }
  };

  const handleAddDuty = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = activeMembers.find((m) => m.uid === dutyMemberUid) || activeMembers[0];
    if (!target) return;
    setSavingDuty(true);
    try {
      await saveBazarDuty({
        messId,
        date: dutyDate,
        memberUid: target.uid,
        memberName: target.displayName,
        note: dutyNote,
        createdBy: currentUserUid,
      });
      setDutyNote('');
      setDutyFormOpen(false);
      onToast(isBn ? 'বাজারের রুটিন সেট হয়েছে!' : 'Bazar duty assigned!');
    } catch {
      onToast(isBn ? 'সেট করা যায়নি।' : 'Failed to save duty.', 'error');
    } finally {
      setSavingDuty(false);
    }
  };

  const handleToggleDuty = async (duty: BazarDuty) => {
    setBusyId(duty.id);
    try {
      await updateBazarDutyStatus(messId, duty.id, duty.status === 'done' ? 'pending' : 'done');
      onToast(
        duty.status === 'done'
          ? isBn
            ? 'অপেক্ষমাণ হিসেবে চিহ্নিত।'
            : 'Marked pending.'
          : isBn
            ? 'বাজার সম্পন্ন হিসেবে চিহ্নিত!'
            : 'Marked done!',
      );
    } catch {
      onToast(isBn ? 'আপডেট হয়নি।' : 'Failed to update duty.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteDuty = async (id: string) => {
    setBusyId(id);
    try {
      await deleteBazarDuty(messId, id);
      onToast(isBn ? 'ডিউটি মুছে ফেলা হয়েছে।' : 'Duty removed.');
    } catch {
      onToast(isBn ? 'মোছা যায়নি।' : 'Delete failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight theme-title text-zinc-900 dark:text-white">
            {isBn ? 'বাজারের ফর্দ ও রুটিন' : 'Shopping List & Duty'}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {isBn
              ? 'কী কী লাগবে ফর্দে লিখুন, কিনে টিক দিয়ে সরাসরি খরচে যোগ করুন এবং কার কবে বাজার তা সাজিয়ে রাখুন।'
              : 'Plan grocery needs, convert bought items straight to expenses, and schedule shopping duties.'}
          </p>
        </div>

        {/* Sleek Glass Segmented Tabs */}
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-black/[0.05] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] self-start">
          <button
            type="button"
            onClick={() => setSubTab('shopping')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'shopping'
                ? 'bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-md shadow-[#FF5A5F]/25'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-white'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            {isBn ? `বাজারের ফর্দ (${pendingItemsCount})` : `Shopping (${pendingItemsCount})`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('duty')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'duty'
                ? 'bg-gradient-to-r from-[#3B82F6] to-[#2563EB] text-white shadow-md shadow-[#3B82F6]/25'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-white'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            {isBn ? 'বাজারের রুটিন' : 'Duty Roster'}
          </button>
        </div>
      </div>

      {/* Today's Duty Highlight Strip */}
      {todayDuty && (
        <div className="relative overflow-hidden rounded-2xl p-[1px] bg-gradient-to-r from-[#3B82F6]/50 via-[#10B981]/35 to-purple-500/40">
          <div className="rounded-[calc(1rem-1px)] bg-[#101420]/95 px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#3B82F6]/20 text-[#60A5FA] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#60A5FA] uppercase tracking-wider">
                  {isBn ? 'আজকের বাজারের ডিউটি' : "Today's Bazar Duty"}
                </div>
                <div className="text-sm font-bold text-white truncate">
                  {todayDuty.memberName}
                  {todayDuty.note ? ` · ${todayDuty.note}` : ''}
                </div>
              </div>
            </div>
            <span
              className={`text-xs font-semibold px-3 py-1 rounded-xl shrink-0 self-start sm:self-center ${
                todayDuty.status === 'done'
                  ? 'bg-[#10B981]/15 text-emerald-400'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              {todayDuty.status === 'done'
                ? isBn
                  ? 'সম্পন্ন'
                  : 'Done'
                : isBn
                  ? 'অপেক্ষমাণ'
                  : 'Pending'}
            </span>
          </div>
        </div>
      )}

      {subTab === 'shopping' ? (
        <div className="space-y-4">
          {/* Quick Add Shopping Item Bar */}
          <form onSubmit={handleAddItem} className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                maxLength={80}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder={isBn ? 'কী লাগবে? (যেমন: পেঁয়াজ, ডিম, মুরগি)' : 'Item needed (e.g., Eggs, Onion, Rice)'}
                className="sm:col-span-5 px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
              />
              <input
                type="text"
                maxLength={40}
                value={itemQty}
                onChange={(e) => setItemQty(e.target.value)}
                placeholder={isBn ? 'পরিমাণ (যেমন: ২ কেজি)' : 'Qty (e.g., 2 kg)'}
                className="sm:col-span-3 px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
              />
              <input
                type="number"
                min="0"
                step="1"
                value={itemEst}
                onChange={(e) => setItemEst(e.target.value)}
                placeholder={isBn ? `আনুমানিক (${currency})` : `Est. (${currency})`}
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm font-mono text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
              />
              <button
                type="submit"
                disabled={addingItem}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-md cursor-pointer disabled:opacity-60"
              >
                {addingItem ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {isBn ? 'যোগ' : 'Add'}
              </button>
            </div>

            {estTotalPending > 0 && (
              <div className="text-[11.5px] text-zinc-500 dark:text-zinc-400 flex items-center justify-between pt-1">
                <span>
                  {isBn
                    ? `বাকি আইটেম: ${pendingItemsCount} টি`
                    : `Remaining items: ${pendingItemsCount}`}
                </span>
                <span className="font-mono text-zinc-800 dark:text-zinc-200 font-semibold">
                  {isBn ? 'আনুমানিক মোট:' : 'Est. total:'} {formatMoney(estTotalPending, currency)}
                </span>
              </div>
            )}
          </form>

          {/* Items List */}
          {sortedItems.length === 0 ? (
            <div className="glass-card rounded-3xl p-10 text-center space-y-2">
              <ShoppingCart className="w-8 h-8 text-zinc-500 mx-auto" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                {isBn ? 'বাজারের ফর্দ এখনো খালি' : 'Your shopping list is empty'}
              </p>
              <p className="text-xs text-zinc-500">
                {isBn
                  ? 'যেকোনো সদস্য প্রয়োজনীয় বাজারের নাম এখানে যোগ করতে পারবেন।'
                  : 'Any mess member can add grocery items needed for the house.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sortedItems.map((item) => {
                const canDelete = isAdmin || item.addedByUid === currentUserUid;
                const busy = busyId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`glass-card rounded-2xl p-4 flex items-center justify-between gap-3 transition ${
                      item.bought ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleBought(item)}
                        aria-label="Toggle bought"
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition cursor-pointer ${
                          item.bought
                            ? 'bg-[#10B981] border-[#10B981] text-white'
                            : 'border-white/25 hover:border-[#10B981]'
                        }`}
                      >
                        {item.bought && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </button>

                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold truncate ${
                            item.bought
                              ? 'line-through text-zinc-500'
                              : 'text-zinc-900 dark:text-white'
                          }`}
                        >
                          {item.name}
                          {item.quantity && (
                            <span className="ml-1.5 text-xs font-normal text-zinc-400">
                              · {item.quantity}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>{item.addedByName}</span>
                          {item.estimatedCost > 0 && (
                            <span className="font-mono text-zinc-400">
                              ~{formatMoney(item.estimatedCost, currency)}
                            </span>
                          )}
                          {item.expenseLogged && (
                            <span className="text-emerald-400 font-semibold">
                              · {isBn ? 'খরচে যোগ হয়েছে' : 'Logged'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!item.expenseLogged && (!isMonthClosed || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => openConvertExpense(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#10B981]/15 hover:bg-[#10B981]/25 text-emerald-500 dark:text-emerald-300 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap"
                        >
                          {isBn ? 'খরচে যোগ' : 'Log Expense'}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteItem(item.id)}
                          aria-label="Delete item"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
              {isBn
                ? `${formatMonthLabel(selectedMonth, lang)} মাসের বাজারের রুটিন`
                : `Bazar Schedule · ${formatMonthLabel(selectedMonth, lang)}`}
            </h2>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setDutyFormOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {isBn ? 'ডিউটি দিন' : 'Assign Duty'}
              </button>
            )}
          </div>

          {dutyFormOpen && isAdmin && (
            <form
              onSubmit={handleAddDuty}
              className="glass-card rounded-3xl p-5 space-y-3 border border-[#3B82F6]/30 animate-enter"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    {isBn ? 'তারিখ' : 'Date'}
                  </label>
                  <input
                    type="date"
                    required
                    min={`${selectedMonth}-01`}
                    max={`${selectedMonth}-31`}
                    value={dutyDate}
                    onChange={(e) => setDutyDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm text-zinc-900 dark:text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    {isBn ? 'সদস্য' : 'Assigned Member'}
                  </label>
                  <select
                    value={dutyMemberUid}
                    onChange={(e) => setDutyMemberUid(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0D0F16] border border-white/10 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {activeMembers.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.displayName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    {isBn ? 'নোট (ঐচ্ছিক)' : 'Note (optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={dutyNote}
                    onChange={(e) => setDutyNote(e.target.value)}
                    placeholder={isBn ? 'যেমন: সকালের কাঁচাবাজার' : 'e.g., Morning fish market'}
                    className="w-full px-3 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm text-zinc-900 dark:text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDutyFormOpen(false)}
                  className="px-3.5 py-2 text-xs text-zinc-400 hover:bg-white/10 rounded-xl cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingDuty}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#3B82F6] text-white rounded-xl cursor-pointer"
                >
                  {savingDuty && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {isBn ? 'সেভ করুন' : 'Save Duty'}
                </button>
              </div>
            </form>
          )}

          {sortedDuties.length === 0 ? (
            <div className="glass-card rounded-3xl p-10 text-center space-y-2">
              <CalendarCheck className="w-8 h-8 text-zinc-500 mx-auto" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                {isBn ? 'এই মাসে এখনো কোনো বাজারের রুটিন নেই' : 'No bazar duties scheduled yet'}
              </p>
              <p className="text-xs text-zinc-500">
                {isAdmin
                  ? isBn
                    ? 'উপরের “ডিউটি দিন” বাটনে ক্লিক করে তারিখ অনুযায়ী সদস্যদের পালা সাজিয়ে নিন।'
                    : 'Click "Assign Duty" above to schedule shopping turns by date.'
                  : isBn
                    ? 'অ্যাডমিন রুটিন সেট করলে এখানে দেখা যাবে।'
                    : 'Your scheduled bazar turns will appear here once assigned.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {sortedDuties.map((duty) => {
                const member = members.find((m) => m.uid === duty.memberUid);
                const isToday = duty.date === todayISO;
                const canToggle = isAdmin || duty.memberUid === currentUserUid;
                const done = duty.status === 'done';

                return (
                  <div
                    key={duty.id}
                    className={`glass-card rounded-2xl p-4 space-y-3 border ${
                      isToday ? 'border-[#3B82F6]/50' : 'border-transparent'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MemberAvatar
                          name={duty.memberName}
                          seed={duty.memberUid}
                          photoURL={member?.photoURL}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                            {duty.memberName}
                          </div>
                          <div className="text-[11px] font-mono text-zinc-500">
                            {duty.date}
                            {isToday && (
                              <span className="ml-1.5 font-sans font-semibold text-[#60A5FA]">
                                · {isBn ? 'আজ' : 'Today'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDuty(duty.id)}
                          aria-label="Delete duty"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {duty.note && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{duty.note}</p>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          done ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {done
                          ? isBn
                            ? 'সম্পন্ন'
                            : 'Completed'
                          : isBn
                            ? 'অপেক্ষমাণ'
                            : 'Pending'}
                      </span>

                      {canToggle && (
                        <button
                          type="button"
                          disabled={busyId === duty.id}
                          onClick={() => handleToggleDuty(duty)}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
                        >
                          {done
                            ? isBn
                              ? 'বাকি করুন'
                              : 'Mark Pending'
                            : isBn
                              ? 'সম্পন্ন করুন'
                              : 'Mark Done'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Convert Shopping Item to Bazar Expense Modal */}
      {expenseModalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => !loggingExpense && setExpenseModalItem(null)}
        >
          <form
            onSubmit={handleLogExpense}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm glass-card rounded-3xl p-6 space-y-4 border border-white/15 animate-enter"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {isBn ? 'বাজার খরচে যোগ করুন' : 'Log as Bazar Expense'}
              </h3>
              <button
                type="button"
                onClick={() => setExpenseModalItem(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              {expenseModalItem.name}
              {expenseModalItem.quantity ? ` (${expenseModalItem.quantity})` : ''}
            </p>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                {isBn ? `কত টাকা লেগেছে? (${currency})` : `Actual Cost (${currency})`}
              </label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090D] border border-white/10 text-base font-mono text-white focus:border-[#10B981] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                {isBn ? 'খাত' : 'Category'}
              </label>
              <select
                value={expenseCat}
                onChange={(e) => setExpenseCat(e.target.value as ExpenseCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090D] border border-white/10 text-sm text-white focus:border-[#10B981] focus:outline-none"
              >
                <option value="groceries">{isBn ? 'মুদি বাজার' : 'Groceries'}</option>
                <option value="meat_fish">{isBn ? 'মাছ ও মাংস' : 'Meat & Fish'}</option>
                <option value="vegetables">{isBn ? 'সবজি' : 'Vegetables'}</option>
                <option value="rice_staples">{isBn ? 'চাল ও ডাল' : 'Rice & Staples'}</option>
                <option value="spices">{isBn ? 'মসলা ও তেল' : 'Spices & Oil'}</option>
                <option value="other">{isBn ? 'অন্যান্য' : 'Other'}</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setExpenseModalItem(null)}
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:bg-white/10 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={loggingExpense}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#10B981] hover:bg-emerald-500 text-white cursor-pointer"
              >
                {loggingExpense && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isBn ? 'খরচে সেভ করুন' : 'Save Expense'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
