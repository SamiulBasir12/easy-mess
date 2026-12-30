import React, { useEffect, useState } from 'react';
import { Clock, Globe, KeyRound, Loader2, LogOut, Moon, Plus, Save, Soup, Sun, Wallet } from 'lucide-react';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import {
  DEFAULT_MEAL_CUTOFF,
  saveMealCutoff,
  saveMessPaymentInfo,
  updateMessDetails,
  updateMyMemberProfile,
  updateUserProfile,
} from '../lib/messService';
import { Language, MealCutoffConfig, MessDoc, MessMember, UserMembership, UserProfile } from '../types';

interface SettingsTabProps {
  profile: UserProfile;
  mess: MessDoc;
  myMember: MessMember | undefined;
  memberships: UserMembership[];
  isAdmin: boolean;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  onSwitchMess: (messId: string) => void;
  onOpenOnboarding: (step: 'create' | 'join') => void;
  onSignOut: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  profile,
  mess,
  myMember,
  memberships,
  isAdmin,
  lang,
  onChangeLang,
  onSwitchMess,
  onOpenOnboarding,
  onSignOut,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const [messName, setMessName] = useState(mess.name);
  const [messDesc, setMessDesc] = useState(mess.description);
  const [currency, setCurrency] = useState(mess.currency);
  const [savingMess, setSavingMess] = useState(false);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [roomLabel, setRoomLabel] = useState(myMember?.roomLabel || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [cutoff, setCutoff] = useState<MealCutoffConfig>(mess.mealCutoff || DEFAULT_MEAL_CUTOFF);
  const [savingCutoff, setSavingCutoff] = useState(false);

  const [paymentInfo, setPaymentInfo] = useState(mess.paymentInfo || '');
  const [savingPayment, setSavingPayment] = useState(false);

  useEffect(() => {
    setMessName(mess.name);
    setMessDesc(mess.description);
    setCurrency(mess.currency);
    setCutoff(mess.mealCutoff || DEFAULT_MEAL_CUTOFF);
    setPaymentInfo(mess.paymentInfo || '');
  }, [mess.id, mess.name, mess.description, mess.currency, mess.mealCutoff, mess.paymentInfo]);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setRoomLabel(myMember?.roomLabel || '');
  }, [profile.displayName, myMember?.roomLabel]);

  const handleSaveCutoff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCutoff(true);
    try {
      await saveMealCutoff(mess.id, cutoff);
      onToast(isBn ? 'মিল কাট-অফ টাইম সংরক্ষিত হয়েছে!' : 'Meal cut-off times saved!');
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSavingCutoff(false);
    }
  };

  const handleSavePaymentInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayment(true);
    try {
      await saveMessPaymentInfo(mess.id, paymentInfo);
      onToast(isBn ? 'পেমেন্ট তথ্য সংরক্ষিত হয়েছে!' : 'Payment info saved!');
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleSaveMess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messName.trim().length < 2) return;
    setSavingMess(true);
    try {
      await updateMessDetails(mess.id, {
        name: messName.trim(),
        description: messDesc.trim(),
        currency: currency.trim() || '৳',
        oldInviteCode: mess.inviteCode,
      });
      onToast(t.savedSuccess);
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSavingMess(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSavingProfile(true);
    try {
      await updateUserProfile(profile.uid, { displayName: displayName.trim() });
      if (myMember) {
        await updateMyMemberProfile(mess.id, myMember.uid, {
          displayName: displayName.trim(),
          roomLabel: roomLabel.trim(),
        });
      }
      onToast(t.savedSuccess);
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-white tracking-tight">{t.settingsTitle}</h2>
        <p className="text-sm text-zinc-400 mt-0.5">{t.settingsSubtitle}</p>
      </div>

      {/* Language Preference */}
      <div className="p-6 glass-card rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Globe className="w-5 h-5 text-[#F43F5E] shrink-0" />
          <div>
            <h3 className="text-sm font-semibold text-white">{t.languagePref}</h3>
            <p className="text-xs text-zinc-400">English / বাংলা</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#09090B] border border-white/[0.08] rounded-lg w-fit">
          <button
            type="button"
            onClick={() => onChangeLang('en')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              lang === 'en' ? 'bg-[#E11D48] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('bn')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              lang === 'bn' ? 'bg-[#E11D48] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            বাংলা
          </button>
        </div>
      </div>

      {/* Profile Settings */}
      <form onSubmit={handleSaveProfile} className="p-6 glass-card rounded-2xl space-y-4">
        <h3 className="text-sm font-semibold text-white">{t.yourProfileTitle}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">{t.displayName}</label>
            <input
              type="text"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">{t.roomLabel}</label>
            <input
              type="text"
              maxLength={30}
              value={roomLabel}
              onChange={(e) => setRoomLabel(e.target.value)}
              placeholder={t.roomPlaceholder}
              className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white"
            />
          </div>
        </div>
        <div className="text-xs text-zinc-500">{profile.email}</div>
        <button
          type="submit"
          disabled={savingProfile}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors"
        >
          {savingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          {t.saveProfile}
        </button>
      </form>

      {/* Mess Details (Admin) */}
      {isAdmin && (
        <form onSubmit={handleSaveMess} className="p-6 glass-card rounded-2xl space-y-4">
          <h3 className="text-sm font-semibold text-white">{t.messInfoTitle}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1.5">{t.messNameLabel}</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={messName}
                onChange={(e) => setMessName(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">{t.currencyLabel}</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white"
              >
                <option value="৳">৳ (BDT)</option>
                <option value="₹">₹ (INR)</option>
                <option value="$">$ (USD)</option>
                <option value="£">£ (GBP)</option>
                <option value="€">€ (EUR)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">{t.messDescLabel}</label>
            <input
              type="text"
              maxLength={240}
              value={messDesc}
              onChange={(e) => setMessDesc(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={savingMess}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-medium rounded-lg transition-colors"
          >
            {savingMess ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {t.saveMessInfo}
          </button>
        </form>
      )}

      {/* Meal Cut-off Time Control (Admin) */}
      {isAdmin && (
        <form onSubmit={handleSaveCutoff} className="p-6 glass-card rounded-2xl space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  {isBn ? 'মিল অন/অফ কাট-অফ টাইম' : 'Meal Cut-off Times'}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {isBn
                    ? 'চালু করলে নির্ধারিত সময়ের পর সাধারণ সদস্যরা সেই বেলার মিল পরিবর্তন করতে পারবেন না।'
                    : 'When enabled, non-admin members cannot change a meal slot after its deadline.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={cutoff.enabled}
              onClick={() => setCutoff((c) => ({ ...c, enabled: !c.enabled }))}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                cutoff.enabled ? 'bg-emerald-500' : 'bg-zinc-700'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full bg-white shadow transform transition-transform ${
                  cutoff.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className={`grid grid-cols-1 sm:grid-cols-3 gap-3 transition-opacity ${cutoff.enabled ? 'opacity-100' : 'opacity-55'}`}>
            <div className="p-3 rounded-xl bg-amber-500/[0.06] border border-amber-500/20">
              <label className="flex items-center gap-1.5 text-xs font-medium text-amber-300 mb-1.5">
                <Sun className="w-3.5 h-3.5" />
                {isBn ? 'সকালের মিল' : 'Breakfast'}
              </label>
              <input
                type="time"
                value={cutoff.breakfast}
                onChange={(e) => setCutoff((c) => ({ ...c, breakfast: e.target.value }))}
                className="w-full px-2.5 py-1.5 bg-[#09090B] border border-white/10 rounded-lg text-sm font-mono text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="p-3 rounded-xl bg-blue-500/[0.06] border border-blue-500/20">
              <label className="flex items-center gap-1.5 text-xs font-medium text-blue-300 mb-1.5">
                <Soup className="w-3.5 h-3.5" />
                {isBn ? 'দুপুরের মিল' : 'Lunch'}
              </label>
              <input
                type="time"
                value={cutoff.lunch}
                onChange={(e) => setCutoff((c) => ({ ...c, lunch: e.target.value }))}
                className="w-full px-2.5 py-1.5 bg-[#09090B] border border-white/10 rounded-lg text-sm font-mono text-white focus:border-blue-400 focus:outline-none"
              />
            </div>

            <div className="p-3 rounded-xl bg-purple-500/[0.06] border border-purple-500/20">
              <label className="flex items-center gap-1.5 text-xs font-medium text-purple-300 mb-1.5">
                <Moon className="w-3.5 h-3.5" />
                {isBn ? 'রাতের মিল' : 'Dinner'}
              </label>
              <input
                type="time"
                value={cutoff.dinner}
                onChange={(e) => setCutoff((c) => ({ ...c, dinner: e.target.value }))}
                className="w-full px-2.5 py-1.5 bg-[#09090B] border border-white/10 rounded-lg text-sm font-mono text-white focus:border-purple-400 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingCutoff}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {savingCutoff ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {isBn ? 'কাট-অফ টাইম সেভ করুন' : 'Save Cut-off Times'}
          </button>
        </form>
      )}

      {/* Payment Info for WhatsApp Due Reminders (Admin) */}
      {isAdmin && (
        <form onSubmit={handleSavePaymentInfo} className="p-6 glass-card rounded-2xl space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                {isBn ? 'পেমেন্ট তথ্য (WhatsApp রিমাইন্ডারের জন্য)' : 'Payment Info (for WhatsApp Reminders)'}
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                {isBn
                  ? 'বিকাশ/নগদ/ব্যাংক নম্বর লিখে রাখলে বকেয়া তাগাদা মেসেজে এটি অটোমেটিক যুক্ত হবে।'
                  : 'Shown automatically inside one-click WhatsApp due reminder messages.'}
              </p>
            </div>
          </div>

          <input
            type="text"
            maxLength={160}
            value={paymentInfo}
            onChange={(e) => setPaymentInfo(e.target.value)}
            placeholder={isBn ? 'যেমন: bKash 017XXXXXXXX (Personal) · Nagad 018XXXXXXXX' : 'e.g., bKash 017XXXXXXXX (Personal) · Nagad 018XXXXXXXX'}
            className="w-full px-3.5 py-2.5 bg-[#09090B] border border-white/10 focus:border-emerald-500 focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600"
          />

          <button
            type="submit"
            disabled={savingPayment}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {savingPayment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {isBn ? 'পেমেন্ট তথ্য সেভ করুন' : 'Save Payment Info'}
          </button>
        </form>
      )}

      {/* Switch / Create / Join Mess */}
      <div className="p-6 glass-card rounded-2xl space-y-4">
        <h3 className="text-sm font-semibold text-white">{t.switchOrCreateMess}</h3>
        {memberships.length > 0 && (
          <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg overflow-hidden bg-[#09090B]">
            {memberships.map((m) => (
              <div key={m.messId} className="flex items-center justify-between px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-white">{m.messName}</div>
                  <div className="text-xs text-zinc-500">
                    {m.role === 'admin' ? t.roleAdmin : m.role === 'manager' ? t.roleManager : t.roleMember}
                    {m.messId === mess.id ? ` · ${isBn ? 'চালু আছে' : 'Current'}` : ''}
                  </div>
                </div>
                {m.messId !== mess.id && (
                  <button
                    type="button"
                    onClick={() => onSwitchMess(m.messId)}
                    className="px-3 py-1.5 text-xs font-medium rounded bg-white/[0.08] hover:bg-[#E11D48] text-white transition-colors"
                  >
                    {t.openMess}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onOpenOnboarding('create')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.createAnotherMess}
          </button>
          <button
            type="button"
            onClick={() => onOpenOnboarding('join')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 text-xs font-medium transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {t.joinAnotherMess}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/[0.04] hover:bg-[#E11D48]/20 text-zinc-400 hover:text-[#F43F5E] text-xs font-medium transition-colors ml-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.signOut}
          </button>
        </div>
      </div>
    </div>
  );
};
