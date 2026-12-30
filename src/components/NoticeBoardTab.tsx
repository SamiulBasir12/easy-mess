import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Info,
  Loader2,
  Lock,
  Megaphone,
  Pin,
  PinOff,
  Plus,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  castPollVote,
  createMessPoll,
  deleteMessNotice,
  deleteMessPoll,
  formatFirestoreDate,
  saveMessNotice,
  setMessPollStatus,
  toggleNoticePinned,
} from '../lib/messService';
import {
  Language,
  MessNotice,
  MessPoll,
  NoticePriority,
  PollVote,
} from '../types';

interface NoticeBoardTabProps {
  messId: string;
  notices: MessNotice[];
  polls: MessPoll[];
  pollVotes: PollVote[];
  currentUserUid: string;
  currentUserName: string;
  isAdmin: boolean;
  activeMemberCount: number;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

function priorityStyle(priority: NoticePriority) {
  switch (priority) {
    case 'urgent':
      return {
        border: 'border-[#FF5A5F]/40',
        bg: 'bg-[#FF5A5F]/10 text-[#FF5A5F]',
        icon: <AlertTriangle className="w-3.5 h-3.5" />,
        labelEn: 'Urgent',
        labelBn: 'জরুরি',
      };
    case 'important':
      return {
        border: 'border-amber-500/35',
        bg: 'bg-amber-500/12 text-amber-400',
        icon: <Megaphone className="w-3.5 h-3.5" />,
        labelEn: 'Important',
        labelBn: 'গুরুত্বপূর্ণ',
      };
    default:
      return {
        border: 'border-[#3B82F6]/30',
        bg: 'bg-[#3B82F6]/12 text-[#60A5FA]',
        icon: <Info className="w-3.5 h-3.5" />,
        labelEn: 'Info',
        labelBn: 'তথ্য',
      };
  }
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds * 1000;
  }
  if (ts instanceof Date) return ts.getTime();
  return 0;
}

export const NoticeBoardTab: React.FC<NoticeBoardTabProps> = ({
  messId,
  notices,
  polls,
  pollVotes,
  currentUserUid,
  currentUserName,
  isAdmin,
  activeMemberCount,
  lang,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [section, setSection] = useState<'all' | 'notices' | 'polls'>('all');

  // Notice composer
  const [noticeFormOpen, setNoticeFormOpen] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticePriority, setNoticePriority] = useState<NoticePriority>('info');
  const [noticePinned, setNoticePinned] = useState(false);
  const [savingNotice, setSavingNotice] = useState(false);

  // Poll composer
  const [pollFormOpen, setPollFormOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [savingPoll, setSavingPoll] = useState(false);

  const [votingKey, setVotingKey] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ type: 'notice' | 'poll'; id: string } | null>(null);

  const sortedNotices = useMemo(
    () =>
      [...notices].sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return toMillis(b.createdAt) - toMillis(a.createdAt);
      }),
    [notices],
  );

  const sortedPolls = useMemo(
    () =>
      [...polls].sort((a, b) => {
        if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
        return toMillis(b.createdAt) - toMillis(a.createdAt);
      }),
    [polls],
  );

  const votesByPoll = useMemo(() => {
    const map = new Map<string, PollVote[]>();
    for (const v of pollVotes) {
      const list = map.get(v.pollId) || [];
      list.push(v);
      map.set(v.pollId, list);
    }
    return map;
  }, [pollVotes]);

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) {
      onToast(isBn ? 'শিরোনাম ও বিবরণ লিখুন।' : 'Enter title and message.', 'error');
      return;
    }
    setSavingNotice(true);
    try {
      await saveMessNotice({
        messId,
        title: noticeTitle,
        body: noticeBody,
        priority: noticePriority,
        pinned: noticePinned,
        authorUid: currentUserUid,
        authorName: currentUserName,
      });
      setNoticeTitle('');
      setNoticeBody('');
      setNoticePriority('info');
      setNoticePinned(false);
      setNoticeFormOpen(false);
      onToast(isBn ? 'নোটিশ প্রকাশ করা হয়েছে!' : 'Notice published!');
    } catch {
      onToast(isBn ? 'নোটিশ প্রকাশ করা যায়নি।' : 'Failed to publish notice.', 'error');
    } finally {
      setSavingNotice(false);
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const validOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (pollQuestion.trim().length < 3 || validOpts.length < 2) {
      onToast(
        isBn ? 'প্রশ্ন এবং কমপক্ষে ২টি অপশন লিখুন।' : 'Enter a question and at least 2 options.',
        'error',
      );
      return;
    }
    setSavingPoll(true);
    try {
      await createMessPoll({
        messId,
        question: pollQuestion,
        options: validOpts,
        createdByUid: currentUserUid,
        createdByName: currentUserName,
      });
      setPollQuestion('');
      setPollOptions(['', '']);
      setPollFormOpen(false);
      onToast(isBn ? 'নতুন পোল চালু হয়েছে!' : 'Poll created!');
    } catch {
      onToast(isBn ? 'পোল তৈরি করা যায়নি।' : 'Failed to create poll.', 'error');
    } finally {
      setSavingPoll(false);
    }
  };

  const handleVote = async (poll: MessPoll, optionIndex: number) => {
    if (poll.status !== 'open') return;
    const key = `${poll.id}_${optionIndex}`;
    setVotingKey(key);
    try {
      await castPollVote({
        messId,
        pollId: poll.id,
        voterUid: currentUserUid,
        voterName: currentUserName,
        optionIndex,
      });
      onToast(isBn ? 'আপনার ভোট গ্রহণ করা হয়েছে!' : 'Vote saved!');
    } catch {
      onToast(isBn ? 'ভোট দেওয়া যায়নি।' : 'Failed to cast vote.', 'error');
    } finally {
      setVotingKey(null);
    }
  };

  const handleTogglePin = async (notice: MessNotice) => {
    try {
      await toggleNoticePinned(messId, notice.id, !notice.pinned);
      onToast(
        notice.pinned
          ? isBn
            ? 'আনপিন করা হয়েছে।'
            : 'Notice unpinned.'
          : isBn
            ? 'শীর্ষে পিন করা হয়েছে!'
            : 'Notice pinned to top!',
      );
    } catch {
      onToast(isBn ? 'আপডেট করা যায়নি।' : 'Failed to update pin.', 'error');
    }
  };

  const handleTogglePollStatus = async (poll: MessPoll) => {
    const next = poll.status === 'open' ? 'closed' : 'open';
    try {
      await setMessPollStatus(messId, poll.id, next);
      onToast(
        next === 'closed'
          ? isBn
            ? 'পোল বন্ধ করা হয়েছে।'
            : 'Poll closed.'
          : isBn
            ? 'পোল আবার খোলা হয়েছে।'
            : 'Poll reopened.',
      );
    } catch {
      onToast(isBn ? 'স্ট্যাটাস পরিবর্তন হয়নি।' : 'Failed to update poll status.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.type === 'notice') {
        await deleteMessNotice(messId, confirmDelete.id);
        onToast(isBn ? 'নোটিশ মুছে ফেলা হয়েছে।' : 'Notice deleted.');
      } else {
        await deleteMessPoll(messId, confirmDelete.id);
        onToast(isBn ? 'পোল মুছে ফেলা হয়েছে।' : 'Poll deleted.');
      }
      setConfirmDelete(null);
    } catch {
      onToast(isBn ? 'মোছা যায়নি।' : 'Failed to delete.', 'error');
    }
  };

  const openPollsCount = sortedPolls.filter((p) => p.status === 'open').length;

  return (
    <div className="space-y-6 animate-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight theme-title text-zinc-900 dark:text-white">
            {isBn ? 'নোটিশ বোর্ড ও পোল' : 'Notice Board & Polls'}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {isBn
              ? 'জরুরি মেস নোটিশ দেখুন এবং রান্না বা নিয়ম নিয়ে সবাই মিলে লাইভ ভোট দিন।'
              : 'Share mess announcements and run live polls for meals or house decisions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPollFormOpen((v) => !v);
              setNoticeFormOpen(false);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#3B82F6]/15 hover:bg-[#3B82F6]/25 text-[#2563EB] dark:text-[#60A5FA] border border-[#3B82F6]/30 transition cursor-pointer"
          >
            <BarChart3 className="w-4 h-4" />
            {isBn ? 'নতুন পোল' : 'New Poll'}
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setNoticeFormOpen((v) => !v);
                setPollFormOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] hover:opacity-95 text-white shadow-lg shadow-[#FF5A5F]/20 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {isBn ? 'নতুন নোটিশ' : 'Post Notice'}
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2">
        {([
          { id: 'all', label: isBn ? `সব (${notices.length + polls.length})` : `All (${notices.length + polls.length})` },
          { id: 'notices', label: isBn ? `নোটিশ (${notices.length})` : `Notices (${notices.length})` },
          { id: 'polls', label: isBn ? `পোল (${openPollsCount} চালু)` : `Polls (${openPollsCount} open)` },
        ] as const).map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-md shadow-[#FF5A5F]/20'
                  : 'bg-black/[0.04] dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-300 hover:bg-white/[0.09]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Notice Composer */}
      {noticeFormOpen && isAdmin && (
        <form
          onSubmit={handleSaveNotice}
          className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 animate-enter border border-[#FF5A5F]/25"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#FF5A5F]" />
              {isBn ? 'নতুন নোটিশ লিখুন' : 'Publish Mess Notice'}
            </h2>
            <button
              type="button"
              onClick={() => setNoticeFormOpen(false)}
              className="p-1.5 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(['urgent', 'important', 'info'] as NoticePriority[]).map((p) => {
              const meta = priorityStyle(p);
              const selected = noticePriority === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setNoticePriority(p)}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                    selected
                      ? `${meta.bg} ${meta.border}`
                      : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.07] text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {meta.icon}
                  {isBn ? meta.labelBn : meta.labelEn}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            maxLength={100}
            required
            value={noticeTitle}
            onChange={(e) => setNoticeTitle(e.target.value)}
            placeholder={isBn ? 'নোটিশের শিরোনাম (যেমন: আগামীকাল গ্যাস বন্ধ থাকবে)' : 'Notice headline'}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
          />

          <textarea
            rows={3}
            maxLength={600}
            required
            value={noticeBody}
            onChange={(e) => setNoticeBody(e.target.value)}
            placeholder={isBn ? 'বিস্তারিত বার্তা লিখুন...' : 'Write notice details...'}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={noticePinned}
                onChange={(e) => setNoticePinned(e.target.checked)}
                className="accent-[#FF5A5F] rounded"
              />
              <Pin className="w-3.5 h-3.5 text-amber-400" />
              {isBn ? 'নোটিশটি শীর্ষে পিন করুন' : 'Pin notice to top'}
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNoticeFormOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:bg-white/10 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={savingNotice}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white cursor-pointer disabled:opacity-60"
              >
                {savingNotice && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isBn ? 'প্রকাশ করুন' : 'Publish'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Poll Composer */}
      {pollFormOpen && (
        <form
          onSubmit={handleCreatePoll}
          className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 animate-enter border border-[#3B82F6]/30"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#60A5FA]" />
              {isBn ? 'নতুন পোল তৈরি করুন' : 'Create a Poll'}
            </h2>
            <button
              type="button"
              onClick={() => setPollFormOpen(false)}
              className="p-1.5 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            maxLength={160}
            required
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder={isBn ? 'প্রশ্ন লিখুন (যেমন: শুক্রবার দুপুরে কী রান্না হবে?)' : 'Ask a question (e.g., What should we cook on Friday?)'}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#3B82F6] focus:outline-none"
          />

          <div className="space-y-2">
            {pollOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={80}
                  required={idx < 2}
                  value={opt}
                  onChange={(e) =>
                    setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  placeholder={isBn ? `অপশন ${idx + 1}` : `Option ${idx + 1}`}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:border-[#3B82F6] focus:outline-none"
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-2 rounded-xl text-zinc-500 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {pollOptions.length < 8 ? (
              <button
                type="button"
                onClick={() => setPollOptions((prev) => [...prev, ''])}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {isBn ? 'আরও অপশন যোগ করুন' : 'Add option'}
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPollFormOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:bg-white/10 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={savingPoll}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white cursor-pointer disabled:opacity-60"
              >
                {savingPoll && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isBn ? 'পোল চালু করুন' : 'Launch Poll'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Delete Confirmation Bar */}
      {confirmDelete && (
        <div className="rounded-2xl bg-[#FF5A5F]/12 border border-[#FF5A5F]/35 px-4 py-3 flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#FF5A5F]">
            {confirmDelete.type === 'notice'
              ? isBn
                ? 'এই নোটিশটি স্থায়ীভাবে মুছে ফেলবেন?'
                : 'Permanently delete this notice?'
              : isBn
                ? 'এই পোলটি স্থায়ীভাবে মুছে ফেলবেন?'
                : 'Permanently delete this poll?'}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="px-3 py-1 rounded-lg bg-white/10 text-zinc-300 text-xs cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="px-3 py-1 rounded-lg bg-[#FF5A5F] text-white text-xs font-semibold cursor-pointer"
            >
              {isBn ? 'মুছুন' : 'Delete'}
            </button>
          </div>
        </div>
      )}

      {/* Notices Section */}
      {(section === 'all' || section === 'notices') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-200 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#FF5A5F]" />
              {isBn ? 'ঘোষণা ও নোটিশ' : 'Announcements'}
            </h2>
          </div>

          {sortedNotices.length === 0 ? (
            <div className="glass-card rounded-3xl p-8 text-center">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isBn
                  ? 'এখনো কোনো নোটিশ প্রকাশ করা হয়নি।'
                  : 'No announcements posted yet.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {sortedNotices.map((notice) => {
                const meta = priorityStyle(notice.priority);
                return (
                  <article
                    key={notice.id}
                    className={`glass-card rounded-3xl p-4 sm:p-5 border ${meta.border} space-y-2.5`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-lg ${meta.bg}`}
                          >
                            {meta.icon}
                            {isBn ? meta.labelBn : meta.labelEn}
                          </span>
                          {notice.pinned && (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-amber-400">
                              <Pin className="w-3 h-3" />
                              {isBn ? 'পিন করা' : 'Pinned'}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white leading-snug">
                          {notice.title}
                        </h3>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTogglePin(notice)}
                            aria-label="Toggle pin"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-amber-400 hover:bg-amber-500/10 cursor-pointer"
                          >
                            {notice.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ type: 'notice', id: notice.id })}
                            aria-label="Delete notice"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                      {notice.body}
                    </p>

                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 pt-1">
                      {notice.authorName} · {formatFirestoreDate(notice.createdAt, lang)}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Polls Section */}
      {(section === 'all' || section === 'polls') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-200 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#60A5FA]" />
              {isBn ? 'লাইভ মেস পোল ও ভোটিং' : 'Live Mess Polls'}
            </h2>
          </div>

          {sortedPolls.length === 0 ? (
            <div className="glass-card rounded-3xl p-8 text-center">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isBn
                  ? 'এখনো কোনো পোল তৈরি করা হয়নি। আজ কী রান্না হবে জানতে একটি পোল চালু করুন!'
                  : 'No polls yet. Launch a quick poll to decide tonight’s menu or house rules!'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {sortedPolls.map((poll) => {
                const votes = votesByPoll.get(poll.id) || [];
                const totalVotes = votes.length;
                const myVote = votes.find((v) => v.voterUid === currentUserUid);
                const canManage = isAdmin || poll.createdByUid === currentUserUid;
                const isOpen = poll.status === 'open';

                return (
                  <div
                    key={poll.id}
                    className="glass-card rounded-3xl p-4 sm:p-5 space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-lg ${
                              isOpen
                                ? 'bg-[#10B981]/15 text-emerald-500'
                                : 'bg-zinc-500/15 text-zinc-400'
                            }`}
                          >
                            {isOpen
                              ? isBn
                                ? 'ভোট চলছে'
                                : 'Open'
                              : isBn
                                ? 'বন্ধ'
                                : 'Closed'}
                          </span>
                          <span className="text-[11px] text-zinc-500 tabular-nums">
                            {totalVotes}/{activeMemberCount} {isBn ? 'ভোট' : 'votes'}
                          </span>
                        </div>
                        <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white leading-snug">
                          {poll.question}
                        </h3>
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTogglePollStatus(poll)}
                            aria-label={isOpen ? 'Close poll' : 'Reopen poll'}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            {isOpen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ type: 'poll', id: poll.id })}
                            aria-label="Delete poll"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      {poll.options.map((opt, idx) => {
                        const count = votes.filter((v) => v.optionIndex === idx).length;
                        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                        const selected = myVote?.optionIndex === idx;
                        const busy = votingKey === `${poll.id}_${idx}`;

                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={!isOpen || Boolean(votingKey)}
                            onClick={() => handleVote(poll, idx)}
                            className={`relative overflow-hidden w-full text-left rounded-xl border px-3.5 py-2.5 transition ${
                              selected
                                ? 'border-[#3B82F6]/60 bg-[#3B82F6]/10'
                                : 'border-black/[0.07] dark:border-white/[0.09] bg-black/[0.025] dark:bg-white/[0.03] hover:border-white/20'
                            } ${isOpen ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
                          >
                            <div
                              className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                                selected ? 'bg-[#3B82F6]/20' : 'bg-white/[0.06]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                            <div className="relative flex items-center justify-between gap-2 text-xs sm:text-[13px]">
                              <span className="flex items-center gap-2 min-w-0 font-medium text-zinc-900 dark:text-zinc-100">
                                {busy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#60A5FA] shrink-0" />
                                ) : selected ? (
                                  <Check className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
                                ) : null}
                                <span className="truncate">{opt}</span>
                              </span>
                              <span className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-300 shrink-0">
                                {count} ({pct}%)
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center justify-between">
                      <span>
                        {isBn ? 'তৈরি করেছেন:' : 'By'} {poll.createdByName}
                      </span>
                      <span>{formatFirestoreDate(poll.createdAt, lang)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
