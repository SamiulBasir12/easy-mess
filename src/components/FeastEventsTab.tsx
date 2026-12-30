import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Loader2,
  PartyPopper,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { formatMoney, getTodayISO, round2 } from '../lib/calculations';
import {
  deleteFeastEvent,
  saveFeastEvent,
  updateFeastPaidMembers,
} from '../lib/messService';
import { FeastEvent, Language, MessMember } from '../types';
import { MemberAvatar } from './MemberAvatar';

interface FeastEventsTabProps {
  messId: string;
  currency: string;
  members: MessMember[];
  feastEvents: FeastEvent[];
  currentUserUid: string;
  isAdmin: boolean;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export const FeastEventsTab: React.FC<FeastEventsTabProps> = ({
  messId,
  currency,
  members,
  feastEvents,
  currentUserUid,
  isAdmin,
  lang,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const activeMembers = useMemo(
    () =>
      members
        .filter((m) => m.status === 'active')
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [members],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<FeastEvent | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [totalAmount, setTotalAmount] = useState('');
  const [participantUids, setParticipantUids] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sortedEvents = useMemo(
    () => [...feastEvents].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)),
    [feastEvents],
  );

  const summaryStats = useMemo(() => {
    const openCount = sortedEvents.filter((e) => e.status === 'open').length;
    const totalSpent = round2(sortedEvents.reduce((s, e) => s + Number(e.totalAmount || 0), 0));
    const myPending = round2(
      sortedEvents.reduce((s, e) => {
        if (!e.participantUids.includes(currentUserUid)) return s;
        if (e.paidMemberUids.includes(currentUserUid)) return s;
        const share = e.participantUids.length > 0 ? e.totalAmount / e.participantUids.length : 0;
        return s + share;
      }, 0),
    );
    return { openCount, totalSpent, myPending };
  }, [sortedEvents, currentUserUid]);

  const openCreate = () => {
    setEditingEvent(null);
    setTitle('');
    setDate(getTodayISO());
    setTotalAmount('');
    setParticipantUids(activeMembers.map((m) => m.uid));
    setNote('');
    setFormOpen(true);
  };

  const openEdit = (ev: FeastEvent) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setDate(ev.date);
    setTotalAmount(String(ev.totalAmount));
    setParticipantUids([...ev.participantUids]);
    setNote(ev.note);
    setFormOpen(true);
  };

  const toggleParticipant = (uid: string) => {
    setParticipantUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(totalAmount);
    if (!title.trim() || !Number.isFinite(numAmount) || numAmount <= 0) {
      onToast(isBn ? 'শিরোনাম ও সঠিক পরিমাণ লিখুন।' : 'Enter a title and valid amount.', 'error');
      return;
    }
    if (participantUids.length === 0) {
      onToast(isBn ? 'কমপক্ষে ১ জন অংশগ্রহণকারী নির্বাচন করুন।' : 'Select at least 1 participant.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveFeastEvent({
        messId,
        title,
        date,
        totalAmount: numAmount,
        participantUids,
        paidMemberUids: editingEvent?.paidMemberUids || [],
        status: editingEvent?.status || 'open',
        note,
        createdBy: currentUserUid,
        existingId: editingEvent?.id,
      });
      setFormOpen(false);
      setEditingEvent(null);
      onToast(isBn ? 'ইভেন্ট সংরক্ষিত হয়েছে!' : 'Event saved!');
    } catch {
      onToast(isBn ? 'সেভ করা যায়নি।' : 'Failed to save event.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePaid = async (ev: FeastEvent, uid: string) => {
    if (!isAdmin) return;
    const key = `${ev.id}_${uid}`;
    setTogglingKey(key);
    try {
      const exists = ev.paidMemberUids.includes(uid);
      const nextPaid = exists
        ? ev.paidMemberUids.filter((id) => id !== uid)
        : [...ev.paidMemberUids, uid];
      const allPaid = ev.participantUids.every((p) => nextPaid.includes(p));
      await updateFeastPaidMembers(messId, ev.id, nextPaid, allPaid ? 'settled' : 'open');
      onToast(
        exists
          ? isBn ? 'অপরিশোধিত চিহ্নিত।' : 'Marked unpaid.'
          : isBn ? 'পরিশোধিত চিহ্নিত!' : 'Marked paid!',
      );
    } catch {
      onToast(isBn ? 'আপডেট করা যায়নি।' : 'Failed to update.', 'error');
    } finally {
      setTogglingKey(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteFeastEvent(messId, id);
      setConfirmDeleteId(null);
      onToast(isBn ? 'ইভেন্ট মুছে ফেলা হয়েছে।' : 'Event deleted.');
    } catch {
      onToast(isBn ? 'মোছা যায়নি।' : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight theme-title text-zinc-900 dark:text-white">
            {isBn ? 'ফিস্ট ও ট্যুর হিসাব' : 'Feast & Tour Ledger'}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {isBn
              ? 'সাধারণ মিল রেটের বাইরে স্পেশাল ডিনার, BBQ বা ট্যুরের খরচ অংশগ্রহণকারীদের মাঝে সমান ভাগ করুন।'
              : 'Split special dinners, BBQ nights, or group tours separately from your regular meal rate.'}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-lg shadow-[#FF5A5F]/20 cursor-pointer self-start shrink-0"
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন ইভেন্ট যোগ' : 'New Event'}
          </button>
        )}
      </div>

      {/* Summary KPIs */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        <div className="rounded-2xl bg-white/90 dark:bg-[#11131A]/90 border border-black/[0.06] dark:border-white/[0.08] p-3.5 sm:p-4 shadow-sm">
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5 truncate">
            {isBn ? 'মোট খরচ' : 'Total Events'}
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-zinc-900 dark:text-white truncate">
            {formatMoney(summaryStats.totalSpent, currency)}
          </div>
        </div>
        <div className="rounded-2xl bg-white/90 dark:bg-[#11131A]/90 border border-black/[0.06] dark:border-white/[0.08] p-3.5 sm:p-4 shadow-sm">
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5 truncate">
            {isBn ? 'চলমান ইভেন্ট' : 'Open Events'}
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#3B82F6]">
            {summaryStats.openCount}
          </div>
        </div>
        <div className="rounded-2xl bg-white/90 dark:bg-[#11131A]/90 border border-black/[0.06] dark:border-white/[0.08] p-3.5 sm:p-4 shadow-sm">
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5 truncate">
            {isBn ? 'আমার বাকি' : 'My Pending'}
          </div>
          <div
            className={`text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${
              summaryStats.myPending > 0 ? 'text-[#FF5A5F]' : 'text-emerald-500'
            }`}
          >
            {formatMoney(summaryStats.myPending, currency)}
          </div>
        </div>
      </section>

      {/* Form */}
      {formOpen && isAdmin && (
        <form
          onSubmit={handleSubmit}
          className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 border border-[#FF5A5F]/25 animate-enter"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              {editingEvent
                ? isBn ? 'ইভেন্ট এডিট করুন' : 'Edit Event'
                : isBn ? 'নতুন ফিস্ট বা ট্যুর তৈরি করুন' : 'Create Feast / Tour Event'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isBn ? 'ইভেন্টের নাম (যেমন: BBQ নাইট / কক্সবাজার ট্যুর)' : 'e.g., BBQ Night / Cox’s Bazar Tour'}
              className="px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
            />
            <input
              type="number"
              step="0.01"
              min="1"
              max="2000000"
              required
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              placeholder={isBn ? `মোট খরচ (${currency})` : `Total cost (${currency})`}
              className="px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm font-mono text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
            />
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
            />
          </div>

          {/* Participant Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-400">
                {isBn
                  ? `অংশগ্রহণকারী (${participantUids.length} / ${activeMembers.length})`
                  : `Participants (${participantUids.length} / ${activeMembers.length})`}
              </span>
              <button
                type="button"
                onClick={() =>
                  setParticipantUids(
                    participantUids.length === activeMembers.length
                      ? []
                      : activeMembers.map((m) => m.uid),
                  )
                }
                className="text-[#60A5FA] hover:underline cursor-pointer"
              >
                {participantUids.length === activeMembers.length
                  ? isBn ? 'সব বাতিল' : 'Clear all'
                  : isBn ? 'সবাইকে সিলেক্ট' : 'Select all'}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {activeMembers.map((m) => {
                const selected = participantUids.includes(m.uid);
                return (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => toggleParticipant(m.uid)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-xs transition cursor-pointer ${
                      selected
                        ? 'bg-[#FF5A5F]/15 border-[#FF5A5F]/50 text-white'
                        : 'bg-black/[0.03] dark:bg-white/[0.03] border-white/[0.08] text-zinc-400'
                    }`}
                  >
                    {selected ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#FF5A5F] shrink-0" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                    )}
                    <span className="truncate">{m.displayName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <input
            type="text"
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={isBn ? 'মেনু / প্ল্যান / নোট (ঐচ্ছিক)' : 'Menu / details / note (optional)'}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
          />

          {Number(totalAmount) > 0 && participantUids.length > 0 && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-4 py-2.5 text-xs text-emerald-300 flex items-center justify-between">
              <span>{isBn ? 'জনপ্রতি ভাগ (অটো হিসাব)' : 'Auto share per participant'}</span>
              <span className="font-mono font-bold text-sm">
                {formatMoney(round2(Number(totalAmount) / participantUids.length), currency)}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:bg-white/10 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingEvent ? (isBn ? 'আপডেট করুন' : 'Update') : isBn ? 'ইভেন্ট সেভ করুন' : 'Save Event'}
            </button>
          </div>
        </form>
      )}

      {/* Event Cards */}
      {sortedEvents.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FF5A5F]/15 text-[#FF5A5F] flex items-center justify-center mx-auto">
            <PartyPopper className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
            {isBn ? 'এখনো কোনো ফিস্ট বা ট্যুর ইভেন্ট নেই' : 'No feast or tour events yet'}
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            {isBn
              ? 'মাঝে মাঝে স্পেশাল খাওয়াদাওয়া, পিকনিক বা ট্যুরের খরচ আলাদাভাবে হিসাব করতে এখানে ইভেন্ট যোগ করুন।'
              : 'Track separate group events, BBQs, and weekend trips with automatic per-person cost splits.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {sortedEvents.map((ev) => {
            const count = Math.max(1, ev.participantUids.length);
            const perHead = round2(ev.totalAmount / count);
            const paidCount = ev.participantUids.filter((u) => ev.paidMemberUids.includes(u)).length;
            const pct = Math.min(100, Math.round((paidCount / count) * 100));
            const isExpanded = expandedId === ev.id;
            const isSettled = ev.status === 'settled' || paidCount === ev.participantUids.length;

            return (
              <div key={ev.id} className="glass-card rounded-3xl p-5 flex flex-col gap-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF5A5F]/20 to-amber-500/20 text-[#FF7A7E] ring-1 ring-[#FF5A5F]/25 flex items-center justify-center shrink-0">
                      <PartyPopper className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-zinc-900 dark:text-white truncate">
                          {ev.title}
                        </h3>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                            isSettled
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {isSettled ? (isBn ? 'সম্পন্ন' : 'Settled') : isBn ? 'চলমান' : 'Open'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-500 mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {ev.date}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {ev.participantUids.length} {isBn ? 'জন' : 'people'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-lg font-bold font-mono tabular-nums text-zinc-900 dark:text-white leading-tight">
                      {formatMoney(ev.totalAmount, currency)}
                    </div>
                    <div className="text-[11px] font-mono text-emerald-500">
                      {formatMoney(perHead, currency)} / {isBn ? 'জন' : 'head'}
                    </div>
                  </div>
                </div>

                {ev.note && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 bg-black/[0.03] dark:bg-white/[0.03] rounded-xl px-3 py-2">
                    {ev.note}
                  </p>
                )}

                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1.5 text-zinc-500">
                    <span>
                      {isBn
                        ? `পরিশোধিত: ${paidCount} / ${ev.participantUids.length} জন`
                        : `Paid: ${paidCount} / ${ev.participantUids.length}`}
                    </span>
                    <span className="font-mono">{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#FF5A5F] to-amber-400 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-black/[0.05] dark:border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : ev.id)}
                    className="text-xs font-medium text-[#3B82F6] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    {isExpanded
                      ? isBn ? 'তালিকা লুকান' : 'Hide participants'
                      : isBn ? 'অংশগ্রহণকারীদের তালিকা' : 'Participant status'}
                  </button>

                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(ev)}
                        aria-label="Edit event"
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteId === ev.id ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(ev.id)}
                          className="px-2 py-1 rounded-lg bg-[#FF5A5F] text-white text-[10.5px] font-semibold cursor-pointer"
                        >
                          {isBn ? 'মুছুন' : 'Delete'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ev.id)}
                          aria-label="Delete event"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isExpanded && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {ev.participantUids.map((uid) => {
                      const member = members.find((m) => m.uid === uid);
                      const paid = ev.paidMemberUids.includes(uid);
                      const busy = togglingKey === `${ev.id}_${uid}`;
                      return (
                        <button
                          key={uid}
                          type="button"
                          disabled={!isAdmin || busy}
                          onClick={() => handleTogglePaid(ev, uid)}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition ${
                            paid
                              ? 'bg-emerald-500/10 border-emerald-500/30'
                              : 'bg-black/[0.025] dark:bg-white/[0.03] border-white/[0.07]'
                          } ${isAdmin ? 'cursor-pointer hover:opacity-90' : 'cursor-default'}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <MemberAvatar
                              name={member?.displayName || 'Member'}
                              seed={uid}
                              photoURL={member?.photoURL}
                              size="sm"
                            />
                            <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {member?.displayName || uid}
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
                              {paid ? (isBn ? 'পরিশোধিত' : 'Paid') : isBn ? 'বাকি' : 'Due'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
