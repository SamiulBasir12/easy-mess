import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { DepositEntry, ExpenseEntry, MealEntry, MonthSetting } from '../types';
import { calculateMonthSummary } from './calculations';
import { db } from './firebase';

export interface MemberMonthlyHistoryRow {
  month: string;
  meals: number;
  mealRate: number;
  mealCost: number;
  fixedCost: number;
  totalCost: number;
  deposited: number;
  bazarPaid: number;
  balance: number;
}

export interface MemberTransactionRow {
  id: string;
  date: string;
  type: 'deposit' | 'expense' | 'meal';
  title: string;
  detail: string;
  amountOrCount: number;
  status?: 'confirmed' | 'pending';
}

export interface MemberHistoryPayload {
  monthlyRows: MemberMonthlyHistoryRow[];
  transactions: MemberTransactionRow[];
}

/**
 * Loads bounded, quota-friendly historical data for a specific member
 * across all months of the mess using one-time reads.
 */
export async function fetchMemberHistory(
  messId: string,
  memberUid: string,
): Promise<MemberHistoryPayload> {
  const [mealsSnap, expensesSnap, depositsSnap, monthsSnap, membersSnap] = await Promise.all([
    getDocs(query(collection(db, 'messes', messId, 'meals'), orderBy('date', 'desc'), limit(800))),
    getDocs(query(collection(db, 'messes', messId, 'expenses'), orderBy('date', 'desc'), limit(400))),
    getDocs(query(collection(db, 'messes', messId, 'deposits'), orderBy('date', 'desc'), limit(400))),
    getDocs(query(collection(db, 'messes', messId, 'months'), limit(48))),
    getDocs(query(collection(db, 'messes', messId, 'members'), limit(120))),
  ]);

  const meals = mealsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MealEntry, 'id'>) }));
  const expenses = expensesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExpenseEntry, 'id'>) }));
  const deposits = depositsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DepositEntry, 'id'>) }));
  const members = membersSnap.docs.map((d) => d.data() as import('../types').MessMember);

  const monthSettings = new Map<string, MonthSetting>();
  monthsSnap.forEach((d) => {
    monthSettings.set(d.id, d.data() as MonthSetting);
  });

  const monthSet = new Set<string>();
  meals.forEach((m) => monthSet.add(m.month));
  expenses.forEach((e) => monthSet.add(e.month));
  deposits.forEach((dep) => monthSet.add(dep.month));
  monthSettings.forEach((_v, k) => monthSet.add(k));

  const sortedMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));

  const monthlyRows: MemberMonthlyHistoryRow[] = [];
  for (const month of sortedMonths) {
    const mMeals = meals.filter((m) => m.month === month);
    const mExpenses = expenses.filter((e) => e.month === month);
    const mDeposits = deposits.filter((d) => d.month === month);
    const setting = monthSettings.get(month) || null;

    const hasMemberActivity =
      mMeals.some((m) => m.memberUid === memberUid) ||
      mExpenses.some((e) => e.paidByUid === memberUid) ||
      mDeposits.some((d) => d.memberUid === memberUid) ||
      (setting?.fixedCostPerMember || 0) > 0;

    if (!hasMemberActivity) continue;

    const summary = calculateMonthSummary(
      month,
      members,
      mMeals,
      mExpenses,
      mDeposits,
      setting,
    );

    const mySummary = summary.memberSummaries.find((ms) => ms.member.uid === memberUid);
    if (!mySummary) continue;

    monthlyRows.push({
      month,
      meals: mySummary.totalMeals,
      mealRate: summary.mealRate,
      mealCost: mySummary.mealCost,
      fixedCost: mySummary.fixedCost,
      totalCost: mySummary.totalCost,
      deposited: mySummary.confirmedDeposits,
      bazarPaid: mySummary.bazarPaid,
      balance: mySummary.balance,
    });
  }

  const transactions: MemberTransactionRow[] = [];

  deposits
    .filter((d) => d.memberUid === memberUid)
    .forEach((d) => {
      transactions.push({
        id: `dep_${d.id}`,
        date: d.date,
        type: 'deposit',
        title: d.method.toUpperCase(),
        detail: d.note || '',
        amountOrCount: d.amount,
        status: d.status,
      });
    });

  expenses
    .filter((e) => e.paidByUid === memberUid)
    .forEach((e) => {
      transactions.push({
        id: `exp_${e.id}`,
        date: e.date,
        type: 'expense',
        title: e.items,
        detail: e.category,
        amountOrCount: e.amount,
      });
    });

  meals
    .filter((m) => m.memberUid === memberUid && m.totalMeals > 0)
    .forEach((m) => {
      transactions.push({
        id: `meal_${m.id}`,
        date: m.date,
        type: 'meal',
        title: `B:${m.breakfast} · L:${m.lunch} · D:${m.dinner}${m.guestMeals > 0 ? ` · G:${m.guestMeals}` : ''}`,
        detail: m.note || '',
        amountOrCount: m.totalMeals,
      });
    });

  transactions.sort((a, b) => b.date.localeCompare(a.date));

  return {
    monthlyRows,
    transactions: transactions.slice(0, 80),
  };
}
