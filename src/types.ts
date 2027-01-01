export type Language = 'en' | 'bn';

export type MemberRole = 'admin' | 'manager' | 'member';
export type MemberStatus = 'active' | 'removed';
export type MessStatus = 'active' | 'archived';
export type DepositStatus = 'confirmed' | 'pending';
export type MonthStatus = 'open' | 'closed';

export type ExpenseCategory =
  | 'groceries'
  | 'meat_fish'
  | 'vegetables'
  | 'rice_staples'
  | 'spices'
  | 'gas_utility'
  | 'other';

export type PaymentMethod =
  | 'cash'
  | 'bkash'
  | 'nagad'
  | 'rocket'
  | 'bank'
  | 'other';

export type NavTab =
  | 'overview'
  | 'deposits'
  | 'meals'
  | 'expenses'
  | 'bazar_plan'
  | 'utilities'
  | 'feasts'
  | 'calculator'
  | 'reports'
  | 'all_months'
  | 'activity_log'
  | 'new_month'
  | 'members'
  | 'menu_planner'
  | 'notices'
  | 'house_rules'
  | 'change_manager'
  | 'settings'
  | 'delete_mess'
  | 'profile';

export interface ProfilePrivacy {
  showEmail: boolean;
  showPhone: boolean;
  showAboutMe: boolean;
  showRoom: boolean;
  showHistory: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  language: Language;
  activeMessId: string;
  photoURL: string;
  username?: string;
  phone?: string;
  aboutMe?: string;
  memberCode?: string;
  privacy?: ProfilePrivacy;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserMembership {
  messId: string;
  messName: string;
  role: MemberRole;
  joinedAt?: unknown;
}

export interface InviteCodeDoc {
  code: string;
  messId: string;
  messName: string;
  createdBy: string;
  active: boolean;
  createdAt?: unknown;
}

export interface MealCutoffConfig {
  enabled: boolean;
  breakfast: string; // HH:MM (24h)
  lunch: string; // HH:MM (24h)
  dinner: string; // HH:MM (24h)
}

export interface MessDoc {
  id: string;
  name: string;
  description: string;
  currency: string;
  inviteCode: string;
  createdBy: string;
  memberCount: number;
  status: MessStatus;
  mealCutoff?: MealCutoffConfig;
  paymentInfo?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AutoMealDefaults {
  breakfast: number;
  lunch: number;
  dinner: number;
}

export interface MessMember {
  uid: string;
  messId: string;
  displayName: string;
  role: MemberRole;
  status: MemberStatus;
  roomLabel: string;
  inviteCodeUsed: string;
  username?: string;
  photoURL?: string;
  aboutMe?: string;
  memberCode?: string;
  sharedEmail?: string;
  sharedPhone?: string;
  privacy?: ProfilePrivacy;
  autoMeal?: boolean;
  autoMealDefaults?: AutoMealDefaults;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface MealEntry {
  id: string;
  messId: string;
  memberUid: string;
  memberName: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  breakfast: number;
  lunch: number;
  dinner: number;
  guestMeals: number;
  totalMeals: number;
  note: string;
  enteredBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseEntry {
  id: string;
  messId: string;
  month: string;
  date: string;
  category: ExpenseCategory;
  items: string;
  amount: number;
  paidByUid: string;
  paidByName: string;
  receiptURL?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DepositEntry {
  id: string;
  messId: string;
  month: string;
  date: string;
  memberUid: string;
  memberName: string;
  amount: number;
  method: PaymentMethod;
  note: string;
  status: DepositStatus;
  recordedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MonthSetting {
  messId: string;
  month: string;
  status: MonthStatus;
  fixedCostPerMember: number;
  note: string;
  updatedBy: string;
  carryForwardBalances?: Record<string, number>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemberSummary {
  member: MessMember;
  totalMeals: number;
  breakfastTotal: number;
  lunchTotal: number;
  dinnerTotal: number;
  guestTotal: number;
  mealCost: number;
  fixedCost: number;
  personalOtherCost: number;
  totalCost: number;
  confirmedDeposits: number;
  pendingDeposits: number;
  carryForward: number;
  bazarPaid: number;
  balance: number; // confirmedDeposits + carryForward - totalCost (+ refund, - due)
}

export interface MonthSummary {
  month: string;
  totalMeals: number;
  totalExpenses: number;
  totalConfirmedDeposits: number;
  totalPendingDeposits: number;
  totalFixedCost: number;
  totalPersonalOtherCost: number;
  totalCarryForward: number;
  mealRate: number;
  messCashBalance: number; // totalConfirmedDeposits - totalExpenses
  activeMemberCount: number;
  memberSummaries: MemberSummary[];
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type UtilityCategory =
  | 'rent'
  | 'wifi'
  | 'gas'
  | 'electricity'
  | 'maid'
  | 'water'
  | 'trash'
  | 'other';

export interface UtilityBill {
  id: string;
  messId: string;
  month: string;
  category: UtilityCategory;
  title: string;
  amount: number;
  splitCount: number;
  perMemberAmount: number;
  dueDate: string;
  paidMemberUids: string[];
  note: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NoticePriority = 'urgent' | 'important' | 'info';

export interface MessNotice {
  id: string;
  messId: string;
  title: string;
  body: string;
  priority: NoticePriority;
  pinned: boolean;
  authorUid: string;
  authorName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PollStatus = 'open' | 'closed';

export interface MessPoll {
  id: string;
  messId: string;
  question: string;
  options: string[];
  status: PollStatus;
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PollVote {
  id: string;
  messId: string;
  pollId: string;
  voterUid: string;
  voterName: string;
  optionIndex: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DutyStatus = 'pending' | 'done';

export interface BazarDuty {
  id: string;
  messId: string;
  date: string;
  month: string;
  memberUid: string;
  memberName: string;
  note: string;
  status: DutyStatus;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShoppingItem {
  id: string;
  messId: string;
  name: string;
  quantity: string;
  estimatedCost: number;
  bought: boolean;
  expenseLogged: boolean;
  addedByUid: string;
  addedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WeekDayKey = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export interface WeeklyMenuDay {
  id: string;
  messId: string;
  dayKey: WeekDayKey;
  breakfast: string;
  lunch: string;
  dinner: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type RuleCategory = 'timing' | 'meals' | 'guests' | 'cleanliness' | 'finance' | 'general';

export interface HouseRule {
  id: string;
  messId: string;
  title: string;
  description: string;
  category: RuleCategory;
  order: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PersonalCharge {
  id: string;
  messId: string;
  month: string;
  date: string;
  memberUid: string;
  memberName: string;
  title: string;
  amount: number;
  note: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MealLeave {
  id: string;
  messId: string;
  memberUid: string;
  memberName: string;
  startDate: string;
  endDate: string;
  reason: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FeastStatus = 'open' | 'settled';

export interface FeastEvent {
  id: string;
  messId: string;
  title: string;
  date: string;
  totalAmount: number;
  participantUids: string[];
  paidMemberUids: string[];
  status: FeastStatus;
  note: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ContactCategory =
  | 'landlord'
  | 'maid'
  | 'gas_water'
  | 'wifi'
  | 'electrician'
  | 'hospital'
  | 'other';

export interface EmergencyContact {
  id: string;
  messId: string;
  name: string;
  phone: string;
  category: ContactCategory;
  note: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ActivityEntityType =
  | 'meal'
  | 'expense'
  | 'deposit'
  | 'utility'
  | 'personal_charge'
  | 'month'
  | 'member';

export type ActivityActionType = 'create' | 'update' | 'delete' | 'status';

export interface ActivityLogEntry {
  id: string;
  messId: string;
  month: string;
  entityType: ActivityEntityType;
  action: ActivityActionType;
  actorUid: string;
  actorName: string;
  targetName: string;
  summary: string;
  detail: string;
  createdAt?: unknown;
}

