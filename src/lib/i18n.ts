import { ExpenseCategory, Language, PaymentMethod, UtilityCategory } from '../types';

export interface Translations {
  brandName: string;
  tagline: string;
  authHeadline: string;
  authSubheadline: string;
  continueWithGoogle: string;
  orContinueWithEmail: string;
  signInTab: string;
  signUpTab: string;
  emailLabel: string;
  passwordLabel: string;
  fullNameLabel: string;
  signInBtn: string;
  createAccountBtn: string;
  authEmailNote: string;
  authEmailNotEnabled: string;
  forgotPassword: string;
  resetEmailSent: string;
  verifyEmailTitle: string;
  verifyEmailBody: string;
  resendVerificationBtn: string;
  verificationSent: string;
  iveVerifiedBtn: string;
  signOut: string;
  switchLanguage: string;

  // Onboarding
  welcomePrefix: string;
  onboardingTitle: string;
  onboardingSubtitle: string;
  createMessTitle: string;
  createMessDesc: string;
  joinMessTitle: string;
  joinMessDesc: string;
  messNameLabel: string;
  messNamePlaceholder: string;
  messDescLabel: string;
  messDescPlaceholder: string;
  currencyLabel: string;
  roomLabel: string;
  roomPlaceholder: string;
  createMessBtn: string;
  inviteCodeLabel: string;
  inviteCodePlaceholder: string;
  joinMessBtn: string;
  inviteFoundPrefix: string;
  confirmJoinBtn: string;
  invalidInviteCode: string;
  inactiveInviteCode: string;
  alreadyMember: string;
  backToOptions: string;
  yourMesses: string;
  openMess: string;

  // Navigation
  navOverview: string;
  navMeals: string;
  navExpenses: string;
  navDeposits: string;
  navMembers: string;
  navReports: string;
  navAllMonths: string;
  navNewMonth: string;
  navChangeManager: string;
  navDeleteMess: string;
  navSettings: string;
  navProfile: string;
  navUtilities: string;
  navFeasts: string;
  navCalculator: string;
  navActivityLog: string;
  navNotices: string;
  navBazarPlan: string;
  navMenuPlanner: string;
  navHouseRules: string;
  sectionAccountMgmt: string;
  sectionMessMgmt: string;
  searchMenuPlaceholder: string;
  notificationsTitle: string;
  allCaughtUp: string;
  lightMode: string;
  darkMode: string;
  roleAdmin: string;
  roleManager: string;
  roleMember: string;
  monthClosed: string;
  monthOpen: string;

  // Overview KPIs
  kpiMealRate: string;
  kpiMealRateHint: string;
  kpiTotalMeals: string;
  kpiTotalExpenses: string;
  kpiTotalDeposits: string;
  kpiMessCash: string;
  kpiMyBalance: string;
  balanceRefund: string;
  balanceDue: string;
  balanceSettled: string;
  pendingCountSuffix: string;
  quickActions: string;
  logMeal: string;
  addExpense: string;
  addDeposit: string;
  copyInviteLink: string;
  inviteCopied: string;
  dailyMealsChartTitle: string;
  expenseBreakdownTitle: string;
  memberBalancesTitle: string;
  recentActivityTitle: string;
  noDataYet: string;
  noDataMonthHint: string;

  // Meals
  mealsTitle: string;
  mealsSubtitle: string;
  selectDate: string;
  breakfast: string;
  lunch: string;
  dinner: string;
  guest: string;
  total: string;
  noteOptional: string;
  saveAllMeals: string;
  saveMealRow: string;
  savedSuccess: string;
  dailySheetTab: string;
  monthlyHistoryTab: string;
  deleteEntry: string;
  confirmDelete: string;
  cancel: string;
  save: string;
  edit: string;
  add: string;
  close: string;
  member: string;
  date: string;
  actions: string;
  mealsLockedNotice: string;
  ownMealsOnlyHint: string;
  fillDefaultMeals: string;

  // Expenses
  expensesTitle: string;
  expensesSubtitle: string;
  addExpenseTitle: string;
  editExpenseTitle: string;
  category: string;
  itemsDescription: string;
  itemsPlaceholder: string;
  amount: string;
  paidBy: string;
  allCategories: string;
  searchPlaceholder: string;
  noExpensesYet: string;
  logFirstExpense: string;

  // Deposits
  depositsTitle: string;
  depositsSubtitle: string;
  addDepositTitle: string;
  method: string;
  status: string;
  confirmed: string;
  pending: string;
  approve: string;
  markPending: string;
  memberDepositHint: string;
  noDepositsYet: string;
  logFirstDeposit: string;
  totalConfirmedLabel: string;
  totalPendingLabel: string;

  // Members
  membersTitle: string;
  membersSubtitle: string;
  inviteCardTitle: string;
  inviteCardDesc: string;
  inviteCodeText: string;
  shareLinkText: string;
  copyCode: string;
  codeCopied: string;
  rotateCode: string;
  rotateCodeConfirm: string;
  makeAdmin: string;
  makeMember: string;
  removeMember: string;
  reactivateMember: string;
  removedSectionTitle: string;
  updateMyRoom: string;
  displayName: string;
  joinedDate: string;
  activeStatus: string;
  removedStatus: string;
  cannotDemoteLastAdmin: string;

  // Reports
  reportsTitle: string;
  reportsSubtitle: string;
  printReport: string;
  exportCsv: string;
  fixedCostPerMember: string;
  fixedCostDesc: string;
  saveMonthSettings: string;
  closeMonthBtn: string;
  reopenMonthBtn: string;
  monthNoteLabel: string;
  summaryTableTitle: string;
  colMember: string;
  colMeals: string;
  colMealCost: string;
  colFixedCost: string;
  colTotalCost: string;
  colDeposited: string;
  colBazarPaid: string;
  colBalance: string;
  totalsRow: string;
  formulaCaption: string;

  // Settings
  settingsTitle: string;
  settingsSubtitle: string;
  messInfoTitle: string;
  saveMessInfo: string;
  yourProfileTitle: string;
  saveProfile: string;
  languagePref: string;
  switchOrCreateMess: string;
  createAnotherMess: string;
  joinAnotherMess: string;
  loadingText: string;
  errorTitle: string;
  retryBtn: string;
  monthLabel: string;

  // Personal & Shared Profile System
  profileTitle: string;
  profileSubtitle: string;
  editProfile: string;
  viewProfile: string;
  usernameLabel: string;
  usernamePlaceholder: string;
  phonePrivateLabel: string;
  phonePlaceholder: string;
  aboutMeLabel: string;
  aboutMePlaceholder: string;
  memberIdLabel: string;
  joiningDateLabel: string;
  uploadPhoto: string;
  uploadingPhoto: string;
  photoUpdated: string;
  photoUploadHint: string;
  storageNotEnabled: string;
  privacySettingsTitle: string;
  privacySettingsDesc: string;
  privacyPrivateNote: string;
  showEmailLabel: string;
  showPhoneLabel: string;
  showAboutMeLabel: string;
  showRoomLabel: string;
  showHistoryLabel: string;
  privateHiddenNotice: string;
  historyHiddenNotice: string;
  monthlyHistoryTitle: string;
  transactionHistoryTitle: string;
  noTransactionsYet: string;
  copyMemberId: string;
  memberIdCopied: string;
  profileSaved: string;
  txDeposit: string;
  txExpense: string;
  txMeal: string;
  makeManager: string;
  editMyProfileBtn: string;
  sharedProfileNote: string;
  currentMonthStats: string;
  otherExpensesLabel: string;

  // Smart Meal Request UI
  mealRequestTitle: string;
  mealRequestSubtitle: string;
  openMealRequestBtn: string;
  autoMealTitle: string;
  autoMealSubtitle: string;
  autoMealActiveBadge: string;
  autoMealOffBadge: string;
  autoMealSavedOn: string;
  autoMealSavedOff: string;
  mealBreakfastHint: string;
  mealLunchHint: string;
  mealDinnerHint: string;
  totalMealsSelected: string;
  submitMealRequest: string;
  confirmMealRequestTitle: string;
  confirmMealRequestDesc: string;
  confirmMealRequestBtn: string;
  mealRequestSaved: string;
  guestMealsOptional: string;
  stepSizeLabel: string;
  todayLabel: string;
  tomorrowLabel: string;
  editRequestBtn: string;
}

const en: Translations = {
  brandName: 'Easy Mess',
  tagline: 'Shared Dining Ledger',
  authHeadline: 'Every meal, expense, and balance in real time.',
  authSubheadline:
    'Built for shared houses, hostels, and bachelors. Automatic meal rates, live member ledgers, and clean monthly reports synced instantly across every phone.',
  continueWithGoogle: 'Continue with Google',
  orContinueWithEmail: 'Or continue with email',
  signInTab: 'Sign In',
  signUpTab: 'Create Account',
  emailLabel: 'Email Address',
  passwordLabel: 'Password',
  fullNameLabel: 'Full Name',
  signInBtn: 'Sign In',
  createAccountBtn: 'Create Account',
  authEmailNote: 'New email accounts require verifying the email link before accessing shared messes.',
  authEmailNotEnabled:
    'Email/Password sign-in is not yet enabled in Firebase Console. Open Firebase Console -> Authentication -> Sign-in method -> Email/Password to enable it, or use Google Sign-In.',
  forgotPassword: 'Forgot password?',
  resetEmailSent: 'Password reset link sent to your email.',
  verifyEmailTitle: 'Verify your email address',
  verifyEmailBody: 'We sent a verification link to your inbox. Please click the link, then return here and click refresh to continue into Easy Mess.',
  resendVerificationBtn: 'Resend Verification Email',
  verificationSent: 'Verification email sent again.',
  iveVerifiedBtn: 'I Have Verified — Refresh',
  signOut: 'Sign Out',
  switchLanguage: 'বাংলা',

  welcomePrefix: 'Welcome,',
  onboardingTitle: 'Set up your mess workspace',
  onboardingSubtitle: 'Create a new mess to become its admin, or enter an invite code from your mess manager.',
  createMessTitle: 'Create New Mess',
  createMessDesc: 'Start a fresh shared ledger, invite members via link, and manage meals and deposits.',
  joinMessTitle: 'Join with Invite Code',
  joinMessDesc: 'Already invited? Paste the invite link or enter the code to join your mess immediately.',
  messNameLabel: 'Mess Name',
  messNamePlaceholder: 'e.g., Crescent House 4B',
  messDescLabel: 'Address or Short Note (optional)',
  messDescPlaceholder: 'e.g., Dhanmondi Road 8, 5th Floor',
  currencyLabel: 'Currency Symbol',
  roomLabel: 'Room / Seat (optional)',
  roomPlaceholder: 'e.g., Room 2A',
  createMessBtn: 'Create Mess',
  inviteCodeLabel: 'Invite Code or Link',
  inviteCodePlaceholder: 'e.g., EM8K4P2X9Q',
  joinMessBtn: 'Find Mess',
  inviteFoundPrefix: 'Ready to join',
  confirmJoinBtn: 'Join This Mess',
  invalidInviteCode: 'No mess found for that invite code. Please check and try again.',
  inactiveInviteCode: 'This invite code has been rotated or disabled by an admin.',
  alreadyMember: 'You are already a member of this mess.',
  backToOptions: 'Back',
  yourMesses: 'Your Messes',
  openMess: 'Open',

  navOverview: 'Home Dashboard',
  navMeals: 'Add Meal',
  navExpenses: 'Add Grocery Expense',
  navDeposits: 'Money Deposit',
  navMembers: 'Mess Members',
  navReports: 'Monthly Detailed Report',
  navAllMonths: 'All Months Report',
  navNewMonth: 'Start New Month',
  navChangeManager: 'Change Manager',
  navDeleteMess: 'Delete Mess',
  navSettings: 'Mess Settings',
  navProfile: 'My Profile',
  navUtilities: 'Utility & Fixed Bills',
  navFeasts: 'Feast & Tour',
  navCalculator: 'Mess Calculator',
  navActivityLog: 'Activity Log',
  navNotices: 'Notice Board & Polls',
  navBazarPlan: 'Shopping List & Duty',
  navMenuPlanner: 'Weekly Menu',
  navHouseRules: 'House Rules',
  sectionAccountMgmt: 'Account Management',
  sectionMessMgmt: 'Mess Management',
  searchMenuPlaceholder: 'Search menu...',
  notificationsTitle: 'Notifications',
  allCaughtUp: 'All caught up for this month.',
  lightMode: 'Light Mode',
  darkMode: 'Dark Mode',
  roleAdmin: 'Admin',
  roleManager: 'Manager',
  roleMember: 'Member',
  monthClosed: 'Month Closed',
  monthOpen: 'Month Open',

  kpiMealRate: 'Meal Rate',
  kpiMealRateHint: 'Auto: Expense / Total Meals',
  kpiTotalMeals: 'Total Meals',
  kpiTotalExpenses: 'Total Bazar',
  kpiTotalDeposits: 'Confirmed Deposits',
  kpiMessCash: 'Cash in Hand',
  kpiMyBalance: 'Your Balance',
  balanceRefund: 'Refund',
  balanceDue: 'Due',
  balanceSettled: 'Settled',
  pendingCountSuffix: 'pending approval',
  quickActions: 'Quick Actions',
  logMeal: 'Log Meal',
  addExpense: 'Add Expense',
  addDeposit: 'Add Deposit',
  copyInviteLink: 'Copy Invite Link',
  inviteCopied: 'Invite link copied',
  dailyMealsChartTitle: 'Daily Meals Trend',
  expenseBreakdownTitle: 'Expenses by Category',
  memberBalancesTitle: 'Member Balances',
  recentActivityTitle: 'Recent Activity',
  noDataYet: 'No entries recorded yet',
  noDataMonthHint: 'Start by adding daily meals, grocery expenses, or member deposits for this month.',

  mealsTitle: 'Daily Meal Entry',
  mealsSubtitle: 'Record breakfast, lunch, dinner, and guest meals. Meal rate updates automatically.',
  selectDate: 'Date',
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  guest: 'Guest',
  total: 'Total',
  noteOptional: 'Note (optional)',
  saveAllMeals: 'Save All Changes',
  saveMealRow: 'Save',
  savedSuccess: 'Saved successfully',
  dailySheetTab: 'Daily Sheet',
  monthlyHistoryTab: 'Monthly History',
  deleteEntry: 'Delete',
  confirmDelete: 'Confirm Delete',
  cancel: 'Cancel',
  save: 'Save',
  edit: 'Edit',
  add: 'Add',
  close: 'Close',
  member: 'Member',
  date: 'Date',
  actions: 'Actions',
  mealsLockedNotice: 'This month is closed. Only admins can modify entries.',
  ownMealsOnlyHint: 'As a member, you can update your own daily meal count.',
  fillDefaultMeals: 'Set 1/1/1 for Empty',

  expensesTitle: 'Grocery & Bazar Expenses',
  expensesSubtitle: 'Track every shared purchase accurately. All active members see updates live.',
  addExpenseTitle: 'Add Expense',
  editExpenseTitle: 'Edit Expense',
  category: 'Category',
  itemsDescription: 'Items / Details',
  itemsPlaceholder: 'e.g., Chicken 2kg, Rice 5kg, Onion, Oil',
  amount: 'Amount',
  paidBy: 'Paid By',
  allCategories: 'All Categories',
  searchPlaceholder: 'Search items or member...',
  noExpensesYet: 'No grocery expenses logged for this month.',
  logFirstExpense: 'Add First Expense',

  depositsTitle: 'Member Deposits',
  depositsSubtitle: 'Manage advance money collected from members for monthly bazar and bills.',
  addDepositTitle: 'Record Deposit',
  method: 'Method',
  status: 'Status',
  confirmed: 'Confirmed',
  pending: 'Pending',
  approve: 'Approve',
  markPending: 'Mark Pending',
  memberDepositHint: 'Deposits you submit stay pending until an admin confirms receipt.',
  noDepositsYet: 'No deposits logged for this month.',
  logFirstDeposit: 'Record First Deposit',
  totalConfirmedLabel: 'Confirmed Total',
  totalPendingLabel: 'Pending Approval',

  membersTitle: 'Members & Roles',
  membersSubtitle: 'Invite roommates with a secure link and manage admin permissions.',
  inviteCardTitle: 'Invite Link & Code',
  inviteCardDesc: 'Share this link with roommates. Anyone verified who opens it can join as a Member.',
  inviteCodeText: 'Invite Code',
  shareLinkText: 'Shareable Link',
  copyCode: 'Copy Code',
  codeCopied: 'Invite code copied',
  rotateCode: 'Generate New Code',
  rotateCodeConfirm: 'The old invite code will stop working immediately. Continue?',
  makeAdmin: 'Make Admin',
  makeMember: 'Make Member',
  removeMember: 'Remove',
  reactivateMember: 'Restore',
  removedSectionTitle: 'Removed Members',
  updateMyRoom: 'Update Room',
  displayName: 'Display Name',
  joinedDate: 'Joined',
  activeStatus: 'Active',
  removedStatus: 'Removed',
  cannotDemoteLastAdmin: 'Assign another admin before removing the last admin role.',

  reportsTitle: 'Monthly Report',
  reportsSubtitle: 'Complete breakdown of meal rate, fixed costs, deposits, and final member settlement.',
  printReport: 'Print Report',
  exportCsv: 'Export CSV',
  fixedCostPerMember: 'Fixed Cost / Member',
  fixedCostDesc: 'Optional shared cost (cook, wifi, gas, electricity) added equally per active member.',
  saveMonthSettings: 'Save Settings',
  closeMonthBtn: 'Close Month',
  reopenMonthBtn: 'Reopen Month',
  monthNoteLabel: 'Monthly Closing Note',
  summaryTableTitle: 'Member Settlement Sheet',
  colMember: 'Member',
  colMeals: 'Meals',
  colMealCost: 'Meal Cost',
  colFixedCost: 'Fixed Cost',
  colTotalCost: 'Total Cost',
  colDeposited: 'Deposited',
  colBazarPaid: 'Bazar Paid',
  colBalance: 'Balance',
  totalsRow: 'Total',
  formulaCaption: 'Meal Rate = Total Bazar Expense / Total Meals · Balance = Confirmed Deposit − (Meal Cost + Fixed Cost)',

  settingsTitle: 'Mess Settings',
  settingsSubtitle: 'Configure mess details, currency, personal profile, and language preference.',
  messInfoTitle: 'Mess Details',
  saveMessInfo: 'Save Mess Details',
  yourProfileTitle: 'Your Profile',
  saveProfile: 'Save Profile',
  languagePref: 'Interface Language',
  switchOrCreateMess: 'Switch or Add Mess',
  createAnotherMess: 'Create New Mess',
  joinAnotherMess: 'Join Another Mess',
  loadingText: 'Loading Easy Mess...',
  errorTitle: 'Something went wrong',
  retryBtn: 'Try Again',
  monthLabel: 'Month',

  profileTitle: 'My Personal Profile',
  profileSubtitle: 'Manage your photo, bio, unique Member ID, and choose what teammates can see.',
  editProfile: 'Edit Profile',
  viewProfile: 'View Profile',
  usernameLabel: 'Username',
  usernamePlaceholder: 'e.g., salman.khan',
  phonePrivateLabel: 'Phone Number (private by default)',
  phonePlaceholder: 'e.g., +880 17XX-XXXXXX',
  aboutMeLabel: 'About Me',
  aboutMePlaceholder: 'Share a short intro, study/work schedule, or dining preference...',
  memberIdLabel: 'Member ID',
  joiningDateLabel: 'Joined',
  uploadPhoto: 'Update Photo',
  uploadingPhoto: 'Uploading...',
  photoUpdated: 'Profile photo updated securely.',
  photoUploadHint: 'JPG, PNG or WebP — auto-compressed for fast loading (max 2 MB).',
  storageNotEnabled:
    'Firebase Storage is not ready yet. Enable Storage in Firebase Console and deploy storage.rules to upload profile photos.',
  privacySettingsTitle: 'Privacy Controls',
  privacySettingsDesc: 'Email and phone stay hidden by default. Only verified members of this mess can see items you enable.',
  privacyPrivateNote: 'Private by default — admins cannot reveal hidden fields.',
  showEmailLabel: 'Show Email to Mess Members',
  showPhoneLabel: 'Show Phone Number to Mess Members',
  showAboutMeLabel: 'Show About Me Bio',
  showRoomLabel: 'Show Room / Seat Label',
  showHistoryLabel: 'Show Monthly & Transaction History',
  privateHiddenNotice: 'Hidden by privacy settings',
  historyHiddenNotice: 'This member chose to keep their past monthly and transaction history private.',
  monthlyHistoryTitle: 'Monthly History',
  transactionHistoryTitle: 'Transaction History',
  noTransactionsYet: 'No transactions recorded yet.',
  copyMemberId: 'Copy Member ID',
  memberIdCopied: 'Member ID copied',
  profileSaved: 'Profile & privacy settings saved.',
  txDeposit: 'Deposit',
  txExpense: 'Bazar Paid',
  txMeal: 'Meals',
  makeManager: 'Make Manager',
  editMyProfileBtn: 'Edit My Profile',
  sharedProfileNote: 'Visible only to authenticated active members of your mess.',
  currentMonthStats: 'This Month Summary',
  otherExpensesLabel: 'Other Expenses',

  mealRequestTitle: 'Set Meal Request',
  mealRequestSubtitle: 'Configure your daily meals in seconds.',
  openMealRequestBtn: 'Smart Meal Request',
  autoMealTitle: 'Auto Meal',
  autoMealSubtitle: 'Automatically apply your saved breakfast, lunch & dinner quantities every day.',
  autoMealActiveBadge: 'ON',
  autoMealOffBadge: 'OFF',
  autoMealSavedOn: 'Auto Meal enabled and synced.',
  autoMealSavedOff: 'Auto Meal turned off.',
  mealBreakfastHint: 'Morning meal · 0.5–10',
  mealLunchHint: 'Midday meal · 0.5–10',
  mealDinnerHint: 'Evening meal · 0.5–10',
  totalMealsSelected: 'Total Meals',
  submitMealRequest: 'Submit Meal Request',
  confirmMealRequestTitle: 'Confirm Meal Request',
  confirmMealRequestDesc: 'Please review your selected meals before saving to the mess ledger.',
  confirmMealRequestBtn: 'Confirm & Save',
  mealRequestSaved: 'Meal request saved and synced live!',
  guestMealsOptional: 'Guest Meals & Note',
  stepSizeLabel: 'Step',
  todayLabel: 'Today',
  tomorrowLabel: 'Tomorrow',
  editRequestBtn: 'Go Back',
};

const bn: Translations = {
  brandName: 'ইজি মেস',
  tagline: 'শেয়ার্ড মেস হিসাব',
  authHeadline: 'প্রতিদিনের মিল, বাজার ও হিসাব — এক জায়গায় লাইভ।',
  authSubheadline:
    'ব্যাচেলর মেস ও হোস্টেলের জন্য তৈরি। স্বয়ংক্রিয় মিল রেট, সবার রিয়েল-টাইম ব্যালেন্স এবং মাসিক রিপোর্ট সাথে সাথে সব ফোনে আপডেট হবে।',
  continueWithGoogle: 'গুগল দিয়ে লগইন করুন',
  orContinueWithEmail: 'অথবা ইমেইল দিয়ে চালিয়ে যান',
  signInTab: 'লগইন',
  signUpTab: 'নতুন অ্যাকাউন্ট',
  emailLabel: 'ইমেইল ঠিকানা',
  passwordLabel: 'পাসওয়ার্ড',
  fullNameLabel: 'পুরো নাম',
  signInBtn: 'লগইন করুন',
  createAccountBtn: 'অ্যাকাউন্ট তৈরি করুন',
  authEmailNote: 'নতুন ইমেইল অ্যাকাউন্ট খুললে মেসে যুক্ত হওয়ার আগে ইমেইল ভেরিফাই করতে হবে।',
  authEmailNotEnabled:
    'ফায়ারবেস কনসোলে Email/Password লগইন এখনো চালু করা হয়নি। Firebase Console -> Authentication -> Sign-in method -> Email/Password চালু করুন, অথবা গুগল দিয়ে লগইন করুন।',
  forgotPassword: 'পাসওয়ার্ড ভুলে গেছেন?',
  resetEmailSent: 'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।',
  verifyEmailTitle: 'আপনার ইমেইল ভেরিফাই করুন',
  verifyEmailBody: 'আমরা আপনার ইমেইলে একটি ভেরিফিকেশন লিংক পাঠিয়েছি। লিংকে ক্লিক করার পর নিচের রিফ্রেশ বাটনে ক্লিক করুন।',
  resendVerificationBtn: 'আবার লিংক পাঠান',
  verificationSent: 'ভেরিফিকেশন ইমেইল আবার পাঠানো হয়েছে।',
  iveVerifiedBtn: 'ভেরিফাই সম্পন্ন — রিফ্রেশ করুন',
  signOut: 'লগআউট',
  switchLanguage: 'EN',

  welcomePrefix: 'স্বাগতম,',
  onboardingTitle: 'আপনার মেস চালু করুন',
  onboardingSubtitle: 'নতুন মেস তৈরি করে অ্যাডমিন হোন, অথবা ইনভাইট কোড দিয়ে অন্য মেসে যুক্ত হোন।',
  createMessTitle: 'নতুন মেস তৈরি করুন',
  createMessDesc: 'নতুন হিসাব শুরু করুন, লিংক দিয়ে মেম্বার যুক্ত করুন এবং মিল ও জমা পরিচালনা করুন।',
  joinMessTitle: 'ইনভাইট কোড দিয়ে যুক্ত হোন',
  joinMessDesc: 'ইনভাইট লিংক বা কোড থাকলে তা লিখে সরাসরি আপনার মেসে যুক্ত হয়ে যান।',
  messNameLabel: 'মেসের নাম',
  messNamePlaceholder: 'যেমন: ক্রিসেন্ট হাউজ ৪বি',
  messDescLabel: 'ঠিকানা বা সংক্ষিপ্ত নোট (ঐচ্ছিক)',
  messDescPlaceholder: 'যেমন: ধানমন্ডি রোড ৮, ৫ম তলা',
  currencyLabel: 'মুদ্রার চিহ্ন',
  roomLabel: 'রুম / সিট (ঐচ্ছিক)',
  roomPlaceholder: 'যেমন: রুম ২এ',
  createMessBtn: 'মেস তৈরি করুন',
  inviteCodeLabel: 'ইনভাইট কোড বা লিংক',
  inviteCodePlaceholder: 'যেমন: EM8K4P2X9Q',
  joinMessBtn: 'মেস খুঁজুন',
  inviteFoundPrefix: 'যুক্ত হওয়ার জন্য প্রস্তুত',
  confirmJoinBtn: 'এই মেসে যুক্ত হোন',
  invalidInviteCode: 'এই ইনভাইট কোডে কোনো মেস পাওয়া যায়নি। কোডটি আবার যাচাই করুন।',
  inactiveInviteCode: 'এই ইনভাইট কোডটি অ্যাডমিন কর্তৃক বন্ধ বা পরিবর্তন করা হয়েছে।',
  alreadyMember: 'আপনি ইতিমধ্যেই এই মেসের সদস্য।',
  backToOptions: 'পেছনে',
  yourMesses: 'আপনার মেসসমূহ',
  openMess: 'খুলুন',

  navOverview: 'হোম ড্যাশবোর্ড',
  navMeals: 'মিল যোগ করুন',
  navExpenses: 'বাজার খরচ যোগ',
  navDeposits: 'টাকা জমা',
  navMembers: 'মেস সদস্যবৃন্দ',
  navReports: 'মাসিক বিস্তারিত রিপোর্ট',
  navAllMonths: 'সকল মাসের রিপোর্ট',
  navNewMonth: 'নতুন মাস শুরু',
  navChangeManager: 'ম্যানেজার পরিবর্তন',
  navDeleteMess: 'মেস মুছে ফেলুন',
  navSettings: 'মেস সেটিংস',
  navProfile: 'আমার প্রোফাইল',
  navUtilities: 'ফিক্সড ও ইউটিলিটি বিল',
  navFeasts: 'ফিস্ট ও ট্যুর',
  navCalculator: 'মেস ক্যালকুলেটর',
  navActivityLog: 'পরিবর্তনের ইতিহাস',
  navNotices: 'নোটিশ বোর্ড ও পোল',
  navBazarPlan: 'বাজারের ফর্দ ও রুটিন',
  navMenuPlanner: 'সাপ্তাহিক মেনু',
  navHouseRules: 'মেসের নিয়মাবলী',
  sectionAccountMgmt: 'হিসাব ব্যবস্থাপনা',
  sectionMessMgmt: 'মেস ব্যবস্থাপনা',
  searchMenuPlaceholder: 'মেনু খুঁজুন...',
  notificationsTitle: 'নোটিফিকেশন',
  allCaughtUp: 'এই মাসে কোনো নতুন সতর্কবার্তা নেই।',
  lightMode: 'লাইট মোড',
  darkMode: 'ডার্ক মোড',
  roleAdmin: 'অ্যাডমিন',
  roleManager: 'ম্যানেজার',
  roleMember: 'মেম্বার',
  monthClosed: 'মাস ক্লোজড',
  monthOpen: 'মাস চলমান',

  kpiMealRate: 'মিল রেট',
  kpiMealRateHint: 'স্বয়ংক্রিয়: মোট খরচ / মোট মিল',
  kpiTotalMeals: 'মোট মিল',
  kpiTotalExpenses: 'মোট বাজার',
  kpiTotalDeposits: 'অনুমোদিত জমা',
  kpiMessCash: 'হাতে আছে',
  kpiMyBalance: 'আপনার ব্যালেন্স',
  balanceRefund: 'পাবে',
  balanceDue: 'দিতে হবে',
  balanceSettled: 'সমান',
  pendingCountSuffix: 'টি অনুমোদনের অপেক্ষায়',
  quickActions: 'দ্রুত কাজ',
  logMeal: 'মিল যোগ করুন',
  addExpense: 'খরচ যোগ করুন',
  addDeposit: 'জমা যোগ করুন',
  copyInviteLink: 'ইনভাইট লিংক কপি',
  inviteCopied: 'ইনভাইট লিংক কপি হয়েছে',
  dailyMealsChartTitle: 'দৈনিক মিলের গ্রাফ',
  expenseBreakdownTitle: 'খরচের খাতসমূহ',
  memberBalancesTitle: 'সদস্যদের ব্যালেন্স',
  recentActivityTitle: 'সাম্প্রতিক কার্যক্রম',
  noDataYet: 'এখনো কোনো তথ্য নেই',
  noDataMonthHint: 'এই মাসের প্রতিদিনের মিল, বাজার খরচ বা জমা যোগ করা শুরু করুন।',

  mealsTitle: 'দৈনিক মিল এন্ট্রি',
  mealsSubtitle: 'সকাল, দুপুর, রাত ও গেস্ট মিল লিখুন। মিল রেট স্বয়ংক্রিয়ভাবে হিসাব হবে।',
  selectDate: 'তারিখ',
  breakfast: 'সকাল',
  lunch: 'দুপুর',
  dinner: 'রাত',
  guest: 'গেস্ট',
  total: 'মোট',
  noteOptional: 'নোট (ঐচ্ছিক)',
  saveAllMeals: 'সব পরিবর্তন সংরক্ষণ',
  saveMealRow: 'সেভ',
  savedSuccess: 'সফলভাবে সংরক্ষিত হয়েছে',
  dailySheetTab: 'দৈনিক শিট',
  monthlyHistoryTab: 'মাসিক তালিকা',
  deleteEntry: 'মুছুন',
  confirmDelete: 'নিশ্চিত মুছুন',
  cancel: 'বাতিল',
  save: 'সংরক্ষণ',
  edit: 'এডিট',
  add: 'যোগ করুন',
  close: 'বন্ধ করুন',
  member: 'মেম্বার',
  date: 'তারিখ',
  actions: 'কাজ',
  mealsLockedNotice: 'এই মাসটি ক্লোজড। শুধু অ্যাডমিন পরিবর্তন করতে পারবেন।',
  ownMealsOnlyHint: 'মেম্বার হিসেবে আপনি শুধু নিজের প্রতিদিনের মিল পরিবর্তন করতে পারবেন।',
  fillDefaultMeals: 'খালি ঘরে ১/১/১ বসান',

  expensesTitle: 'বাজার ও মুদি খরচ',
  expensesSubtitle: 'প্রতিদিনের বাজারের হিসাব রাখুন। সকল সদস্য লাইভ আপডেট দেখতে পারবেন।',
  addExpenseTitle: 'খরচ যোগ করুন',
  editExpenseTitle: 'খরচ সম্পাদনা',
  category: 'খাত',
  itemsDescription: 'পণ্যের বিবরণ',
  itemsPlaceholder: 'যেমন: মুরগি ২ কেজি, চাল ৫ কেজি, পেঁয়াজ, তেল',
  amount: 'পরিমাণ (টাকা)',
  paidBy: 'যিনি কিনেছেন',
  allCategories: 'সব খাত',
  searchPlaceholder: 'পণ্য বা নাম খুঁজুন...',
  noExpensesYet: 'এই মাসে কোনো বাজার খরচ যোগ করা হয়নি।',
  logFirstExpense: 'প্রথম খরচ যোগ করুন',

  depositsTitle: 'সদস্যদের জমা',
  depositsSubtitle: 'বাজার ও বিলের জন্য সদস্যদের জমা দেওয়া টাকার হিসাব।',
  addDepositTitle: 'জমা যোগ করুন',
  method: 'মাধ্যম',
  status: 'অবস্থা',
  confirmed: 'অনুমোদিত',
  pending: 'অপেক্ষমাণ',
  approve: 'অনুমোদন করুন',
  markPending: 'অপেক্ষমাণ করুন',
  memberDepositHint: 'মেম্বারের দেওয়া জমা অ্যাডমিন অনুমোদন না করা পর্যন্ত অপেক্ষমাণ থাকবে।',
  noDepositsYet: 'এই মাসে কোনো জমা যোগ করা হয়নি।',
  logFirstDeposit: 'প্রথম জমা যোগ করুন',
  totalConfirmedLabel: 'মোট অনুমোদিত',
  totalPendingLabel: 'অনুমোদনের অপেক্ষায়',

  membersTitle: 'মেম্বার ও রোল',
  membersSubtitle: 'নিরাপদ লিংকের মাধ্যমে মেম্বার যুক্ত করুন এবং অ্যাডমিন রোল পরিচালনা করুন।',
  inviteCardTitle: 'ইনভাইট লিংক ও কোড',
  inviteCardDesc: 'রুমমেটদের সাথে এই লিংক শেয়ার করুন। ভেরিফাইড অ্যাকাউন্ট দিয়ে যুক্ত হলে মেম্বার হিসেবে যোগ হবে।',
  inviteCodeText: 'ইনভাইট কোড',
  shareLinkText: 'শেয়ার লিংক',
  copyCode: 'কোড কপি',
  codeCopied: 'ইনভাইট কোড কপি হয়েছে',
  rotateCode: 'নতুন কোড তৈরি করুন',
  rotateCodeConfirm: 'পুরোনো ইনভাইট কোডটি সাথে সাথে বন্ধ হয়ে যাবে। নিশ্চিত?',
  makeAdmin: 'অ্যাডমিন বানান',
  makeMember: 'মেম্বার করুন',
  removeMember: 'সরান',
  reactivateMember: 'ফিরিয়ে আনুন',
  removedSectionTitle: 'বাদ দেওয়া সদস্য',
  updateMyRoom: 'রুম আপডেট',
  displayName: 'নাম',
  joinedDate: 'যোগদান',
  activeStatus: 'সক্রিয়',
  removedStatus: 'বাদ দেওয়া',
  cannotDemoteLastAdmin: 'শেষ অ্যাডমিন সরানোর আগে অন্য কাউকে অ্যাডমিন বানান।',

  reportsTitle: 'মাসিক রিপোর্ট',
  reportsSubtitle: 'মিল রেট, ফিক্সড খরচ, জমা এবং সদস্যদের চূড়ান্ত হিসাব।',
  printReport: 'প্রিন্ট রিপোর্ট',
  exportCsv: 'CSV ডাউনলোড',
  fixedCostPerMember: 'ফিক্সড খরচ / মেম্বার',
  fixedCostDesc: 'বুয়া, ওয়াইফাই, গ্যাস বা বিদ্যুৎ বিল (প্রত্যেক সদস্যের জন্য সমানভাবে যুক্ত হবে)।',
  saveMonthSettings: 'সেটিংস সেভ করুন',
  closeMonthBtn: 'মাস ক্লোজ করুন',
  reopenMonthBtn: 'পুনরায় খুলুন',
  monthNoteLabel: 'মাসিক নোট',
  summaryTableTitle: 'সদস্যদের চূড়ান্ত হিসাব',
  colMember: 'সদস্য',
  colMeals: 'মিল',
  colMealCost: 'মিল খরচ',
  colFixedCost: 'ফিক্সড খরচ',
  colTotalCost: 'মোট খরচ',
  colDeposited: 'জমা',
  colBazarPaid: 'বাজার করেছেন',
  colBalance: 'ব্যালেন্স',
  totalsRow: 'মোট',
  formulaCaption: 'মিল রেট = মোট বাজার খরচ / মোট মিল · ব্যালেন্স = অনুমোদিত জমা − (মিল খরচ + ফিক্সড খরচ)',

  settingsTitle: 'মেস সেটিংস',
  settingsSubtitle: 'মেসের তথ্য, মুদ্রা, প্রোফাইল ও ভাষা পরিবর্তন করুন।',
  messInfoTitle: 'মেসের বিবরণ',
  saveMessInfo: 'মেসের তথ্য সেভ করুন',
  yourProfileTitle: 'আপনার প্রোফাইল',
  saveProfile: 'প্রোফাইল সেভ করুন',
  languagePref: 'অ্যাপের ভাষা',
  switchOrCreateMess: 'মেস পরিবর্তন বা নতুন মেস',
  createAnotherMess: 'নতুন মেস তৈরি করুন',
  joinAnotherMess: 'অন্য মেসে যুক্ত হোন',
  loadingText: 'ইজি মেস লোড হচ্ছে...',
  errorTitle: 'একটি সমস্যা হয়েছে',
  retryBtn: 'আবার চেষ্টা করুন',
  monthLabel: 'মাস',

  profileTitle: 'আমার ব্যক্তিগত প্রোফাইল',
  profileSubtitle: 'আপনার ছবি, পরিচিতি, মেম্বার আইডি এবং অন্য সদস্যরা কী দেখতে পারবেন তা নিয়ন্ত্রণ করুন।',
  editProfile: 'প্রোফাইল এডিট',
  viewProfile: 'প্রোফাইল দেখুন',
  usernameLabel: 'ইউজারনেম',
  usernamePlaceholder: 'যেমন: salman.khan',
  phonePrivateLabel: 'ফোন নম্বর (ডিফল্টভাবে গোপন)',
  phonePlaceholder: 'যেমন: +880 17XX-XXXXXX',
  aboutMeLabel: 'আমার সম্পর্কে',
  aboutMePlaceholder: 'সংক্ষেপে আপনার পরিচিতি, পেশা বা খাবারের পছন্দ লিখুন...',
  memberIdLabel: 'মেম্বার আইডি',
  joiningDateLabel: 'যোগদান',
  uploadPhoto: 'ছবি পরিবর্তন',
  uploadingPhoto: 'আপলোড হচ্ছে...',
  photoUpdated: 'প্রোফাইল ছবি নিরাপদে আপডেট হয়েছে।',
  photoUploadHint: 'JPG, PNG বা WebP — দ্রুত লোডের জন্য স্বয়ংক্রিয়ভাবে ছোট করা হয় (সর্বোচ্চ ২ এমবি)।',
  storageNotEnabled:
    'ফায়ারবেস স্টোরেজ এখনো চালু করা হয়নি। প্রোফাইল ছবি আপলোড করতে Firebase Console থেকে Storage চালু করুন এবং storage.rules ডিপ্লয় করুন।',
  privacySettingsTitle: 'প্রাইভেসি নিয়ন্ত্রণ',
  privacySettingsDesc: 'ইমেইল ও ফোন নম্বর ডিফল্টভাবে গোপন থাকে। আপনি যেগুলো চালু করবেন শুধু সেগুলোই একই মেসের সদস্যরা দেখবেন।',
  privacyPrivateNote: 'ডিফল্টভাবে গোপন — অ্যাডমিনও গোপন তথ্য প্রকাশ করতে পারবেন না।',
  showEmailLabel: 'মেস সদস্যদের ইমেইল দেখান',
  showPhoneLabel: 'মেস সদস্যদের ফোন নম্বর দেখান',
  showAboutMeLabel: 'আমার সম্পর্কে (About Me) দেখান',
  showRoomLabel: 'রুম / সিট দেখান',
  showHistoryLabel: 'মাসিক ও লেনদেনের ইতিহাস দেখান',
  privateHiddenNotice: 'প্রাইভেসি সেটিংসে গোপন রাখা হয়েছে',
  historyHiddenNotice: 'এই সদস্য তাঁর পূর্ববর্তী মাসিক ও লেনদেনের ইতিহাস গোপন রেখেছেন।',
  monthlyHistoryTitle: 'মাসিক ইতিহাস',
  transactionHistoryTitle: 'লেনদেনের ইতিহাস',
  noTransactionsYet: 'এখনো কোনো লেনদেন পাওয়া যায়নি।',
  copyMemberId: 'মেম্বার আইডি কপি',
  memberIdCopied: 'মেম্বার আইডি কপি হয়েছে',
  profileSaved: 'প্রোফাইল ও প্রাইভেসি সেটিংস সংরক্ষিত হয়েছে।',
  txDeposit: 'জমা',
  txExpense: 'বাজার খরচ',
  txMeal: 'মিল',
  makeManager: 'ম্যানেজার বানান',
  editMyProfileBtn: 'প্রোফাইল এডিট করুন',
  sharedProfileNote: 'শুধুমাত্র এই মেসের ভেরিফাইড ও সক্রিয় সদস্যরা এটি দেখতে পারবেন।',
  currentMonthStats: 'চলতি মাসের সারসংক্ষেপ',
  otherExpensesLabel: 'অন্যান্য খরচ',

  mealRequestTitle: 'মিল রিকুয়েস্ট সেট',
  mealRequestSubtitle: 'দ্রুত ও সহজে আপনার দৈনিক মিল নির্ধারণ করুন।',
  openMealRequestBtn: 'মিল রিকুয়েস্ট সেট',
  autoMealTitle: 'অটো মিল (Auto Meal)',
  autoMealSubtitle: 'চালু থাকলে প্রতিদিন আপনার সেট করা সকাল, দুপুর ও রাতের মিল স্বয়ংক্রিয়ভাবে অনুরোধ হবে।',
  autoMealActiveBadge: 'চালু',
  autoMealOffBadge: 'বন্ধ',
  autoMealSavedOn: 'অটো মিল চালু এবং সিঙ্ক হয়েছে।',
  autoMealSavedOff: 'অটো মিল বন্ধ করা হয়েছে।',
  mealBreakfastHint: 'সকালের নাস্তা · ০.৫–১০',
  mealLunchHint: 'দুপুরের খাবার · ০.৫–১০',
  mealDinnerHint: 'রাতের খাবার · ০.৫–১০',
  totalMealsSelected: 'মোট মিল',
  submitMealRequest: 'মিল রিকুয়েস্ট জমা দিন',
  confirmMealRequestTitle: 'মিল রিকুয়েস্ট নিশ্চিত করুন',
  confirmMealRequestDesc: 'মেস হিসাবে সংরক্ষণের আগে আপনার নির্বাচিত মিলগুলো একবার দেখে নিন।',
  confirmMealRequestBtn: 'নিশ্চিত ও সেভ করুন',
  mealRequestSaved: 'মিল রিকুয়েস্ট সফলভাবে সেভ ও লাইভ সিঙ্ক হয়েছে!',
  guestMealsOptional: 'গেস্ট মিল ও নোট',
  stepSizeLabel: 'ধাপ',
  todayLabel: 'আজ',
  tomorrowLabel: 'আগামীকাল',
  editRequestBtn: 'পরিবর্তন করুন',
};

export function getTranslations(lang: Language): Translations {
  return lang === 'bn' ? bn : en;
}

export const CATEGORY_LABELS: Record<ExpenseCategory, { en: string; bn: string }> = {
  groceries: { en: 'Groceries', bn: 'মুদি বাজার' },
  meat_fish: { en: 'Meat & Fish', bn: 'মাছ ও মাংস' },
  vegetables: { en: 'Vegetables', bn: 'সবজি' },
  rice_staples: { en: 'Rice & Staples', bn: 'চাল ও ডাল' },
  spices: { en: 'Spices & Oil', bn: 'মসলা ও তেল' },
  gas_utility: { en: 'Gas & Utility', bn: 'গ্যাস ও বিল' },
  other: { en: 'Other', bn: 'অন্যান্য' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, { en: string; bn: string }> = {
  cash: { en: 'Cash', bn: 'নগদ' },
  bkash: { en: 'bKash', bn: 'বিকাশ' },
  nagad: { en: 'Nagad', bn: 'নগদ (অ্যাপ)' },
  rocket: { en: 'Rocket', bn: 'রকেট' },
  bank: { en: 'Bank', bn: 'ব্যাংক' },
  other: { en: 'Other', bn: 'অন্যান্য' },
};

export const UTILITY_CATEGORY_LABELS: Record<UtilityCategory, { en: string; bn: string }> = {
  rent: { en: 'House Rent', bn: 'বাসা ভাড়া' },
  wifi: { en: 'WiFi / Internet', bn: 'ওয়াইফাই বিল' },
  gas: { en: 'Gas Bill', bn: 'গ্যাস বিল' },
  electricity: { en: 'Electricity', bn: 'বিদ্যুৎ বিল' },
  maid: { en: 'Cook / Maid', bn: 'বুয়া / খালার বিল' },
  water: { en: 'Water Bill', bn: 'পানির বিল' },
  trash: { en: 'Trash / Security', bn: 'ময়লা / সার্ভিস' },
  other: { en: 'Other Fixed', bn: 'অন্যান্য ফিক্সড' },
};

export const MONTH_NAMES_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

export const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatMonthLabel(month: string, lang: Language): string {
  const [y, m] = month.split('-');
  const idx = Number(m) - 1;
  if (!y || idx < 0 || idx > 11) return month;
  return lang === 'bn' ? `${MONTH_NAMES_BN[idx]} ${y}` : `${MONTH_NAMES_EN[idx]} ${y}`;
}
