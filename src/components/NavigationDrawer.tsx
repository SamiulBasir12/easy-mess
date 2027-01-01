import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Calculator,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  FileBarChart2,
  Globe,
  History,
  Home,
  ListChecks,
  LogOut,
  Megaphone,
  Moon,
  PartyPopper,
  Receipt,
  ScrollText,
  Search,
  Settings,
  ShoppingBasket,
  Sun,
  Trash2,
  UserCircle2,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { getTranslations } from '../lib/i18n';
import { Language, MemberRole, MessDoc, NavTab, UserProfile } from '../types';
import { MemberAvatar } from './MemberAvatar';
import { PWAInstallButton } from './PWAInstallButton';

export interface NavItemConfig {
  id: NavTab;
  label: string;
  searchTokens: string;
  icon: React.ReactNode;
  danger?: boolean;
  badgeCount?: number;
}

interface NavigationDrawerProps {
  profile: UserProfile;
  mess: MessDoc;
  activeTab: NavTab;
  isAdmin: boolean;
  myRole?: MemberRole;
  memberCount: number;
  pendingDepositsCount: number;
  openPollsCount?: number;
  lang: Language;
  theme: 'dark' | 'light';
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (tab: NavTab) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  profile,
  mess,
  activeTab,
  isAdmin,
  myRole,
  memberCount,
  pendingDepositsCount,
  openPollsCount = 0,
  lang,
  theme,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onToggleLang,
  onToggleTheme,
  onSignOut,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';
  const [searchQuery, setSearchQuery] = useState('');

  const accountItems: NavItemConfig[] = useMemo(
    () => [
      {
        id: 'overview',
        label: t.navOverview,
        searchTokens: 'home dashboard overview হোম ড্যাশবোর্ড',
        icon: <Home className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'deposits',
        label: t.navDeposits,
        searchTokens: 'money deposit cash bkash জমা টাকা',
        icon: <Wallet className="w-[18px] h-[18px]" strokeWidth={1.8} />,
        badgeCount: isAdmin && pendingDepositsCount > 0 ? pendingDepositsCount : undefined,
      },
      {
        id: 'meals',
        label: t.navMeals,
        searchTokens: 'add meal breakfast lunch dinner মিল যোগ',
        icon: <UtensilsCrossed className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'expenses',
        label: t.navExpenses,
        searchTokens: 'grocery bazar expense খরচ বাজার',
        icon: <ShoppingBasket className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'bazar_plan',
        label: t.navBazarPlan,
        searchTokens: 'shopping list bazar duty roster routine বাজারের ফর্দ রুটিন ডিউটি',
        icon: <ListChecks className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'utilities',
        label: t.navUtilities,
        searchTokens: 'utility fixed bill rent wifi gas electricity maid ভাড়া ওয়াইফাই গ্যাস বিদ্যুৎ বুয়া বিল',
        icon: <Receipt className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'feasts',
        label: t.navFeasts,
        searchTokens: 'feast tour picnic dinner party special event ফিস্ট ট্যুর পিকনিক পার্টি স্পেশাল',
        icon: <PartyPopper className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'calculator',
        label: t.navCalculator,
        searchTokens: 'calculator hisab math mess ক্যালকুলেটর হিসাব',
        icon: <Calculator className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'reports',
        label: t.navReports,
        searchTokens: 'monthly detailed report csv print মাসিক বিস্তারিত রিপোর্ট',
        icon: <FileBarChart2 className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'all_months',
        label: t.navAllMonths,
        searchTokens: 'all months report history সকল মাসের রিপোর্ট',
        icon: <CalendarRange className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'activity_log',
        label: t.navActivityLog,
        searchTokens: 'activity log audit history changes পরিবর্তনের ইতিহাস অডিট লগ',
        icon: <History className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'new_month',
        label: t.navNewMonth,
        searchTokens: 'start new month close নতুন মাস শুরু',
        icon: <CalendarPlus className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
    ],
    [t, isAdmin, pendingDepositsCount],
  );

  const messItems: NavItemConfig[] = useMemo(
    () => [
      {
        id: 'profile',
        label: t.navProfile,
        searchTokens: 'my profile account privacy avatar photo প্রোফাইল ছবি',
        icon: <UserCircle2 className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'members',
        label: t.navMembers,
        searchTokens: 'mess members invite role সদস্য মেম্বার',
        icon: <Users className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'notices',
        label: t.navNotices,
        searchTokens: 'notice board poll vote announcement নোটিশ পোল ভোট ঘোষণা',
        icon: <Megaphone className="w-[18px] h-[18px]" strokeWidth={1.8} />,
        badgeCount: openPollsCount > 0 ? openPollsCount : undefined,
      },
      {
        id: 'menu_planner',
        label: t.navMenuPlanner,
        searchTokens: 'weekly menu planner food dishes সাপ্তাহিক মেনু খাবার তালিকা',
        icon: <CalendarDays className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'house_rules',
        label: t.navHouseRules,
        searchTokens: 'house rules guidelines policy মেসের নিয়মাবলী নিয়ম',
        icon: <ScrollText className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'change_manager',
        label: t.navChangeManager,
        searchTokens: 'change manager admin transfer ম্যানেজার পরিবর্তন',
        icon: <ArrowRightLeft className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'settings',
        label: t.navSettings,
        searchTokens: 'mess settings profile language theme সেটিংস',
        icon: <Settings className="w-[18px] h-[18px]" strokeWidth={1.8} />,
      },
      {
        id: 'delete_mess',
        label: t.navDeleteMess,
        searchTokens: 'delete archive remove mess মুছে ফেলুন',
        icon: <Trash2 className="w-[18px] h-[18px]" strokeWidth={1.8} />,
        danger: true,
      },
    ],
    [t, openPollsCount],
  );

  const q = searchQuery.trim().toLowerCase();
  const filteredAccount = accountItems.filter(
    (item) => !q || item.label.toLowerCase().includes(q) || item.searchTokens.toLowerCase().includes(q),
  );
  const filteredMess = messItems.filter(
    (item) => !q || item.label.toLowerCase().includes(q) || item.searchTokens.toLowerCase().includes(q),
  );

  const renderMenuItem = (item: NavItemConfig) => {
    const active = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onNavigate(item.id);
          onCloseMobile();
        }}
        className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl text-[13.5px] font-medium transition-all duration-200 cursor-pointer whitespace-nowrap ${
          active
            ? item.danger
              ? 'bg-gradient-to-r from-[#DC2626] to-[#FF5A5F] text-white shadow-lg shadow-[#FF5A5F]/25'
              : 'bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-lg shadow-[#FF5A5F]/25'
            : item.danger
              ? 'text-[#FF5A5F]/90 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10'
              : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className={active ? 'text-white' : item.danger ? 'text-[#FF5A5F]' : 'text-zinc-500 dark:text-zinc-400'}>
            {item.icon}
          </span>
          <span className="truncate">{item.label}</span>
        </span>

        {item.badgeCount !== undefined && (
          <span
            className={`text-[11px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded-full shrink-0 ${
              active ? 'bg-white/25 text-white' : 'bg-[#FF5A5F]/20 text-[#FF5A5F]'
            }`}
          >
            {item.badgeCount}
          </span>
        )}
      </button>
    );
  };

  const drawerContent = (showCloseButton: boolean) => (
    <div className="flex flex-col h-full">
      {/* Brand Row */}
      <div className="px-5 pt-5 pb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/easy-mess-icon.png"
            alt="Easy Mess"
            className="w-9 h-9 rounded-xl object-cover shadow-lg shadow-[#0F766E]/30 shrink-0"
          />
          <div className="min-w-0">
            <span
              className="block text-[17px] font-bold tracking-tight theme-title text-zinc-900 dark:text-white truncate"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {t.brandName}
            </span>
          </div>
        </div>

        {showCloseButton && (
          <button
            type="button"
            aria-label={t.close}
            onClick={onCloseMobile}
            className="p-2 rounded-xl text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Top Profile Avatar + Mess Name Card */}
      <button
        type="button"
        onClick={() => {
          onNavigate('profile');
          onCloseMobile();
        }}
        className="mx-4 mb-4 p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.045] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.07] flex items-center gap-3 text-left transition-colors cursor-pointer"
      >
        <MemberAvatar
          name={profile.displayName}
          seed={profile.uid}
          photoURL={profile.photoURL}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
            {mess.name}
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
            {profile.displayName} ·{' '}
            {myRole === 'admin'
              ? t.roleAdmin
              : myRole === 'manager'
                ? t.roleManager
                : isAdmin
                  ? t.roleAdmin
                  : t.roleMember}
          </div>
          <div className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5 tabular-nums">
            {memberCount} {isBn ? 'সদস্য' : 'members'}
          </div>
        </div>
      </button>

      {/* Menu Search Input */}
      <div className="px-4 mb-3">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchMenuPlaceholder}
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] focus:border-[#FF5A5F] focus:outline-none text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-5">
        {filteredAccount.length > 0 && (
          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 dark:text-zinc-500">
              {t.sectionAccountMgmt}
            </div>
            <div className="space-y-1">{filteredAccount.map(renderMenuItem)}</div>
          </div>
        )}

        {filteredMess.length > 0 && (
          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 dark:text-zinc-500">
              {t.sectionMessMgmt}
            </div>
            <div className="space-y-1">{filteredMess.map(renderMenuItem)}</div>
          </div>
        )}

        {filteredAccount.length === 0 && filteredMess.length === 0 && (
          <div className="px-4 py-8 text-center text-xs text-zinc-500">
            {isBn ? 'কোনো মেনু পাওয়া যায়নি।' : 'No matching menu items.'}
          </div>
        )}
      </nav>

      {/* Bottom Controls: Install PWA, Theme, Language & Sign Out */}
      <div className="p-3.5 border-t border-black/[0.07] dark:border-white/[0.07] space-y-2">
        <PWAInstallButton lang={lang} />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.11] text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>{isBn ? 'লাইট' : 'Light'}</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>{isBn ? 'ডার্ক' : 'Dark'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.11] text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>{t.switchLanguage}</span>
          </button>
        </div>

        <div className="pt-1 border-t border-black/[0.06] dark:border-white/[0.06] space-y-1.5">
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.signOut}
          </button>

          <p className="text-center text-[10.5px] leading-tight text-zinc-500 dark:text-zinc-500 tracking-wide">
            Created:{' '}
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">
              Samiul &amp; Salman
            </span>
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Persistent Desktop Drawer Sidebar */}
      <aside className="hidden lg:flex flex-col w-[280px] shrink-0 border-r glass-panel-strong sticky top-0 h-screen no-print">
        {drawerContent(false)}
      </aside>

      {/* Smooth Slide-In / Slide-Out Mobile Drawer */}
      <div
        className={`fixed inset-0 z-50 lg:hidden no-print ${
          mobileOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          onClick={onCloseMobile}
          className={`drawer-backdrop absolute inset-0 bg-black/70 backdrop-blur-sm ${
            mobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <aside
          className={`drawer-panel relative w-[290px] max-w-[85vw] h-full glass-panel-strong border-r shadow-2xl ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {drawerContent(true)}
        </aside>
      </div>
    </>
  );
};
