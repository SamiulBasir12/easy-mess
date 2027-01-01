import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { ArrowRight, CheckCircle2, Globe, Loader2, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import { Language } from '../types';

const HERO_IMG = '/src/assets/images/auth_hero_dining_1798544426114.jpg';

interface AuthScreenProps {
  lang: Language;
  onToggleLang: () => void;
  unverifiedUser: User | null;
  onVerifiedRefresh: () => Promise<void>;
  pendingInviteCode: string;
}

function mapAuthError(err: unknown, isBn: boolean, fallbackNotEnabled: string): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') return fallbackNotEnabled;
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return isBn ? 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।' : 'Invalid email or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return isBn ? 'এই ইমেইল দিয়ে ইতিমধ্যেই অ্যাকাউন্ট খোলা আছে।' : 'An account with this email already exists.';
  }
  if (code === 'auth/weak-password') {
    return isBn ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return isBn ? 'লগইন পপআপ বন্ধ করা হয়েছে।' : 'Sign-in window was closed before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return isBn
      ? 'ব্রাউজার পপআপ ব্লক করেছে। অনুগ্রহ করে পপআপ অনুমতি দিন।'
      : 'Pop-up blocked by browser. Please allow pop-ups and try again.';
  }
  if (code === 'auth/too-many-requests') {
    return isBn
      ? 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
      : 'Too many attempts. Please wait a moment and try again.';
  }
  return err instanceof Error ? err.message : isBn ? 'লগইন ব্যর্থ হয়েছে।' : 'Authentication failed.';
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  lang,
  onToggleLang,
  unverifiedUser,
  onVerifiedRefresh,
  pendingInviteCode,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(mapAuthError(err, isBn, t.authEmailNotEnabled));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim() || !password) return;
    setLoading(true);
    try {
      if (mode === 'signup') {
        if (!name.trim()) {
          setError(isBn ? 'অনুগ্রহ করে আপনার নাম লিখুন।' : 'Please enter your full name.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim().slice(0, 60) });
        await sendEmailVerification(cred.user);
        setNotice(t.verificationSent);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setError(mapAuthError(err, isBn, t.authEmailNotEnabled));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setNotice('');
    if (!email.trim()) {
      setError(isBn ? 'আগে আপনার ইমেইল ঠিকানা লিখুন।' : 'Enter your email address first.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice(t.resetEmailSent);
    } catch (err) {
      setError(mapAuthError(err, isBn, t.authEmailNotEnabled));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser) return;
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await sendEmailVerification(unverifiedUser);
      setNotice(t.verificationSent);
    } catch (err) {
      setError(mapAuthError(err, isBn, t.authEmailNotEnabled));
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshVerified = async () => {
    setError('');
    setLoading(true);
    try {
      await onVerifiedRefresh();
      if (auth.currentUser && !auth.currentUser.emailVerified) {
        setError(
          isBn
            ? 'ইমেইল এখনো ভেরিফাই হয়নি। ইনবক্স বা স্প্যাম ফোল্ডার চেক করে লিংকে ক্লিক করুন।'
            : 'Email is not verified yet. Check your inbox or spam folder and click the link first.',
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-screen app-ambient-bg text-zinc-100 grid lg:grid-cols-12 items-stretch ${isBn ? 'lang-bn' : ''}`}>
      {/* Editorial Dark & Crimson Showcase Column */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 overflow-hidden bg-[#0E0E11] flex-col justify-between p-12 border-r border-white/[0.08]">
        {!imgFailed ? (
          <img
            src={HERO_IMG}
            alt="Easy Mess shared dining table in dark obsidian and crimson light"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-70"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(225,29,72,0.22),transparent_60%),linear-gradient(160deg,#09090B_0%,#141419_100%)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/55 to-[#09090B]/35" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/easy-mess-icon.png"
              alt="Easy Mess"
              className="w-9 h-9 rounded-xl object-cover shadow-lg shadow-[#0F766E]/30 shrink-0"
            />
            <span className="text-xl font-bold tracking-tight text-white whitespace-nowrap">{t.brandName}</span>
          </div>
          <span className="text-xs text-zinc-300 tracking-wide">{t.tagline}</span>
        </div>

        <div className="relative z-10 max-w-xl">
          <h1
            className="text-4xl xl:text-5xl font-bold tracking-tight text-white leading-[1.12] mb-5"
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
          >
            {t.authHeadline}
          </h1>
          <p className="text-base text-zinc-300 leading-relaxed mb-8">{t.authSubheadline}</p>

          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15 text-sm">
            <div>
              <div className="font-mono tabular-nums text-white font-semibold mb-1">
                {isBn ? 'অটো রেট' : 'Live Rate'}
              </div>
              <div className="text-xs text-zinc-400">
                {isBn ? 'বাজার / মোট মিল' : 'Expense / Meals'}
              </div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-white font-semibold mb-1">
                {isBn ? 'রোল সিস্টেম' : 'Admin & Member'}
              </div>
              <div className="text-xs text-zinc-400">
                {isBn ? 'নিরাপদ অনুমতি' : 'Scoped access'}
              </div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-white font-semibold mb-1">
                {isBn ? 'বাংলা ও ইংরেজি' : 'BN & EN'}
              </div>
              <div className="text-xs text-zinc-400">
                {isBn ? 'মাসিক রিপোর্টসহ' : 'With CSV & print'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Auth Form Column */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col min-h-screen">
        <div className="flex items-center justify-between px-6 sm:px-10 py-5 border-b border-white/[0.06] lg:border-b-0">
          <div className="flex items-center gap-2.5 lg:hidden">
            <img
              src="/easy-mess-icon.png"
              alt="Easy Mess"
              className="w-8 h-8 rounded-lg object-cover shadow-md shadow-[#0F766E]/30 shrink-0"
            />
            <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">{t.brandName}</span>
          </div>
          <div className="hidden lg:block" />
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5" />
            {t.switchLanguage}
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 sm:px-12 py-10">
          <div className="w-full max-w-sm">
            {pendingInviteCode && (
              <div className="mb-6 pb-4 border-b border-[#E11D48]/30 text-sm text-zinc-300">
                <span className="text-[#F43F5E] font-medium">
                  {isBn ? 'ইনভাইট কোড পাওয়া গেছে:' : 'Invite code detected:'}
                </span>{' '}
                <span className="font-mono font-semibold text-white">{pendingInviteCode}</span>
                <p className="text-xs text-zinc-400 mt-1">
                  {isBn
                    ? 'মেসে যুক্ত হতে নিচে সাইন ইন বা অ্যাকাউন্ট তৈরি করুন।'
                    : 'Sign in or create an account below to join this mess.'}
                </p>
              </div>
            )}

            {unverifiedUser ? (
              <div className="bg-[#111115] border border-white/[0.08] rounded-xl p-6">
                <div className="w-11 h-11 rounded-lg bg-[#E11D48]/15 text-[#F43F5E] flex items-center justify-center mb-4">
                  <MailCheck className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-semibold text-white mb-2">{t.verifyEmailTitle}</h2>
                <p className="text-sm text-zinc-400 leading-relaxed mb-3">{t.verifyEmailBody}</p>
                <p className="text-xs font-mono text-zinc-300 mb-5 break-all">{unverifiedUser.email}</p>

                {error && <p className="text-xs text-[#F43F5E] mb-4">{error}</p>}
                {notice && (
                  <p className="text-xs text-emerald-400 mb-4 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {notice}
                  </p>
                )}

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleRefreshVerified}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    {t.iveVerifiedBtn}
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleResendVerification}
                    className="w-full py-2.5 px-4 bg-white/[0.06] hover:bg-white/[0.1] text-zinc-200 text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
                  >
                    {t.resendVerificationBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => signOut(auth)}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs text-zinc-400 hover:text-white transition-colors mt-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {t.signOut}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-white mb-1.5">
                  {mode === 'signin' ? t.signInTab : t.signUpTab}
                </h2>
                <p className="text-sm text-zinc-400 mb-7">
                  {isBn
                    ? 'ইজি মেস ড্যাশবোর্ডে প্রবেশ করুন।'
                    : 'Access your shared mess ledger securely.'}
                </p>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-3 py-2.5 px-4 bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 font-semibold text-sm rounded-lg transition-colors whitespace-nowrap mb-6"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  {t.continueWithGoogle}
                </button>

                <div className="flex items-center gap-3 mb-6">
                  <div className="h-px flex-1 bg-white/10" />
                  <span className="text-xs text-zinc-500 whitespace-nowrap">{t.orContinueWithEmail}</span>
                  <div className="h-px flex-1 bg-white/10" />
                </div>

                {/* Segmented Mode Control */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#141419] rounded-lg border border-white/[0.06] mb-5">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setError('');
                      setNotice('');
                    }}
                    className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      mode === 'signin'
                        ? 'bg-[#E11D48] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t.signInTab}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError('');
                      setNotice('');
                    }}
                    className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      mode === 'signup'
                        ? 'bg-[#E11D48] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t.signUpTab}
                  </button>
                </div>

                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  {mode === 'signup' && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5" htmlFor="auth-name">
                        {t.fullNameLabel}
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        maxLength={60}
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={isBn ? 'আপনার নাম' : 'Tariq Hasan'}
                        className="w-full px-3.5 py-2.5 bg-[#111115] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600 transition-colors"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5" htmlFor="auth-email">
                      {t.emailLabel}
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      maxLength={120}
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3.5 py-2.5 bg-[#111115] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600 transition-colors"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-zinc-300" htmlFor="auth-password">
                        {t.passwordLabel}
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          className="text-xs text-zinc-400 hover:text-[#F43F5E] transition-colors"
                        >
                          {t.forgotPassword}
                        </button>
                      )}
                    </div>
                    <input
                      id="auth-password"
                      type="password"
                      minLength={6}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 bg-[#111115] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600 transition-colors"
                    />
                  </div>

                  {error && <p className="text-xs text-[#F43F5E] leading-relaxed">{error}</p>}
                  {notice && <p className="text-xs text-emerald-400 leading-relaxed">{notice}</p>}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        {mode === 'signin' ? t.signInBtn : t.createAccountBtn}
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {mode === 'signup' && (
                  <p className="mt-4 text-xs text-zinc-500 leading-relaxed">{t.authEmailNote}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
