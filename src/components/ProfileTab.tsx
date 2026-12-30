import React, { useEffect, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  DoorOpen,
  History,
  Loader2,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
  Utensils,
  Wallet,
} from 'lucide-react';
import {
  Language,
  MemberRole,
  MemberSummary,
  MessDoc,
  MessMember,
  ProfilePrivacy,
  UserProfile,
} from '../types';
import { formatMoney, formatNumber } from '../lib/calculations';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { CATEGORY_LABELS, formatMonthLabel, Translations } from '../lib/i18n';
import {
  fetchMemberHistory,
  MemberHistoryPayload,
} from '../lib/memberHistory';
import {
  DEFAULT_PRIVACY,
  formatFirestoreDate,
  generateMemberCode,
  savePersonalProfileAtomic,
  uploadProfilePhoto,
} from '../lib/messService';
import { MemberAvatar } from './MemberAvatar';

interface ProfileTabProps {
  profile: UserProfile;
  myMember: MessMember;
  mess: MessDoc;
  mySummary: MemberSummary | null;
  selectedMonth: string;
  currency: string;
  lang: Language;
  t: Translations;
  onProfileUpdated: (next: UserProfile) => void;
}

function getRoleLabel(role: MemberRole, t: Translations): string {
  if (role === 'admin') return t.roleAdmin;
  if (role === 'manager') return t.roleManager;
  return t.roleMember;
}

interface PrivacyToggleRowProps {
  icon: React.ReactNode;
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  note?: string;
}

const PrivacyToggleRow: React.FC<PrivacyToggleRowProps> = ({
  icon,
  label,
  checked,
  onChange,
  note,
}) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    role="switch"
    aria-checked={checked}
    className="w-full flex items-center justify-between gap-4 px-4 py-3.5 rounded-2xl bg-zinc-900/[0.03] dark:bg-white/[0.03] hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.06] border border-zinc-200/80 dark:border-white/[0.06] transition text-left cursor-pointer"
  >
    <div className="flex items-start gap-3 min-w-0">
      <div className="w-8 h-8 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0 mt-0.5">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
          {label}
        </p>
        {note && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{note}</p>
        )}
      </div>
    </div>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
        checked ? 'bg-[#10B981]' : 'bg-zinc-300 dark:bg-zinc-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

export const ProfileTab: React.FC<ProfileTabProps> = ({
  profile,
  myMember,
  mess,
  mySummary,
  selectedMonth,
  currency,
  lang,
  t,
  onProfileUpdated,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const memberCode = profile.memberCode || myMember.memberCode || generateMemberCode(profile.uid);

  const [displayName, setDisplayName] = useState(profile.displayName || myMember.displayName || '');
  const [username, setUsername] = useState(profile.username || myMember.username || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [roomLabel, setRoomLabel] = useState(myMember.roomLabel || '');
  const [aboutMe, setAboutMe] = useState(profile.aboutMe || myMember.aboutMe || '');
  const [photoURL, setPhotoURL] = useState(profile.photoURL || myMember.photoURL || '');
  const [privacy, setPrivacy] = useState<ProfilePrivacy>({
    ...DEFAULT_PRIVACY,
    ...(profile.privacy || myMember.privacy || {}),
  });

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [history, setHistory] = useState<MemberHistoryPayload | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historySubTab, setHistorySubTab] = useState<'monthly' | 'transactions'>('monthly');

  useEffect(() => {
    setDisplayName(profile.displayName || myMember.displayName || '');
    setUsername(profile.username || myMember.username || '');
    setPhone(profile.phone || '');
    setRoomLabel(myMember.roomLabel || '');
    setAboutMe(profile.aboutMe || myMember.aboutMe || '');
    setPhotoURL(profile.photoURL || myMember.photoURL || '');
    setPrivacy({
      ...DEFAULT_PRIVACY,
      ...(profile.privacy || myMember.privacy || {}),
    });
  }, [profile, myMember]);

  useEffect(() => {
    let active = true;
    setHistoryLoading(true);
    fetchMemberHistory(mess.id, profile.uid)
      .then((res) => {
        if (active) setHistory(res);
      })
      .catch(() => {
        if (active) setHistory({ monthlyRows: [], transactions: [] });
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mess.id, profile.uid]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    setFeedback(null);
    try {
      const downloadUrl = await uploadProfilePhoto(profile.uid, file);
      setPhotoURL(downloadUrl);
      const updated = await savePersonalProfileAtomic({
        uid: profile.uid,
        email: profile.email,
        activeMessId: mess.id,
        displayName: displayName || profile.displayName,
        username,
        phone,
        aboutMe,
        roomLabel,
        photoURL: downloadUrl,
        memberCode,
        privacy,
      });
      onProfileUpdated({ ...profile, ...updated, language: profile.language });
      setFeedback({ type: 'ok', text: t.photoUpdated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.startsWith('STORAGE_ERROR:')) {
        setFeedback({ type: 'err', text: t.storageNotEnabled });
      } else {
        setFeedback({ type: 'err', text: parseFirestoreErrorMessage(err, lang === 'bn') });
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await savePersonalProfileAtomic({
        uid: profile.uid,
        email: profile.email,
        activeMessId: mess.id,
        displayName,
        username,
        phone,
        aboutMe,
        roomLabel,
        photoURL,
        memberCode,
        privacy,
      });
      onProfileUpdated({ ...profile, ...updated, language: profile.language });
      setFeedback({ type: 'ok', text: t.profileSaved });
    } catch (err) {
      setFeedback({ type: 'err', text: parseFirestoreErrorMessage(err, lang === 'bn') });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyMemberId = async () => {
    try {
      await navigator.clipboard.writeText(memberCode);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  const roleLabel = getRoleLabel(myMember.role, t);
  const bal = mySummary?.balance ?? 0;
  const chartData = (history?.monthlyRows || [])
    .slice(0, 6)
    .reverse()
    .map((r) => ({
      name: formatMonthLabel(r.month, lang).slice(0, 3),
      deposited: r.deposited,
      cost: r.totalCost,
    }));

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Profile Banner */}
      <section className="glass-hero rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#FF5A5F]/15 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#3B82F6]/10 blur-3xl pointer-events-none"
        />

        <div className="relative flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="relative shrink-0 self-start">
            <MemberAvatar
              name={displayName || profile.displayName}
              seed={profile.uid}
              photoURL={photoURL}
              size="2xl"
              className="ring-2 ring-white/20 shadow-2xl"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              title={t.uploadPhoto}
              className="absolute -bottom-1.5 -right-1.5 w-9 h-9 rounded-2xl bg-[#FF5A5F] hover:bg-[#ff464c] text-white shadow-lg flex items-center justify-center transition cursor-pointer disabled:opacity-60"
            >
              {uploadingPhoto ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight truncate">
                {profile.displayName}
              </h2>
              {username && (
                <span className="text-sm font-medium text-[#3B82F6]">@{username}</span>
              )}
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-[#FF5A5F]">{roleLabel}</span>
              <span className="text-zinc-400">·</span>
              <span>{mess.name}</span>
              <span className="text-zinc-400">·</span>
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="w-3.5 h-3.5 opacity-70" />
                {t.joiningDateLabel} {formatFirestoreDate(myMember.joinedAt, lang)}
              </span>
            </p>

            {aboutMe && (
              <p className="text-sm text-zinc-600 dark:text-zinc-300/90 mt-3 max-w-2xl leading-relaxed">
                {aboutMe}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 mt-4">
              <button
                type="button"
                onClick={handleCopyMemberId}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900/[0.05] dark:bg-white/[0.07] hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.12] border border-zinc-200 dark:border-white/10 text-xs font-mono font-semibold text-zinc-900 dark:text-zinc-100 transition cursor-pointer"
              >
                <span className="text-zinc-500 dark:text-zinc-400 font-sans font-medium">
                  {t.memberIdLabel}:
                </span>
                {memberCode}
                {copiedId ? (
                  <Check className="w-3.5 h-3.5 text-[#10B981]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 opacity-70" />
                )}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FF5A5F]/12 hover:bg-[#FF5A5F]/20 text-[#FF5A5F] text-xs font-semibold transition cursor-pointer disabled:opacity-60"
              >
                {uploadingPhoto ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                {uploadingPhoto ? t.uploadingPhoto : t.uploadPhoto}
              </button>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-2">
              {t.photoUploadHint}
            </p>
          </div>
        </div>

        {/* Live Month Financial Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6 pt-6 border-t border-zinc-200/80 dark:border-white/[0.08]">
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400">
              {t.colMeals}
            </p>
            <p className="text-lg font-bold font-mono tabular-nums text-zinc-900 dark:text-white mt-0.5">
              {formatNumber(mySummary?.totalMeals ?? 0)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400">
              {t.colDeposited}
            </p>
            <p className="text-lg font-bold font-mono tabular-nums text-[#10B981] mt-0.5">
              {formatMoney(mySummary?.confirmedDeposits ?? 0, currency)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400">
              {t.colMealCost}
            </p>
            <p className="text-lg font-bold font-mono tabular-nums text-zinc-900 dark:text-white mt-0.5">
              {formatMoney(mySummary?.mealCost ?? 0, currency)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400">
              {t.otherExpensesLabel}
            </p>
            <p className="text-lg font-bold font-mono tabular-nums text-zinc-900 dark:text-white mt-0.5">
              {formatMoney(mySummary?.fixedCost ?? 0, currency)}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400">
              {t.colBalance} · {formatMonthLabel(selectedMonth, lang).slice(0, 3)}
            </p>
            <p
              className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                bal > 0
                  ? 'text-[#10B981]'
                  : bal < 0
                    ? 'text-[#FF5A5F]'
                    : 'text-zinc-900 dark:text-zinc-100'
              }`}
            >
              {bal > 0 ? '+' : ''}
              {formatMoney(bal, currency)}
            </p>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 px-4 py-3 rounded-2xl text-sm border ${
            feedback.type === 'ok'
              ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]'
              : 'bg-[#FF5A5F]/10 border-[#FF5A5F]/30 text-[#FF5A5F]'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Edit Profile + Privacy Controls */}
      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-zinc-900 dark:text-white">{t.editProfile}</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t.sharedProfileNote}
              </p>
            </div>
            <UserCheck className="w-5 h-5 text-[#FF5A5F] shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <label className="block">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {t.fullNameLabel}
              </span>
              <input
                type="text"
                required
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/[0.04] dark:bg-white/[0.05] border border-zinc-200 dark:border-white/10 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A5F]/40"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {t.usernameLabel}
              </span>
              <div className="mt-1.5 relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-400">
                  @
                </span>
                <input
                  type="text"
                  maxLength={30}
                  value={username}
                  onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9._-]/g, ''))}
                  placeholder={t.usernamePlaceholder}
                  className="w-full pl-7 pr-3.5 py-2.5 rounded-xl bg-zinc-900/[0.04] dark:bg-white/[0.05] border border-zinc-200 dark:border-white/10 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A5F]/40"
                />
              </div>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300 inline-flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-[#10B981]" />
                {t.emailLabel}
              </span>
              <input
                type="email"
                readOnly
                value={profile.email}
                className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/[0.02] dark:bg-white/[0.02] border border-zinc-200/70 dark:border-white/[0.07] text-sm text-zinc-500 dark:text-zinc-400 cursor-not-allowed"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {t.phonePrivateLabel}
              </span>
              <input
                type="tel"
                maxLength={24}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.phonePlaceholder}
                className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/[0.04] dark:bg-white/[0.05] border border-zinc-200 dark:border-white/10 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A5F]/40"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {t.roomLabel}
              </span>
              <input
                type="text"
                maxLength={30}
                value={roomLabel}
                onChange={(e) => setRoomLabel(e.target.value)}
                placeholder={t.roomPlaceholder}
                className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/[0.04] dark:bg-white/[0.05] border border-zinc-200 dark:border-white/10 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A5F]/40"
              />
            </label>

            <label className="block sm:col-span-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  {t.aboutMeLabel}
                </span>
                <span className="text-[11px] font-mono text-zinc-400">
                  {aboutMe.length}/300
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={300}
                value={aboutMe}
                onChange={(e) => setAboutMe(e.target.value)}
                placeholder={t.aboutMePlaceholder}
                className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/[0.04] dark:bg-white/[0.05] border border-zinc-200 dark:border-white/10 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A5F]/40 resize-none"
              />
            </label>
          </div>
        </div>

        {/* Privacy Panel */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-zinc-900 dark:text-white">
                  {t.privacySettingsTitle}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  {t.privacySettingsDesc}
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#10B981] shrink-0" />
            </div>

            <div className="space-y-2.5 pt-1">
              <PrivacyToggleRow
                icon={<Mail className="w-4 h-4" />}
                label={t.showEmailLabel}
                note={t.privacyPrivateNote}
                checked={privacy.showEmail}
                onChange={(val) => setPrivacy((p) => ({ ...p, showEmail: val }))}
              />
              <PrivacyToggleRow
                icon={<Phone className="w-4 h-4" />}
                label={t.showPhoneLabel}
                note={t.privacyPrivateNote}
                checked={privacy.showPhone}
                onChange={(val) => setPrivacy((p) => ({ ...p, showPhone: val }))}
              />
              <PrivacyToggleRow
                icon={<UserCheck className="w-4 h-4" />}
                label={t.showAboutMeLabel}
                checked={privacy.showAboutMe}
                onChange={(val) => setPrivacy((p) => ({ ...p, showAboutMe: val }))}
              />
              <PrivacyToggleRow
                icon={<DoorOpen className="w-4 h-4" />}
                label={t.showRoomLabel}
                checked={privacy.showRoom}
                onChange={(val) => setPrivacy((p) => ({ ...p, showRoom: val }))}
              />
              <PrivacyToggleRow
                icon={<History className="w-4 h-4" />}
                label={t.showHistoryLabel}
                checked={privacy.showHistory}
                onChange={(val) => setPrivacy((p) => ({ ...p, showHistory: val }))}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-2xl bg-[#FF5A5F] hover:bg-[#ff464c] text-white text-sm font-bold shadow-lg shadow-[#FF5A5F]/20 inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {t.saveProfile}
          </button>
        </div>
      </form>

      {/* Monthly & Transaction History */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white">
              {historySubTab === 'monthly' ? t.monthlyHistoryTitle : t.transactionHistoryTitle}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{mess.name}</p>
          </div>

          <div className="inline-flex rounded-xl p-1 bg-zinc-900/[0.05] dark:bg-white/[0.06] self-start">
            <button
              type="button"
              onClick={() => setHistorySubTab('monthly')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                historySubTab === 'monthly'
                  ? 'bg-[#FF5A5F] text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {t.monthlyHistoryTitle}
            </button>
            <button
              type="button"
              onClick={() => setHistorySubTab('transactions')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                historySubTab === 'transactions'
                  ? 'bg-[#FF5A5F] text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {t.transactionHistoryTitle}
            </button>
          </div>
        </div>

        {historyLoading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-zinc-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            {t.loadingText}
          </div>
        ) : historySubTab === 'monthly' ? (
          !history || history.monthlyRows.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {t.noDataYet}
            </p>
          ) : (
            <div className="space-y-5">
              {chartData.length > 0 && (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          background: '#141418',
                          border: '1px solid rgba(255,255,255,0.1)',
                          borderRadius: '14px',
                          color: '#fff',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="deposited" name={t.colDeposited} fill="#10B981" radius={[8, 8, 0, 0]} maxBarSize={32} />
                      <Bar dataKey="cost" name={t.colTotalCost} fill="#FF5A5F" radius={[8, 8, 0, 0]} maxBarSize={32} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
                      <th className="py-2.5 pr-4">{t.monthLabel}</th>
                      <th className="py-2.5 px-3 text-right">{t.colMeals}</th>
                      <th className="py-2.5 px-3 text-right">{t.colMealCost}</th>
                      <th className="py-2.5 px-3 text-right">{t.otherExpensesLabel}</th>
                      <th className="py-2.5 px-3 text-right">{t.colDeposited}</th>
                      <th className="py-2.5 pl-3 text-right">{t.colBalance}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.05]">
                    {history.monthlyRows.map((row) => (
                      <tr key={row.month} className="hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                          {formatMonthLabel(row.month, lang)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          {formatNumber(row.meals)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          {formatMoney(row.mealCost, currency)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          {formatMoney(row.fixedCost, currency)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#10B981]">
                          {formatMoney(row.deposited, currency)}
                        </td>
                        <td
                          className={`py-3 pl-3 text-right font-mono tabular-nums font-bold ${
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
            </div>
          )
        ) : !history || history.transactions.length === 0 ? (
          <p className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            {t.noTransactionsYet}
          </p>
        ) : (
          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] max-h-96 overflow-y-auto pr-1">
            {history.transactions.map((tx) => (
              <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      tx.type === 'deposit'
                        ? 'bg-[#10B981]/12 text-[#10B981]'
                        : tx.type === 'expense'
                          ? 'bg-[#FF5A5F]/12 text-[#FF5A5F]'
                          : 'bg-[#3B82F6]/12 text-[#3B82F6]'
                    }`}
                  >
                    {tx.type === 'deposit' ? (
                      <Wallet className="w-4 h-4" />
                    ) : tx.type === 'expense' ? (
                      <ShoppingBag className="w-4 h-4" />
                    ) : (
                      <Utensils className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {tx.type === 'deposit'
                        ? `${t.txDeposit} · ${tx.title}`
                        : tx.type === 'expense'
                          ? tx.title
                          : `${t.txMeal} · ${tx.title}`}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {tx.date}
                      {tx.type === 'expense' && tx.detail in CATEGORY_LABELS
                        ? ` · ${CATEGORY_LABELS[tx.detail as keyof typeof CATEGORY_LABELS][lang]}`
                        : tx.detail
                          ? ` · ${tx.detail}`
                          : ''}
                      {tx.status === 'pending' ? ` · ${t.pending}` : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                    tx.type === 'deposit'
                      ? 'text-[#10B981]'
                      : tx.type === 'expense'
                        ? 'text-[#FF5A5F]'
                        : 'text-[#3B82F6]'
                  }`}
                >
                  {tx.type === 'meal'
                    ? `${formatNumber(tx.amountOrCount)} ${t.colMeals.toLowerCase()}`
                    : `${tx.type === 'deposit' ? '+' : ''}${formatMoney(tx.amountOrCount, currency)}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
