import React, { useMemo, useState } from 'react';
import { Check, Clock3, Loader2, Plus, Trash2, X } from 'lucide-react';
import { formatMoney, getTodayISO, round2 } from '../lib/calculations';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { getTranslations, PAYMENT_METHOD_LABELS } from '../lib/i18n';
import { deleteDepositEntry, saveDepositEntry, updateDepositStatus } from '../lib/messService';
import { DepositEntry, DepositStatus, Language, MessMember, PaymentMethod } from '../types';

interface DepositsTabProps {
  messId: string;
  currency: string;
  members: MessMember[];
  deposits: DepositEntry[];
  selectedMonth: string;
  currentUserUid: string;
  isAdmin: boolean;
  isMonthClosed: boolean;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'rocket', 'bank', 'other'];

export const DepositsTab: React.FC<DepositsTabProps> = ({
  messId,
  currency,
  members,
  deposits,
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
  const [date, setDate] = useState(defaultDate);
  const [memberUid, setMemberUid] = useState(currentUserUid);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [status, setStatus] = useState<DepositStatus>(isAdmin ? 'confirmed' : 'pending');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | DepositStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const canAdd = isAdmin || !isMonthClosed;

  const openForm = () => {
    setDate(defaultDate);
    setMemberUid(currentUserUid);
    setAmount('');
    setMethod('cash');
    setStatus(isAdmin ? 'confirmed' : 'pending');
    setNote('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      onToast(isBn ? 'সঠিক টাকার পরিমাণ লিখুন।' : 'Enter a valid positive amount.', 'error');
      return;
    }
    const targetUid = isAdmin ? memberUid : currentUserUid;
    const targetMember = members.find((m) => m.uid === targetUid);
    setSaving(true);
    try {
      await saveDepositEntry({
        messId,
        date,
        memberUid: targetUid,
        memberName: targetMember?.displayName || 'Member',
        amount: num,
        method,
        note: note.trim(),
        status: isAdmin ? status : 'pending',
        recordedBy: currentUserUid,
      });
      setShowForm(false);
      onToast(
        isAdmin
          ? t.savedSuccess
          : isBn
            ? 'জমার অনুরোধ পাঠানো হয়েছে। অ্যাডমিন অনুমোদনের অপেক্ষায়।'
            : 'Deposit submitted for admin approval.',
      );
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (entry: DepositEntry, nextStatus: DepositStatus) => {
    try {
      await updateDepositStatus(messId, entry.id, nextStatus);
      onToast(nextStatus === 'confirmed' ? t.confirmed : t.pending);
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDepositEntry(messId, id);
      setConfirmDeleteId(null);
      onToast(isBn ? 'জমা মুছে ফেলা হয়েছে' : 'Deposit removed');
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    }
  };

  const confirmedTotal = round2(
    deposits.filter((d) => d.status === 'confirmed').reduce((s, d) => s + Number(d.amount || 0), 0),
  );
  const pendingTotal = round2(
    deposits.filter((d) => d.status === 'pending').reduce((s, d) => s + Number(d.amount || 0), 0),
  );

  const filtered = useMemo(
    () =>
      deposits
        .filter((d) => (statusFilter === 'all' ? true : d.status === statusFilter))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [deposits, statusFilter],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">{t.depositsTitle}</h2>
          <p className="text-sm text-zinc-400 mt-0.5">{t.depositsSubtitle}</p>
        </div>
        {canAdd && (
          <button
            type="button"
            onClick={openForm}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#E11D48] hover:bg-[#BE123C] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            {t.addDepositTitle}
          </button>
        )}
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-5 glass-card rounded-2xl">
          <div className="text-xs text-zinc-400 mb-1">{t.totalConfirmedLabel}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
            {formatMoney(confirmedTotal, currency)}
          </div>
        </div>
        <div className="p-5 glass-card rounded-2xl">
          <div className="text-xs text-zinc-400 mb-1">{t.totalPendingLabel}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-400">
            {formatMoney(pendingTotal, currency)}
          </div>
        </div>
      </div>

      {pendingTotal > 0 && (
        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-200">
            <Clock3 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-amber-300">
                {isBn
                  ? `${deposits.filter((d) => d.status === 'pending').length} টি জমা অ্যাডমিন অনুমোদনের অপেক্ষায় (${formatMoney(pendingTotal, currency)})`
                  : `${deposits.filter((d) => d.status === 'pending').length} deposit(s) awaiting admin approval (${formatMoney(pendingTotal, currency)})`}
              </span>
              <p className="text-xs text-amber-200/80 mt-0.5">
                {isBn
                  ? 'অ্যাডমিন অনুমোদন (Approve) না করা পর্যন্ত এই টাকা মূল ব্যালেন্স বা মোট জমায় যোগ হবে না।'
                  : 'Pending amounts are NOT added to member balances or mess cash until approved by an admin.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className="px-3.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 text-xs font-semibold whitespace-nowrap self-start sm:self-center cursor-pointer transition-colors"
          >
            {isBn ? 'অপেক্ষমাণ দেখুন' : 'View Pending'}
          </button>
        </div>
      )}

      {!isAdmin && pendingTotal === 0 && (
        <p className="text-xs text-zinc-400">{t.memberDepositHint}</p>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="p-6 glass-card rounded-2xl border-[#10B981]/35 space-y-4 animate-enter">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">{t.addDepositTitle}</h3>
            <button type="button" onClick={() => setShowForm(false)} className="p-1 text-zinc-400 hover:text-white">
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
              <label className="block text-xs text-zinc-400 mb-1.5">{t.member}</label>
              <select
                value={isAdmin ? memberUid : currentUserUid}
                disabled={!isAdmin}
                onChange={(e) => setMemberUid(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none disabled:opacity-60 rounded-lg text-sm text-white"
              >
                {activeMembers.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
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
                placeholder="3000"
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm font-mono tabular-nums text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">{t.method}</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m][lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1.5">{t.noteOptional}</label>
              <input
                type="text"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isBn ? 'ট্রানজেকশন আইডি বা নোট...' : 'TrxID or reference note...'}
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600"
              />
            </div>

            {isAdmin ? (
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">{t.status}</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as DepositStatus)}
                  className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white"
                >
                  <option value="confirmed">{t.confirmed}</option>
                  <option value="pending">{t.pending}</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">{t.status}</label>
                <div className="w-full px-3 py-2 bg-amber-500/10 border border-amber-500/25 rounded-lg text-xs font-medium text-amber-300 flex items-center gap-1.5">
                  <Clock3 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {isBn ? 'অপেক্ষমাণ (অ্যাডমিন অনুমোদন প্রয়োজন)' : 'Pending admin approval'}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white rounded-lg bg-white/[0.06]"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 rounded-lg"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {t.save}
            </button>
          </div>
        </form>
      )}

      {/* Filter Segmented Control */}
      <div className="flex items-center gap-1 p-1 bg-[#141419] border border-white/[0.08] rounded-lg w-fit">
        {(['all', 'confirmed', 'pending'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              statusFilter === st ? 'bg-[#E11D48] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {st === 'all' ? (isBn ? 'সব' : 'All') : st === 'confirmed' ? t.confirmed : t.pending}
          </button>
        ))}
      </div>

      {/* Deposits Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-zinc-400 mb-4">{t.noDepositsYet}</p>
            {canAdd && (
              <button
                type="button"
                onClick={openForm}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.logFirstDeposit}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-zinc-500 border-b border-white/[0.06]">
                  <th className="py-3 px-5 font-medium">{t.date}</th>
                  <th className="py-3 px-3 font-medium">{t.member}</th>
                  <th className="py-3 px-3 font-medium">{t.method}</th>
                  <th className="py-3 px-3 font-medium">{t.status}</th>
                  <th className="py-3 px-3 font-medium text-right">{t.amount}</th>
                  <th className="py-3 px-5 font-medium text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filtered.map((d) => {
                  const canDelete = isAdmin || (!isMonthClosed && d.memberUid === currentUserUid && d.status === 'pending');
                  return (
                    <tr key={d.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-zinc-400 whitespace-nowrap">
                        {d.date}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="text-zinc-100">{d.memberName}</div>
                        {d.note && <div className="text-xs text-zinc-500 mt-0.5 truncate max-w-[200px]">{d.note}</div>}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-zinc-300 whitespace-nowrap">
                        {PAYMENT_METHOD_LABELS[d.method][lang]}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            d.status === 'confirmed' ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {d.status === 'confirmed' ? t.confirmed : t.pending}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                        {formatMoney(d.amount, currency)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {isAdmin && d.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(d, 'confirmed')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-medium"
                            >
                              <Check className="w-3 h-3" />
                              {t.approve}
                            </button>
                          )}
                          {isAdmin && d.status === 'confirmed' && (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(d, 'pending')}
                              className="px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 text-xs"
                            >
                              {t.markPending}
                            </button>
                          )}
                          {canDelete &&
                            (confirmDeleteId === d.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(d.id)}
                                  className="px-2.5 py-1 rounded bg-[#E11D48] text-white text-xs font-medium"
                                >
                                  {t.confirmDelete}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 rounded bg-white/[0.08] text-zinc-300 text-xs"
                                >
                                  {t.cancel}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                aria-label={t.deleteEntry}
                                onClick={() => setConfirmDeleteId(d.id)}
                                className="p-1.5 text-zinc-500 hover:text-[#F43F5E] transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
