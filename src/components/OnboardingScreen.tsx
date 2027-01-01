import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Globe, KeyRound, Loader2, LogOut, Plus, Users } from 'lucide-react';
import { extractInviteCodeFromInput } from '../lib/calculations';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import { createMessAtomic, joinMessAtomic, lookupInviteCode } from '../lib/messService';
import { InviteCodeDoc, Language, UserMembership, UserProfile } from '../types';

const BANNER_IMG = '/src/assets/images/mess_banner_dark_1798544425776.jpg';

interface OnboardingScreenProps {
  profile: UserProfile;
  memberships: UserMembership[];
  lang: Language;
  onToggleLang: () => void;
  onSignOut: () => void;
  onMessReady: (messId: string) => void;
  initialInviteCode?: string;
  initialStep?: 'choose' | 'create' | 'join';
  onCancel?: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  profile,
  memberships,
  lang,
  onToggleLang,
  onSignOut,
  onMessReady,
  initialInviteCode = '',
  initialStep = 'choose',
  onCancel,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const [step, setStep] = useState<'choose' | 'create' | 'join'>(
    initialInviteCode ? 'join' : initialStep,
  );
  const [messName, setMessName] = useState('');
  const [messDesc, setMessDesc] = useState('');
  const [currency, setCurrency] = useState('৳');
  const [roomLabel, setRoomLabel] = useState('');

  const [inviteInput, setInviteInput] = useState(initialInviteCode);
  const [foundInvite, setFoundInvite] = useState<InviteCodeDoc | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [bannerFailed, setBannerFailed] = useState(false);

  // Auto-resolve invite code when coming from an invite link (?join=CODE)
  useEffect(() => {
    if (!initialInviteCode) return;
    let active = true;
    const resolve = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await lookupInviteCode(initialInviteCode);
        if (!active) return;
        if (!res) {
          setError(t.invalidInviteCode);
        } else if (!res.active) {
          setError(t.inactiveInviteCode);
        } else {
          setFoundInvite(res);
        }
      } catch (err) {
        if (active) setError(parseFirestoreErrorMessage(err, isBn));
      } finally {
        if (active) setLoading(false);
      }
    };
    resolve();
    return () => {
      active = false;
    };
  }, [initialInviteCode, isBn, t.inactiveInviteCode, t.invalidInviteCode]);

  const handleCreateMess = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (messName.trim().length < 2) {
      setError(isBn ? 'মেসের নাম কমপক্ষে ২ অক্ষরের হতে হবে।' : 'Mess name must be at least 2 characters.');
      return;
    }
    setLoading(true);
    try {
      const { messId } = await createMessAtomic({
        uid: profile.uid,
        displayName: profile.displayName,
        messName: messName.trim(),
        description: messDesc.trim(),
        currency: currency.trim() || '৳',
        roomLabel: roomLabel.trim(),
        photoURL: profile.photoURL,
        username: profile.username,
        aboutMe: profile.aboutMe,
        memberCode: profile.memberCode,
        privacy: profile.privacy,
      });
      onMessReady(messId);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err, isBn));
    } finally {
      setLoading(false);
    }
  };

  const handleLookupInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFoundInvite(null);
    const code = extractInviteCodeFromInput(inviteInput);
    if (code.length < 6) {
      setError(t.invalidInviteCode);
      return;
    }
    setLoading(true);
    try {
      const res = await lookupInviteCode(code);
      if (!res) {
        setError(t.invalidInviteCode);
      } else if (!res.active) {
        setError(t.inactiveInviteCode);
      } else {
        setFoundInvite(res);
      }
    } catch (err) {
      setError(parseFirestoreErrorMessage(err, isBn));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmJoin = async () => {
    if (!foundInvite) return;
    setError('');
    setLoading(true);
    try {
      const messId = await joinMessAtomic({
        uid: profile.uid,
        displayName: profile.displayName,
        roomLabel: roomLabel.trim(),
        invite: foundInvite,
        photoURL: profile.photoURL,
        username: profile.username,
        aboutMe: profile.aboutMe,
        memberCode: profile.memberCode,
        privacy: profile.privacy,
      });
      onMessReady(messId);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err, isBn));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-screen app-ambient-bg text-zinc-100 flex flex-col ${isBn ? 'lang-bn' : ''}`}>
      {/* Clean single-row header */}
      <header className="flex items-center justify-between gap-4 px-6 sm:px-10 py-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-3 shrink-0">
          <img
            src="/easy-mess-icon.png"
            alt="Easy Mess"
            className="w-8 h-8 rounded-lg object-cover shadow-md shadow-[#0F766E]/30 shrink-0"
          />
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">{t.brandName}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors whitespace-nowrap"
            >
              {t.backToOptions}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" />
            {t.switchLanguage}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-white transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.signOut}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-10 sm:py-14">
        {/* Visual Header Banner */}
        <div className="relative rounded-2xl overflow-hidden border border-white/[0.08] mb-10 bg-[#111115]">
          {!bannerFailed ? (
            <img
              src={BANNER_IMG}
              alt="Dark minimalist spice bowls and rice on black slate"
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="w-full h-44 sm:h-52 object-cover opacity-65"
            />
          ) : (
            <div className="w-full h-44 sm:h-52 bg-[radial-gradient(ellipse_at_right,rgba(225,29,72,0.22),transparent_65%),#111115]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/70 to-transparent flex flex-col justify-center px-7 sm:px-10">
            <p className="text-xs font-medium text-[#F43F5E] mb-1.5">
              {t.welcomePrefix} {profile.displayName}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2 max-w-lg" style={{ textWrap: 'balance' }}>
              {t.onboardingTitle}
            </h1>
            <p className="text-sm text-zinc-300 max-w-md leading-relaxed">{t.onboardingSubtitle}</p>
          </div>
        </div>

        {step === 'choose' && (
          <div className="space-y-8">
            <div className="grid sm:grid-cols-2 gap-5">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('create');
                }}
                className="text-left p-7 glass-card rounded-2xl hover:border-[#E11D48]/60 transition-colors group"
              >
                <div className="w-11 h-11 rounded-lg bg-[#E11D48]/15 text-[#F43F5E] flex items-center justify-center mb-5">
                  <Plus className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-semibold text-white mb-2 flex items-center justify-between">
                  {t.createMessTitle}
                  <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-[#F43F5E] transition-colors" />
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">{t.createMessDesc}</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('join');
                }}
                className="text-left p-7 glass-card rounded-2xl hover:border-[#E11D48]/60 transition-colors group"
              >
                <div className="w-11 h-11 rounded-lg bg-white/[0.06] text-zinc-200 flex items-center justify-center mb-5">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-semibold text-white mb-2 flex items-center justify-between">
                  {t.joinMessTitle}
                  <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-[#F43F5E] transition-colors" />
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">{t.joinMessDesc}</p>
              </button>
            </div>

            {memberships.length > 0 && (
              <div className="pt-4 border-t border-white/[0.08]">
                <h3 className="text-sm font-medium text-zinc-300 mb-3">{t.yourMesses}</h3>
                <div className="divide-y divide-white/[0.06] bg-[#111115] border border-white/[0.08] rounded-xl overflow-hidden">
                  {memberships.map((m) => (
                    <div key={m.messId} className="flex items-center justify-between px-5 py-4">
                      <div>
                        <div className="text-sm font-semibold text-white">{m.messName}</div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          {m.role === 'admin' ? t.roleAdmin : m.role === 'manager' ? t.roleManager : t.roleMember}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onMessReady(m.messId)}
                        className="px-4 py-2 text-xs font-medium rounded-lg bg-white/[0.06] hover:bg-[#E11D48] text-white transition-colors whitespace-nowrap"
                      >
                        {t.openMess}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {step === 'create' && (
          <div className="max-w-lg mx-auto bg-[#111115] border border-white/[0.08] rounded-xl p-7">
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep('choose');
              }}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white mb-5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.backToOptions}
            </button>

            <h2 className="text-xl font-bold text-white mb-1">{t.createMessTitle}</h2>
            <p className="text-sm text-zinc-400 mb-6">{t.createMessDesc}</p>

            <form onSubmit={handleCreateMess} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5" htmlFor="mess-name">
                  {t.messNameLabel}
                </label>
                <input
                  id="mess-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={messName}
                  onChange={(e) => setMessName(e.target.value)}
                  placeholder={t.messNamePlaceholder}
                  className="w-full px-3.5 py-2.5 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5" htmlFor="mess-desc">
                  {t.messDescLabel}
                </label>
                <input
                  id="mess-desc"
                  type="text"
                  maxLength={240}
                  value={messDesc}
                  onChange={(e) => setMessDesc(e.target.value)}
                  placeholder={t.messDescPlaceholder}
                  className="w-full px-3.5 py-2.5 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5" htmlFor="mess-currency">
                    {t.currencyLabel}
                  </label>
                  <select
                    id="mess-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white"
                  >
                    <option value="৳">৳ (BDT)</option>
                    <option value="₹">₹ (INR)</option>
                    <option value="$">$ (USD)</option>
                    <option value="£">£ (GBP)</option>
                    <option value="€">€ (EUR)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5" htmlFor="creator-room">
                    {t.roomLabel}
                  </label>
                  <input
                    id="creator-room"
                    type="text"
                    maxLength={30}
                    value={roomLabel}
                    onChange={(e) => setRoomLabel(e.target.value)}
                    placeholder={t.roomPlaceholder}
                    className="w-full px-3.5 py-2.5 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600"
                  />
                </div>
              </div>

              {error && <p className="text-xs text-[#F43F5E]">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors mt-2"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {t.createMessBtn}
              </button>
            </form>
          </div>
        )}

        {step === 'join' && (
          <div className="max-w-lg mx-auto bg-[#111115] border border-white/[0.08] rounded-xl p-7">
            <button
              type="button"
              onClick={() => {
                setError('');
                setFoundInvite(null);
                setStep('choose');
              }}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white mb-5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.backToOptions}
            </button>

            <h2 className="text-xl font-bold text-white mb-1">{t.joinMessTitle}</h2>
            <p className="text-sm text-zinc-400 mb-6">{t.joinMessDesc}</p>

            <form onSubmit={handleLookupInvite} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5" htmlFor="invite-code">
                  {t.inviteCodeLabel}
                </label>
                <div className="flex gap-2">
                  <input
                    id="invite-code"
                    type="text"
                    required
                    value={inviteInput}
                    onChange={(e) => {
                      setInviteInput(e.target.value);
                      setFoundInvite(null);
                      setError('');
                    }}
                    placeholder={t.inviteCodePlaceholder}
                    className="flex-1 min-w-0 px-3.5 py-2.5 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm font-mono text-white placeholder:text-zinc-600"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2.5 bg-white/[0.08] hover:bg-white/[0.14] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : t.joinMessBtn}
                  </button>
                </div>
              </div>
            </form>

            {error && <p className="text-xs text-[#F43F5E] mt-4">{error}</p>}

            {foundInvite && (
              <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#E11D48]/15 text-[#F43F5E] flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs text-emerald-400 font-medium">{t.inviteFoundPrefix}</p>
                    <p className="text-lg font-semibold text-white">{foundInvite.messName}</p>
                    <p className="text-xs font-mono text-zinc-400 mt-0.5">{foundInvite.code}</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5" htmlFor="join-room">
                    {t.roomLabel}
                  </label>
                  <input
                    id="join-room"
                    type="text"
                    maxLength={30}
                    value={roomLabel}
                    onChange={(e) => setRoomLabel(e.target.value)}
                    placeholder={t.roomPlaceholder}
                    className="w-full px-3.5 py-2.5 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600"
                  />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleConfirmJoin}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {t.confirmJoinBtn}
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
