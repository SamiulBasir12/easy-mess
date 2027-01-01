import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Globe,
  Home,
  Loader2,
  Menu,
  Moon,
  Receipt,
  Sun,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { ActivityLogTab } from './components/ActivityLogTab';
import { AllMonthsReportTab } from './components/AllMonthsReportTab';
import { AuthScreen } from './components/AuthScreen';
import { BazarPlanTab } from './components/BazarPlanTab';
import { ChangeManagerTab } from './components/ChangeManagerTab';
import { DeleteMessTab } from './components/DeleteMessTab';
import { DepositsTab } from './components/DepositsTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpensesTab } from './components/ExpensesTab';
import { FeastEventsTab } from './components/FeastEventsTab';
import { HouseRulesTab } from './components/HouseRulesTab';
import { MealsTab } from './components/MealsTab';
import { MemberAvatar } from './components/MemberAvatar';
import { MemberProfileModal } from './components/MemberProfileModal';
import { MembersTab } from './components/MembersTab';
import { MessCalculatorTab } from './components/MessCalculatorTab';
import { NavigationDrawer } from './components/NavigationDrawer';
import { NoticeBoardTab } from './components/NoticeBoardTab';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnboardingScreen } from './components/OnboardingScreen';
import { OverviewTab } from './components/OverviewTab';
import { ProfileTab } from './components/ProfileTab';
import { ReportsTab } from './components/ReportsTab';
import { SettingsTab } from './components/SettingsTab';
import { SplashScreen } from './components/SplashScreen';
import { StartNewMonthTab } from './components/StartNewMonthTab';
import { UtilityBillsTab } from './components/UtilityBillsTab';
import { WeeklyMenuTab } from './components/WeeklyMenuTab';
import { calculateMonthSummary, getCurrentMonthISO, getTodayISO } from './lib/calculations';
import { auth, db, handleFirestoreError, testConnection } from './lib/firebase';
import { formatMonthLabel, getTranslations } from './lib/i18n';
import {
  ensureUserProfile,
  getInviteShareUrl,
  setActivityActorName,
  syncMembershipIndex,
  updateUserProfile,
} from './lib/messService';
import {
  BazarDuty,
  DepositEntry,
  EmergencyContact,
  ExpenseEntry,
  FeastEvent,
  HouseRule,
  Language,
  MealEntry,
  MealLeave,
  MessDoc,
  MessMember,
  MessNotice,
  MessPoll,
  MonthSetting,
  NavTab,
  OperationType,
  PersonalCharge,
  PollVote,
  ShoppingItem,
  UserMembership,
  UserProfile,
  UtilityBill,
  WeeklyMenuDay,
} from './types';

const LANG_KEY = 'easy_mess_lang';
const THEME_KEY = 'easy_mess_theme';
const INVITE_KEY = 'easy_mess_pending_invite';

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function EasyMessApp() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [lang, setLang] = useState<Language>(() => {
    try {
      return localStorage.getItem(LANG_KEY) === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });

  const [pendingInviteCode, setPendingInviteCode] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('join')?.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24) || '';
      if (fromUrl) {
        sessionStorage.setItem(INVITE_KEY, fromUrl);
        return fromUrl;
      }
      return sessionStorage.getItem(INVITE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [activeMessId, setActiveMessId] = useState('');
  const [onboardingMode, setOnboardingMode] = useState<'create' | 'join' | null>(null);

  const [mess, setMess] = useState<MessDoc | null>(null);
  const [members, setMembers] = useState<MessMember[]>([]);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);
  const [deposits, setDeposits] = useState<DepositEntry[]>([]);
  const [utilities, setUtilities] = useState<UtilityBill[]>([]);
  const [personalCharges, setPersonalCharges] = useState<PersonalCharge[]>([]);
  const [mealLeaves, setMealLeaves] = useState<MealLeave[]>([]);
  const [feastEvents, setFeastEvents] = useState<FeastEvent[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [notices, setNotices] = useState<MessNotice[]>([]);
  const [polls, setPolls] = useState<MessPoll[]>([]);
  const [pollVotes, setPollVotes] = useState<PollVote[]>([]);
  const [bazarDuties, setBazarDuties] = useState<BazarDuty[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>([]);
  const [weeklyMenu, setWeeklyMenu] = useState<WeeklyMenuDay[]>([]);
  const [houseRules, setHouseRules] = useState<HouseRule[]>([]);
  const [monthSetting, setMonthSetting] = useState<MonthSetting | null>(null);
  const [messLoading, setMessLoading] = useState(false);

  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthISO());
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [viewingMemberUid, setViewingMemberUid] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);
  const [showSplash, setShowSplash] = useState(true);

  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  // Apply Dark/Light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Close notification popover on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    if (notifOpen) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [notifOpen]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const showToast = (msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3200);
  };

  const handleSetLang = (next: Language) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore storage errors
    }
    if (profile?.uid && authUser?.emailVerified) {
      updateUserProfile(profile.uid, { language: next }).catch(() => {});
    }
  };

  const toggleLang = () => handleSetLang(lang === 'en' ? 'bn' : 'en');

  // Probe Firestore connectivity once on boot
  useEffect(() => {
    testConnection();
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user && user.emailVerified) {
        try {
          const ensured = await ensureUserProfile(user, lang);
          setProfile(ensured);
          if (ensured.language === 'bn' || ensured.language === 'en') {
            setLang(ensured.language);
            try {
              localStorage.setItem(LANG_KEY, ensured.language);
            } catch {
              // ignore
            }
          }
          setActiveMessId(ensured.activeMessId || '');
        } catch (err) {
          console.error('Failed loading user profile:', err);
        }
      } else {
        setProfile(null);
        setMemberships([]);
        setActiveMessId('');
        setMess(null);
        setMembers([]);
        setMeals([]);
        setExpenses([]);
        setDeposits([]);
        setUtilities([]);
        setPersonalCharges([]);
        setMealLeaves([]);
        setFeastEvents([]);
        setEmergencyContacts([]);
        setNotices([]);
        setPolls([]);
        setPollVotes([]);
        setBazarDuties([]);
        setShoppingItems([]);
        setWeeklyMenu([]);
        setHouseRules([]);
        setMonthSetting(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Subscribe to current user's joined mess index
  const verifiedUid = authUser?.emailVerified ? authUser.uid : '';
  useEffect(() => {
    if (!authReady || !verifiedUid) return;
    const path = `users/${verifiedUid}/memberships`;
    const q = query(collection(db, path), limit(20));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UserMembership);
        setMemberships(list);
        setActiveMessId((prev) => {
          if (prev && list.some((m) => m.messId === prev)) return prev;
          if (!prev && list.length > 0 && !pendingInviteCode) return list[0].messId;
          return prev;
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsubscribe;
  }, [authReady, verifiedUid, pendingInviteCode]);

  // Subscribe to active mess metadata & members roster
  useEffect(() => {
    if (!authReady || !verifiedUid || !activeMessId) {
      setMess(null);
      setMembers([]);
      return;
    }

    setMessLoading(true);
    const messPath = `messes/${activeMessId}`;
    const unsubMess = onSnapshot(
      doc(db, 'messes', activeMessId),
      (snap) => {
        if (snap.exists()) {
          setMess({ id: snap.id, ...(snap.data() as Omit<MessDoc, 'id'>) });
        } else {
          setMess(null);
        }
        setMessLoading(false);
      },
      (error) => {
        setMessLoading(false);
        if (error.code === 'permission-denied') {
          setActiveMessId('');
          setMess(null);
          return;
        }
        handleFirestoreError(error, OperationType.GET, messPath);
      },
    );

    const membersPath = `messes/${activeMessId}/members`;
    const unsubMembers = onSnapshot(
      query(collection(db, membersPath), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as MessMember);
        setMembers(list);
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, membersPath);
      },
    );

    const noticesPath = `messes/${activeMessId}/notices`;
    const unsubNotices = onSnapshot(
      query(collection(db, noticesPath), limit(50)),
      (snap) => {
        setNotices(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MessNotice, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, noticesPath);
      },
    );

    const pollsPath = `messes/${activeMessId}/polls`;
    const unsubPolls = onSnapshot(
      query(collection(db, pollsPath), limit(30)),
      (snap) => {
        setPolls(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MessPoll, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, pollsPath);
      },
    );

    const votesPath = `messes/${activeMessId}/pollVotes`;
    const unsubVotes = onSnapshot(
      query(collection(db, votesPath), limit(500)),
      (snap) => {
        setPollVotes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PollVote, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, votesPath);
      },
    );

    const shoppingPath = `messes/${activeMessId}/shoppingItems`;
    const unsubShopping = onSnapshot(
      query(collection(db, shoppingPath), limit(150)),
      (snap) => {
        setShoppingItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShoppingItem, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, shoppingPath);
      },
    );

    const menuPath = `messes/${activeMessId}/weeklyMenu`;
    const unsubMenu = onSnapshot(
      query(collection(db, menuPath), limit(14)),
      (snap) => {
        setWeeklyMenu(snap.docs.map((d) => ({ dayKey: d.id as WeeklyMenuDay['dayKey'], ...(d.data() as Omit<WeeklyMenuDay, 'dayKey'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, menuPath);
      },
    );

    const rulesPath = `messes/${activeMessId}/houseRules`;
    const unsubRules = onSnapshot(
      query(collection(db, rulesPath), limit(50)),
      (snap) => {
        setHouseRules(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HouseRule, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, rulesPath);
      },
    );

    const leavesPath = `messes/${activeMessId}/mealLeaves`;
    const unsubLeaves = onSnapshot(
      query(collection(db, leavesPath), limit(100)),
      (snap) => {
        setMealLeaves(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MealLeave, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, leavesPath);
      },
    );

    const feastsPath = `messes/${activeMessId}/feastEvents`;
    const unsubFeasts = onSnapshot(
      query(collection(db, feastsPath), limit(50)),
      (snap) => {
        setFeastEvents(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeastEvent, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, feastsPath);
      },
    );

    const contactsPath = `messes/${activeMessId}/emergencyContacts`;
    const unsubContacts = onSnapshot(
      query(collection(db, contactsPath), limit(50)),
      (snap) => {
        setEmergencyContacts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EmergencyContact, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, contactsPath);
      },
    );

    return () => {
      unsubMess();
      unsubMembers();
      unsubNotices();
      unsubPolls();
      unsubVotes();
      unsubShopping();
      unsubMenu();
      unsubRules();
      unsubLeaves();
      unsubFeasts();
      unsubContacts();
    };
  }, [authReady, verifiedUid, activeMessId]);

  // Subscribe to selected month's live meals, expenses, deposits, and month setting
  useEffect(() => {
    if (!authReady || !verifiedUid || !activeMessId || !mess) {
      setMeals([]);
      setExpenses([]);
      setDeposits([]);
      setUtilities([]);
      setPersonalCharges([]);
      setBazarDuties([]);
      setMonthSetting(null);
      return;
    }

    const mealsPath = `messes/${activeMessId}/meals`;
    const unsubMeals = onSnapshot(
      query(collection(db, mealsPath), where('month', '==', selectedMonth), limit(500)),
      (snap) => {
        setMeals(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MealEntry, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, mealsPath);
      },
    );

    const expPath = `messes/${activeMessId}/expenses`;
    const unsubExpenses = onSnapshot(
      query(collection(db, expPath), where('month', '==', selectedMonth), limit(300)),
      (snap) => {
        setExpenses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExpenseEntry, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, expPath);
      },
    );

    const depPath = `messes/${activeMessId}/deposits`;
    const unsubDeposits = onSnapshot(
      query(collection(db, depPath), where('month', '==', selectedMonth), limit(300)),
      (snap) => {
        setDeposits(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DepositEntry, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, depPath);
      },
    );

    const monthPath = `messes/${activeMessId}/months/${selectedMonth}`;
    const unsubMonth = onSnapshot(
      doc(db, 'messes', activeMessId, 'months', selectedMonth),
      (snap) => {
        setMonthSetting(snap.exists() ? (snap.data() as MonthSetting) : null);
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.GET, monthPath);
      },
    );

    const utilPath = `messes/${activeMessId}/utilities`;
    const unsubUtilities = onSnapshot(
      query(collection(db, utilPath), where('month', '==', selectedMonth), limit(100)),
      (snap) => {
        setUtilities(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UtilityBill, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, utilPath);
      },
    );

    const dutiesPath = `messes/${activeMessId}/bazarDuties`;
    const unsubDuties = onSnapshot(
      query(collection(db, dutiesPath), where('month', '==', selectedMonth), limit(100)),
      (snap) => {
        setBazarDuties(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BazarDuty, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, dutiesPath);
      },
    );

    const personalChargesPath = `messes/${activeMessId}/personalCharges`;
    const unsubPersonalCharges = onSnapshot(
      query(collection(db, personalChargesPath), where('month', '==', selectedMonth), limit(150)),
      (snap) => {
        setPersonalCharges(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PersonalCharge, 'id'>) })));
      },
      (error) => {
        if (error.code === 'permission-denied') return;
        handleFirestoreError(error, OperationType.LIST, personalChargesPath);
      },
    );

    return () => {
      unsubMeals();
      unsubExpenses();
      unsubDeposits();
      unsubUtilities();
      unsubDuties();
      unsubPersonalCharges();
      unsubMonth();
    };
  }, [authReady, verifiedUid, activeMessId, mess, selectedMonth]);

  const myMember = useMemo(
    () => members.find((m) => m.uid === verifiedUid),
    [members, verifiedUid],
  );
  const isAdmin =
    (myMember?.role === 'admin' || myMember?.role === 'manager') &&
    myMember?.status === 'active';
  const isMonthClosed = monthSetting?.status === 'closed';

  useEffect(() => {
    const label = myMember?.displayName || profile?.displayName || '';
    if (label) setActivityActorName(label);
  }, [myMember?.displayName, profile?.displayName]);

  useEffect(() => {
    if (!verifiedUid || !mess || !myMember) return;
    const cached = memberships.find((m) => m.messId === mess.id);
    if (cached && (cached.messName !== mess.name || cached.role !== myMember.role)) {
      syncMembershipIndex(verifiedUid, mess.id, mess.name, myMember.role);
    }
  }, [verifiedUid, mess, myMember, memberships]);

  const summary = useMemo(
    () =>
      calculateMonthSummary(
        selectedMonth,
        members,
        meals,
        expenses,
        deposits,
        monthSetting,
        personalCharges,
      ),
    [selectedMonth, members, meals, expenses, deposits, monthSetting, personalCharges],
  );

  // Live Firestore-backed notifications
  const notifications = useMemo(() => {
    const items: { id: string; text: string; target: NavTab; tone: 'amber' | 'coral' | 'blue' }[] = [];
    const pendingDeps = deposits.filter((d) => d.status === 'pending').length;
    if (pendingDeps > 0) {
      items.push({
        id: 'pending-deposits',
        text: isBn
          ? `${pendingDeps} টি জমা অনুমোদনের অপেক্ষায় রয়েছে।`
          : `${pendingDeps} deposit request(s) pending approval.`,
        target: 'deposits',
        tone: 'amber',
      });
    }
    const todayISO = getTodayISO();
    if (selectedMonth === todayISO.slice(0, 7)) {
      const hasMyMealToday = meals.some((m) => m.date === todayISO && m.memberUid === verifiedUid);
      if (!hasMyMealToday && !isMonthClosed) {
        items.push({
          id: 'missing-today-meal',
          text: isBn
            ? 'আজকের মিল এখনো এন্ট্রি করা হয়নি।'
            : 'Your meals for today have not been logged yet.',
          target: 'meals',
          tone: 'blue',
        });
      }
    }
    if (summary.messCashBalance < 0) {
      items.push({
        id: 'negative-cash',
        text: isBn
          ? 'মেসের খরচ অনুমোদিত জমার চেয়ে বেশি হয়ে গেছে।'
          : 'Total expenses exceed confirmed deposits.',
        target: 'reports',
        tone: 'coral',
      });
    }
    const urgentNotices = notices.filter((n) => n.priority === 'urgent').length;
    if (urgentNotices > 0) {
      items.push({
        id: 'urgent-notices',
        text: isBn
          ? `নোটিশ বোর্ডে ${urgentNotices} টি জরুরি ঘোষণা রয়েছে।`
          : `${urgentNotices} urgent announcement(s) on the notice board.`,
        target: 'notices',
        tone: 'coral',
      });
    }
    const unvotedPolls = polls.filter(
      (p) => p.status === 'open' && !pollVotes.some((v) => v.pollId === p.id && v.voterUid === verifiedUid),
    ).length;
    if (unvotedPolls > 0) {
      items.push({
        id: 'open-polls',
        text: isBn
          ? `${unvotedPolls} টি চালু পোলে এখনো আপনার ভোট দেওয়া হয়নি।`
          : `${unvotedPolls} open poll(s) waiting for your vote.`,
        target: 'notices',
        tone: 'blue',
      });
    }
    if (isMonthClosed) {
      items.push({
        id: 'month-closed',
        text: isBn
          ? `${formatMonthLabel(selectedMonth, lang)} মাসটি ক্লোজ করা হয়েছে।`
          : `${formatMonthLabel(selectedMonth, lang)} is locked and closed.`,
        target: 'reports',
        tone: 'amber',
      });
    }
    return items;
  }, [deposits, meals, notices, polls, pollVotes, verifiedUid, selectedMonth, isMonthClosed, summary.messCashBalance, isBn, lang]);

  const handleVerifiedRefresh = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const fresh = auth.currentUser;
    if (fresh.emailVerified) {
      await fresh.getIdToken(true);
      setAuthUser({ ...fresh } as User);
      const ensured = await ensureUserProfile(fresh, lang);
      setProfile(ensured);
      setActiveMessId(ensured.activeMessId || '');
    }
  };

  const handleMessReady = (newMessId: string) => {
    setActiveMessId(newMessId);
    setOnboardingMode(null);
    setActiveTab('overview');
    setPendingInviteCode('');
    try {
      sessionStorage.removeItem(INVITE_KEY);
      if (window.location.search.includes('join=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      // ignore
    }
  };

  const handleSwitchMess = async (messId: string) => {
    setActiveMessId(messId);
    setActiveTab('overview');
    if (verifiedUid) {
      await updateUserProfile(verifiedUid, { activeMessId: messId }).catch(() => {});
    }
  };

  const handleCopyInvite = async () => {
    if (!mess) return;
    try {
      await navigator.clipboard.writeText(getInviteShareUrl(mess.inviteCode));
      setInviteCopied(true);
      showToast(t.inviteCopied);
      window.setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      showToast(isBn ? 'কপি করা যায়নি।' : 'Could not copy invite link.', 'error');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const navigate = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    setNotifOpen(false);
  };

  if (showSplash || !authReady) {
    return <SplashScreen lang={lang} message={t.loadingText} />;
  }

  if (!authUser || !authUser.emailVerified) {
    return (
      <AuthScreen
        lang={lang}
        onToggleLang={toggleLang}
        unverifiedUser={authUser && !authUser.emailVerified ? authUser : null}
        onVerifiedRefresh={handleVerifiedRefresh}
        pendingInviteCode={pendingInviteCode}
      />
    );
  }

  if (!profile) {
    return <SplashScreen lang={lang} message={t.loadingText} />;
  }

  if (onboardingMode || pendingInviteCode || !activeMessId || (!messLoading && !mess)) {
    return (
      <OnboardingScreen
        profile={profile}
        memberships={memberships}
        lang={lang}
        onToggleLang={toggleLang}
        onSignOut={handleSignOut}
        onMessReady={handleMessReady}
        initialInviteCode={pendingInviteCode}
        initialStep={onboardingMode || 'choose'}
        onCancel={
          mess
            ? () => {
                setOnboardingMode(null);
                setPendingInviteCode('');
                try {
                  sessionStorage.removeItem(INVITE_KEY);
                } catch {
                  // ignore
                }
              }
            : undefined
        }
      />
    );
  }

  if (messLoading || !mess) {
    return <SplashScreen lang={lang} message={t.loadingText} />;
  }

  const pageTitleMap: Record<NavTab, string> = {
    overview: t.navOverview,
    deposits: t.navDeposits,
    meals: t.navMeals,
    expenses: t.navExpenses,
    bazar_plan: t.navBazarPlan,
    utilities: t.navUtilities,
    feasts: t.navFeasts,
    calculator: t.navCalculator,
    reports: t.navReports,
    all_months: t.navAllMonths,
    activity_log: t.navActivityLog,
    new_month: t.navNewMonth,
    members: t.navMembers,
    notices: t.navNotices,
    menu_planner: t.navMenuPlanner,
    house_rules: t.navHouseRules,
    change_manager: t.navChangeManager,
    settings: t.navSettings,
    delete_mess: t.navDeleteMess,
    profile: t.navProfile,
  };

  const pendingDepositsCount = deposits.filter((d) => d.status === 'pending').length;
  const openPollsCount = polls.filter((p) => p.status === 'open').length;

  const mobileTabs: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: isBn ? 'হোম' : 'Home', icon: <Home className="w-4 h-4" /> },
    { id: 'deposits', label: isBn ? 'জমা' : 'Deposit', icon: <Wallet className="w-4 h-4" /> },
    { id: 'meals', label: isBn ? 'মিল' : 'Meals', icon: <UtensilsCrossed className="w-4 h-4" /> },
    { id: 'expenses', label: isBn ? 'খরচ' : 'Expense', icon: <Receipt className="w-4 h-4" /> },
    { id: 'members', label: isBn ? 'মেম্বার' : 'Members', icon: <Users className="w-4 h-4" /> },
  ];

  return (
    <div className={`min-h-screen app-ambient-bg flex ${isBn ? 'lang-bn' : ''}`}>
      {/* Upgraded Premium Navigation Drawer (Desktop Sidebar + Smooth Mobile Slide-In) */}
      <NavigationDrawer
        profile={profile}
        mess={mess}
        activeTab={activeTab}
        isAdmin={isAdmin}
        myRole={myMember?.role}
        memberCount={summary.activeMemberCount}
        pendingDepositsCount={pendingDepositsCount}
        openPollsCount={openPollsCount}
        lang={lang}
        theme={theme}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={navigate}
        onToggleLang={toggleLang}
        onToggleTheme={toggleTheme}
        onSignOut={handleSignOut}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Header Bar */}
        <header className="sticky top-0 z-30 h-14 glass-panel-strong border-b px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-xl text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 truncate">
              <span className="text-sm font-semibold theme-title text-zinc-900 dark:text-white truncate">
                {pageTitleMap[activeTab]}
              </span>
              {isMonthClosed && (
                <span className="hidden sm:inline text-xs text-amber-500 ml-2">· {t.monthClosed}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Month Switcher */}
            <div className="flex items-center bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] rounded-xl">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
                className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-medium text-zinc-800 dark:text-zinc-100 px-1 sm:px-2 whitespace-nowrap tabular-nums">
                {formatMonthLabel(selectedMonth, lang)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
                className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Notification Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                aria-label={t.notificationsTitle}
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/[0.06] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-[#FF5A5F] absolute top-1.5 right-1.5" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] glass-card rounded-2xl overflow-hidden shadow-2xl z-50 animate-enter">
                  <div className="px-4 py-3 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
                    <span className="text-xs font-semibold theme-surface-text">
                      {t.notificationsTitle}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                      {notifications.length}
                    </span>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-zinc-500">{t.allCaughtUp}</div>
                  ) : (
                    <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => navigate(n.target)}
                          className="w-full text-left px-4 py-3 flex items-start gap-2.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                        >
                          <Clock3
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              n.tone === 'coral'
                                ? 'text-[#FF5A5F]'
                                : n.tone === 'amber'
                                  ? 'text-amber-400'
                                  : 'text-[#3B82F6]'
                            }`}
                          />
                          <span className="text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed">
                            {n.text}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Theme Quick Toggle (desktop) */}
            <button
              type="button"
              aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
              onClick={toggleTheme}
              className="hidden sm:inline-flex p-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/[0.06] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#3B82F6]" />}
            </button>

            {/* Language Quick Toggle (desktop) */}
            <button
              type="button"
              onClick={toggleLang}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/[0.06] dark:border-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#3B82F6]" />
              {t.switchLanguage}
            </button>

            {/* Profile Avatar Shortcut */}
            <button
              type="button"
              aria-label={t.navProfile}
              onClick={() => navigate('profile')}
              className="hidden md:inline-flex rounded-xl cursor-pointer hover:ring-2 hover:ring-[#FF5A5F]/50 transition"
            >
              <MemberAvatar name={profile.displayName} seed={profile.uid} photoURL={profile.photoURL} size="sm" />
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10">
          {activeTab === 'overview' && (
            <OverviewTab
              profile={profile}
              mess={mess}
              currentUserUid={verifiedUid}
              selectedMonth={selectedMonth}
              summary={summary}
              meals={meals}
              expenses={expenses}
              deposits={deposits}
              lang={lang}
              isAdmin={isAdmin}
              myRole={myMember?.role}
              isMonthClosed={isMonthClosed}
              onNavigate={navigate}
              onViewMemberProfile={(uid) => setViewingMemberUid(uid)}
              onCopyInvite={handleCopyInvite}
              inviteCopied={inviteCopied}
            />
          )}

          {activeTab === 'meals' && (
            <MealsTab
              messId={mess.id}
              members={members}
              meals={meals}
              mealLeaves={mealLeaves}
              selectedMonth={selectedMonth}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              isMonthClosed={isMonthClosed}
              mealCutoff={mess.mealCutoff}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'expenses' && (
            <ExpensesTab
              messId={mess.id}
              currency={mess.currency}
              members={members}
              expenses={expenses}
              selectedMonth={selectedMonth}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              isMonthClosed={isMonthClosed}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'bazar_plan' && (
            <BazarPlanTab
              messId={mess.id}
              currency={mess.currency}
              members={members}
              bazarDuties={bazarDuties}
              shoppingItems={shoppingItems}
              selectedMonth={selectedMonth}
              currentUserUid={verifiedUid}
              currentUserName={myMember?.displayName || profile.displayName}
              isAdmin={isAdmin}
              isMonthClosed={isMonthClosed}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'utilities' && (
            <UtilityBillsTab
              messId={mess.id}
              currency={mess.currency}
              members={members}
              utilities={utilities}
              personalCharges={personalCharges}
              monthSetting={monthSetting}
              selectedMonth={selectedMonth}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              isMonthClosed={isMonthClosed}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'feasts' && (
            <FeastEventsTab
              messId={mess.id}
              currency={mess.currency}
              members={members}
              feastEvents={feastEvents}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'calculator' && <MessCalculatorTab lang={lang} />}

          {activeTab === 'deposits' && (
            <DepositsTab
              messId={mess.id}
              currency={mess.currency}
              members={members}
              deposits={deposits}
              selectedMonth={selectedMonth}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              isMonthClosed={isMonthClosed}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsTab
              mess={mess}
              summary={summary}
              meals={meals}
              expenses={expenses}
              deposits={deposits}
              utilities={utilities}
              personalCharges={personalCharges}
              monthSetting={monthSetting}
              selectedMonth={selectedMonth}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              lang={lang}
              onNavigate={navigate}
              onToast={showToast}
            />
          )}

          {activeTab === 'all_months' && (
            <AllMonthsReportTab
              mess={mess}
              lang={lang}
              selectedMonth={selectedMonth}
              onOpenMonth={(m) => {
                setSelectedMonth(m);
                navigate('reports');
              }}
            />
          )}

          {activeTab === 'activity_log' && (
            <ActivityLogTab
              mess={mess}
              members={members}
              selectedMonth={selectedMonth}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'new_month' && (
            <StartNewMonthTab
              mess={mess}
              currentMonth={selectedMonth}
              currentSummary={summary}
              currentMonthSetting={monthSetting}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              lang={lang}
              onMonthStarted={(nextMonth) => {
                setSelectedMonth(nextMonth);
                navigate('overview');
              }}
              onToast={showToast}
            />
          )}

          {activeTab === 'members' && (
            <MembersTab
              mess={mess}
              members={members}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              lang={lang}
              onViewMemberProfile={(uid) => setViewingMemberUid(uid)}
              onToast={showToast}
            />
          )}

          {activeTab === 'notices' && (
            <NoticeBoardTab
              messId={mess.id}
              notices={notices}
              polls={polls}
              pollVotes={pollVotes}
              currentUserUid={verifiedUid}
              currentUserName={myMember?.displayName || profile.displayName}
              isAdmin={isAdmin}
              activeMemberCount={summary.activeMemberCount}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'menu_planner' && (
            <WeeklyMenuTab
              messId={mess.id}
              weeklyMenu={weeklyMenu}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'house_rules' && (
            <HouseRulesTab
              messId={mess.id}
              houseRules={houseRules}
              emergencyContacts={emergencyContacts}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'profile' && myMember && (
            <ProfileTab
              profile={profile}
              myMember={myMember}
              mess={mess}
              mySummary={summary.memberSummaries.find((s) => s.member.uid === verifiedUid) || null}
              selectedMonth={selectedMonth}
              currency={mess.currency}
              lang={lang}
              t={t}
              onProfileUpdated={(next) => {
                setProfile(next);
                showToast(t.profileSaved);
              }}
            />
          )}

          {activeTab === 'change_manager' && (
            <ChangeManagerTab
              mess={mess}
              members={members}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              lang={lang}
              onToast={showToast}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              profile={profile}
              mess={mess}
              myMember={myMember}
              memberships={memberships}
              isAdmin={isAdmin}
              lang={lang}
              onChangeLang={handleSetLang}
              onSwitchMess={handleSwitchMess}
              onOpenOnboarding={(step) => setOnboardingMode(step)}
              onSignOut={handleSignOut}
              onToast={showToast}
            />
          )}

          {activeTab === 'delete_mess' && (
            <DeleteMessTab
              mess={mess}
              currentUserUid={verifiedUid}
              isAdmin={isAdmin}
              lang={lang}
              onMessArchived={() => {
                setActiveMessId('');
                setMess(null);
                setActiveTab('overview');
              }}
              onToast={showToast}
            />
          )}
        </main>

        {/* Modern Floating Glass Bottom Navigation (Mobile) */}
        <nav className="lg:hidden fixed bottom-3 left-3 right-3 z-30 h-[58px] glass-card rounded-2xl grid grid-cols-5 px-1.5 items-center no-print shadow-2xl shadow-black/30">
          {mobileTabs.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-md shadow-[#FF5A5F]/25'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-[60px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Shared Member Profile Modal */}
      {viewingMemberUid && (() => {
        const targetMember = members.find((m) => m.uid === viewingMemberUid);
        if (!targetMember) return null;
        const targetSummary =
          summary.memberSummaries.find((s) => s.member.uid === targetMember.uid) || null;
        return (
          <MemberProfileModal
            member={targetMember}
            summary={targetSummary}
            mess={mess}
            currentUserProfile={profile}
            selectedMonth={selectedMonth}
            currency={mess.currency}
            lang={lang}
            t={t}
            onClose={() => setViewingMemberUid(null)}
            onEditMyProfile={() => {
              setViewingMemberUid(null);
              navigate('profile');
            }}
          />
        );
      })()}

      {/* Transient Feedback Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium shadow-2xl backdrop-blur-xl border no-print animate-enter ${
            toast.tone === 'error'
              ? 'bg-[#211014]/95 border-[#FF5A5F]/45 text-[#FF9FA2]'
              : 'bg-[#0E1E17]/95 border-[#10B981]/45 text-emerald-300'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Non-intrusive Offline Connectivity Indicator */}
      <OfflineIndicator lang={lang} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EasyMessApp />
    </ErrorBoundary>
  );
}
