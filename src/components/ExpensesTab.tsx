import React, { useMemo, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Loader2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { formatMoney, getTodayISO, round2 } from '../lib/calculations';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { CATEGORY_LABELS, getTranslations } from '../lib/i18n';
import { deleteExpenseEntry, saveExpenseEntry, uploadReceiptPhoto } from '../lib/messService';
import { ExpenseCategory, ExpenseEntry, Language, MessMember } from '../types';

interface ExpensesTabProps {
  messId: string;
  currency: string;
  members: MessMember[];
  expenses: ExpenseEntry[];
  selectedMonth: string;
  currentUserUid: string;
  isAdmin: boolean;
  isMonthClosed: boolean;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const CATEGORIES: ExpenseCategory[] = [
  'groceries',
  'meat_fish',
  'vegetables',
  'rice_staples',
  'spices',
  'gas_utility',
  'other',
];

export const ExpensesTab: React.FC<ExpensesTabProps> = ({
  messId,
  currency,
  members,
  expenses,
  selectedMonth,
  currentUserUid,
  isAdmin,
  isMonthClosed,
  lang,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';
  const activeMembers = useMemo(() => members.filter((m) => m.status === 'active'), [members]);

  const today = getTodayISO();
  const defaultDate = today.startsWith(selectedMonth) ? today : `${selectedMonth}-01`;

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(defaultDate);
  const [category, setCategory] = useState<ExpenseCategory>('groceries');
  const [items, setItems] = useState('');
  const [amount, setAmount] = useState('');
  const [paidByUid, setPaidByUid] = useState(currentUserUid);
  const [receiptURL, setReceiptURL] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [lightboxURL, setLightboxURL] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const canAdd = isAdmin || !isMonthClosed;

  const openNewForm = () => {
    setEditingId(null);
    setDate(defaultDate);
    setCategory('groceries');
    setItems('');
    setAmount('');
    setPaidByUid(currentUserUid);
    setReceiptURL('');
    setShowForm(true);
  };

  const openEditForm = (entry: ExpenseEntry) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setCategory(entry.category);
    setItems(entry.items);
    setAmount(String(entry.amount));
    setPaidByUid(entry.paidByUid);
    setReceiptURL(entry.receiptURL || '');
    setShowForm(true);
  };

  const handleReceiptPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast(isBn ? 'অনুগ্রহ করে একটি ছবি (JPG/PNG/WebP) নির্বাচন করুন।' : 'Please select an image file (JPG/PNG/WebP).', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onToast(isBn ? 'ছবির সাইজ ১০ এমবির কম হতে হবে।' : 'Image must be smaller than 10 MB.', 'error');
      return;
    }
    setUploadingReceipt(true);
    try {
      const url = await uploadReceiptPhoto(messId, file);
      setReceiptURL(url);
      onToast(isBn ? 'রসিদের ছবি আপলোড হয়েছে!' : 'Receipt photo uploaded!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('STORAGE_ERROR:')) {
        onToast(
          isBn
            ? 'রসিদ আপলোড করতে Firebase Console থেকে Storage চালু করুন ও storage.rules ডিপ্লয় করুন।'
            : 'Enable Firebase Storage and deploy storage.rules in Console to upload receipts.',
          'error',
        );
      } else {
        onToast(isBn ? 'ছবি আপলোড করা যায়নি।' : 'Failed to upload receipt photo.', 'error');
      }
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!items.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      onToast(isBn ? 'সঠিক বিবরণ ও টাকার পরিমাণ লিখুন।' : 'Enter valid items and a positive amount.', 'error');
      return;
    }
    const payer = members.find((m) => m.uid === paidByUid);
    setSaving(true);
    try {
      await saveExpenseEntry({
        messId,
        date,
        category,
        items: items.trim(),
        amount: numericAmount,
        paidByUid: isAdmin ? paidByUid : currentUserUid,
        paidByName: isAdmin ? payer?.displayName || 'Member' : members.find((m) => m.uid === currentUserUid)?.displayName || 'Member',
        createdBy: currentUserUid,
        receiptURL: editingId ? receiptURL : receiptURL || undefined,
        existingId: editingId || undefined,
      });
      setShowForm(false);
      setEditingId(null);
      setReceiptURL('');
      onToast(t.savedSuccess);
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteExpenseEntry(messId, id);
      setConfirmDeleteId(null);
      onToast(isBn ? 'খরচ মুছে ফেলা হয়েছে' : 'Expense deleted');
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => (catFilter === 'all' ? true : e.category === catFilter))
      .filter(
        (e) =>
          !q ||
          e.items.toLowerCase().includes(q) ||
          e.paidByName.toLowerCase().includes(q) ||
          CATEGORY_LABELS[e.category][lang].toLowerCase().includes(q),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, catFilter, search, lang]);

  const filteredTotal = round2(filtered.reduce((sum, e) => sum + Number(e.amount || 0), 0));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">{t.expensesTitle}</h2>
          <p className="text-sm text-zinc-400 mt-0.5">{t.expensesSubtitle}</p>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#E11D48] hover:bg-[#BE123C] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            {t.addExpenseTitle}
          </button>
        )}
      </div>

      {/* Add / Edit Inline Drawer Panel */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="p-6 glass-card rounded-2xl border-[#FF5A5F]/35 space-y-4 animate-enter"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              {editingId ? t.editExpenseTitle : t.addExpenseTitle}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 text-zinc-400 hover:text-white"
              aria-label={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">{t.date}</label>
              <input
                type="date"
                required
                min={`${selectedMonth}-01`}
                max={`${selectedMonth}-31`}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm font-mono text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">{t.category}</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                {t.amount} ({currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max="500000"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1250"
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm font-mono tabular-nums text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">{t.paidBy}</label>
              <select
                value={isAdmin ? paidByUid : currentUserUid}
                disabled={!isAdmin}
                onChange={(e) => setPaidByUid(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none disabled:opacity-60 rounded-lg text-sm text-white"
              >
                {activeMembers.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">{t.itemsDescription}</label>
            <input
              type="text"
              required
              maxLength={300}
              value={items}
              onChange={(e) => setItems(e.target.value)}
              placeholder={t.itemsPlaceholder}
              className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600"
            />
          </div>

          {/* Receipt / Memo Photo Upload */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleReceiptPick}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingReceipt || saving}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-zinc-200 transition cursor-pointer disabled:opacity-50"
            >
              {uploadingReceipt ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF5A5F]" />
              ) : (
                <Camera className="w-3.5 h-3.5 text-[#FF5A5F]" />
              )}
              {uploadingReceipt
                ? isBn
                  ? 'আপলোড হচ্ছে...'
                  : 'Uploading...'
                : receiptURL
                  ? isBn
                    ? 'অন্য রসিদ দিন'
                    : 'Change Receipt'
                  : isBn
                    ? 'রসিদ / মেমোর ছবি (ঐচ্ছিক)'
                    : 'Attach Receipt Photo (optional)'}
            </button>

            {receiptURL && (
              <div className="inline-flex items-center gap-2 p-1 pr-2 rounded-xl bg-white/[0.05] border border-white/10">
                <button
                  type="button"
                  onClick={() => setLightboxURL(receiptURL)}
                  className="w-9 h-9 rounded-lg overflow-hidden shrink-0 cursor-pointer hover:opacity-90"
                >
                  <img src={receiptURL} alt="Receipt" className="w-full h-full object-cover" />
                </button>
                <span className="text-[11px] text-emerald-400 font-medium">
                  {isBn ? 'সংযুক্ত' : 'Attached'}
                </span>
                <button
                  type="button"
                  onClick={() => setReceiptURL('')}
                  aria-label="Remove receipt"
                  className="p-1 text-zinc-400 hover:text-[#FF5A5F] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white rounded-lg bg-white/[0.06]"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || uploadingReceipt}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 rounded-lg"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {t.save}
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 bg-[#111115] border border-white/[0.08] focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              catFilter === 'all' ? 'bg-[#E11D48] text-white' : 'bg-[#111115] text-zinc-400 hover:text-white border border-white/[0.08]'
            }`}
          >
            {t.allCategories}
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                catFilter === c ? 'bg-[#E11D48] text-white' : 'bg-[#111115] text-zinc-400 hover:text-white border border-white/[0.08]'
              }`}
            >
              {CATEGORY_LABELS[c][lang]}
            </button>
          ))}
        </div>
      </div>

      {/* Expenses Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-zinc-400 mb-4">{t.noExpensesYet}</p>
            {canAdd && (
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.logFirstExpense}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-zinc-500 border-b border-white/[0.06]">
                  <th className="py-3 px-5 font-medium">{t.date}</th>
                  <th className="py-3 px-3 font-medium">{t.itemsDescription}</th>
                  <th className="py-3 px-3 font-medium">{t.paidBy}</th>
                  <th className="py-3 px-3 font-medium text-right">{t.amount}</th>
                  <th className="py-3 px-5 font-medium text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filtered.map((entry) => {
                  const canModify = isAdmin || (!isMonthClosed && entry.createdBy === currentUserUid);
                  return (
                    <tr key={entry.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-zinc-400 whitespace-nowrap">
                        {entry.date}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2">
                          <span className="text-zinc-100">{entry.items}</span>
                          {entry.receiptURL && (
                            <button
                              type="button"
                              onClick={() => setLightboxURL(entry.receiptURL!)}
                              title={isBn ? 'রসিদ দেখুন' : 'View receipt'}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[10.5px] font-medium transition cursor-pointer shrink-0"
                            >
                              <ImageIcon className="w-3 h-3" />
                              {isBn ? 'রসিদ' : 'Memo'}
                            </button>
                          )}
                        </div>
                        <div className="text-xs text-zinc-500 mt-0.5">{CATEGORY_LABELS[entry.category][lang]}</div>
                      </td>
                      <td className="py-3.5 px-3 text-zinc-300 whitespace-nowrap">{entry.paidByName}</td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                        {formatMoney(entry.amount, currency)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {canModify ? (
                          confirmDeleteId === entry.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDelete(entry.id)}
                                className="px-2.5 py-1 rounded bg-[#E11D48] text-white text-xs font-medium"
                              >
                                {t.confirmDelete}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded bg-white/[0.08] text-zinc-300 text-xs"
                              >
                                {t.cancel}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={t.edit}
                                onClick={() => openEditForm(entry)}
                                className="p-1.5 text-zinc-400 hover:text-white transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t.deleteEntry}
                                onClick={() => setConfirmDeleteId(entry.id)}
                                className="p-1.5 text-zinc-500 hover:text-[#F43F5E] transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )
                        ) : (
                          <span className="text-xs text-zinc-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-white/[0.08] bg-white/[0.02]">
                  <td colSpan={3} className="py-3 px-5 text-xs font-medium text-zinc-400">
                    {t.totalsRow} ({filtered.length})
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-white whitespace-nowrap">
                    {formatMoney(filteredTotal, currency)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Fullscreen Receipt Lightbox */}
      {lightboxURL && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-backdrop"
          onClick={() => setLightboxURL(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full rounded-3xl overflow-hidden bg-[#0D0F16] border border-white/15 shadow-2xl animate-enter"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="text-xs font-semibold text-white">
                {isBn ? 'বাজারের রসিদ / মেমো' : 'Expense Receipt / Memo'}
              </span>
              <button
                type="button"
                onClick={() => setLightboxURL(null)}
                aria-label={t.close}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[78vh] overflow-auto bg-black flex items-center justify-center p-2">
              <img src={lightboxURL} alt="Expense receipt" className="max-w-full max-h-[74vh] object-contain rounded-xl" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
