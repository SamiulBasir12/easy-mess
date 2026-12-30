import {
  DepositEntry,
  ExpenseCategory,
  ExpenseEntry,
  Language,
  MealEntry,
  MemberSummary,
  MessMember,
  MonthSetting,
  MonthSummary,
  PersonalCharge,
} from '../types';
import { CATEGORY_LABELS } from './i18n';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, currency = '৳'): string {
  const abs = Math.abs(round2(amount));
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `-${currency}${formatted}` : `${currency}${formatted}`;
}

export function formatNumber(n: number, decimals = 2): string {
  const rounded = round2(n);
  return rounded.toLocaleString('en-US', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : decimals,
    maximumFractionDigits: decimals,
  });
}

export function calculateMonthSummary(
  month: string,
  members: MessMember[],
  meals: MealEntry[],
  expenses: ExpenseEntry[],
  deposits: DepositEntry[],
  monthSetting: MonthSetting | null,
  personalCharges: PersonalCharge[] = [],
): MonthSummary {
  const activeMembers = members.filter((m) => m.status === 'active');
  const fixedCostPerMember = monthSetting?.fixedCostPerMember ?? 0;
  const carryMap = monthSetting?.carryForwardBalances || {};

  const totalMeals = round2(meals.reduce((acc, m) => acc + Number(m.totalMeals || 0), 0));
  const totalExpenses = round2(expenses.reduce((acc, e) => acc + Number(e.amount || 0), 0));
  const totalConfirmedDeposits = round2(
    deposits
      .filter((d) => d.status === 'confirmed')
      .reduce((acc, d) => acc + Number(d.amount || 0), 0),
  );
  const totalPendingDeposits = round2(
    deposits
      .filter((d) => d.status === 'pending')
      .reduce((acc, d) => acc + Number(d.amount || 0), 0),
  );

  const mealRate = totalMeals > 0 ? round2(totalExpenses / totalMeals) : 0;

  // Include active members plus any removed member who still has entries or carry-forward in this month
  const memberIdsWithData = new Set<string>([
    ...meals.map((m) => m.memberUid),
    ...deposits.map((d) => d.memberUid),
    ...expenses.map((e) => e.paidByUid),
    ...personalCharges.map((c) => c.memberUid),
    ...Object.keys(carryMap),
  ]);
  const relevantMembers = members.filter(
    (m) => m.status === 'active' || memberIdsWithData.has(m.uid),
  );

  const memberSummaries: MemberSummary[] = relevantMembers.map((member) => {
    const mMeals = meals.filter((entry) => entry.memberUid === member.uid);
    const breakfastTotal = round2(mMeals.reduce((s, e) => s + Number(e.breakfast || 0), 0));
    const lunchTotal = round2(mMeals.reduce((s, e) => s + Number(e.lunch || 0), 0));
    const dinnerTotal = round2(mMeals.reduce((s, e) => s + Number(e.dinner || 0), 0));
    const guestTotal = round2(mMeals.reduce((s, e) => s + Number(e.guestMeals || 0), 0));
    const memberTotalMeals = round2(mMeals.reduce((s, e) => s + Number(e.totalMeals || 0), 0));

    const confirmedDeposits = round2(
      deposits
        .filter((d) => d.memberUid === member.uid && d.status === 'confirmed')
        .reduce((s, d) => s + Number(d.amount || 0), 0),
    );
    const pendingDeposits = round2(
      deposits
        .filter((d) => d.memberUid === member.uid && d.status === 'pending')
        .reduce((s, d) => s + Number(d.amount || 0), 0),
    );
    const bazarPaid = round2(
      expenses
        .filter((e) => e.paidByUid === member.uid)
        .reduce((s, e) => s + Number(e.amount || 0), 0),
    );
    const personalOtherCost = round2(
      personalCharges
        .filter((c) => c.memberUid === member.uid)
        .reduce((s, c) => s + Number(c.amount || 0), 0),
    );
    const rawCarry = Number(carryMap[member.uid] ?? 0);
    const carryForward = Number.isFinite(rawCarry) ? round2(rawCarry) : 0;

    const exactMealCost = memberTotalMeals * (totalMeals > 0 ? totalExpenses / totalMeals : 0);
    const mealCost = round2(exactMealCost);
    const fixedCost = member.status === 'active' ? round2(fixedCostPerMember) : 0;
    const totalCost = round2(mealCost + fixedCost + personalOtherCost);
    const balance = round2(confirmedDeposits + carryForward - totalCost);

    return {
      member,
      totalMeals: memberTotalMeals,
      breakfastTotal,
      lunchTotal,
      dinnerTotal,
      guestTotal,
      mealCost,
      fixedCost,
      personalOtherCost,
      totalCost,
      confirmedDeposits,
      pendingDeposits,
      carryForward,
      bazarPaid,
      balance,
    };
  });

  memberSummaries.sort((a, b) => b.totalMeals - a.totalMeals || a.member.displayName.localeCompare(b.member.displayName));

  const totalFixedCost = round2(memberSummaries.reduce((s, m) => s + m.fixedCost, 0));
  const totalPersonalOtherCost = round2(memberSummaries.reduce((s, m) => s + m.personalOtherCost, 0));
  const totalCarryForward = round2(memberSummaries.reduce((s, m) => s + m.carryForward, 0));
  const messCashBalance = round2(totalConfirmedDeposits - totalExpenses);

  return {
    month,
    totalMeals,
    totalExpenses,
    totalConfirmedDeposits,
    totalPendingDeposits,
    totalFixedCost,
    totalPersonalOtherCost,
    totalCarryForward,
    mealRate,
    messCashBalance,
    activeMemberCount: activeMembers.length,
    memberSummaries,
  };
}

export function getDailyMealSeries(meals: MealEntry[]): { date: string; label: string; total: number }[] {
  const map = new Map<string, number>();
  for (const m of meals) {
    map.set(m.date, round2((map.get(m.date) || 0) + Number(m.totalMeals || 0)));
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, total]) => ({
      date,
      label: date.slice(8, 10),
      total,
    }));
}

export function getDailyFinancialSeries(
  meals: MealEntry[],
  expenses: ExpenseEntry[],
  deposits: DepositEntry[],
): { date: string; label: string; meals: number; expenses: number; deposits: number }[] {
  const map = new Map<string, { meals: number; expenses: number; deposits: number }>();

  const ensure = (d: string) => {
    let entry = map.get(d);
    if (!entry) {
      entry = { meals: 0, expenses: 0, deposits: 0 };
      map.set(d, entry);
    }
    return entry;
  };

  for (const m of meals) {
    ensure(m.date).meals = round2(ensure(m.date).meals + Number(m.totalMeals || 0));
  }
  for (const e of expenses) {
    ensure(e.date).expenses = round2(ensure(e.date).expenses + Number(e.amount || 0));
  }
  for (const d of deposits) {
    if (d.status === 'confirmed') {
      ensure(d.date).deposits = round2(ensure(d.date).deposits + Number(d.amount || 0));
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => ({
      date,
      label: date.slice(8, 10),
      meals: val.meals,
      expenses: val.expenses,
      deposits: val.deposits,
    }));
}

export function getExpenseCategorySeries(
  expenses: ExpenseEntry[],
  lang: Language,
): { category: ExpenseCategory; name: string; value: number }[] {
  const map = new Map<ExpenseCategory, number>();
  for (const e of expenses) {
    map.set(e.category, round2((map.get(e.category) || 0) + Number(e.amount || 0)));
  }
  return Array.from(map.entries())
    .map(([category, value]) => ({
      category,
      name: CATEGORY_LABELS[category][lang],
      value,
    }))
    .sort((a, b) => b.value - a.value);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportMonthlyReportCsv(
  messName: string,
  summary: MonthSummary,
  currency: string,
): void {
  const headers = [
    'Member',
    'Role',
    'Meals',
    `Meal Cost (${currency})`,
    `Personal Other (${currency})`,
    `Fixed Cost (${currency})`,
    `Total Cost (${currency})`,
    `Carry Forward (${currency})`,
    `Confirmed Deposit (${currency})`,
    `Bazar Paid (${currency})`,
    `Balance (${currency})`,
    'Status',
  ];

  const rows = summary.memberSummaries.map((s) => [
    s.member.displayName,
    s.member.role,
    s.totalMeals,
    s.mealCost.toFixed(2),
    s.personalOtherCost.toFixed(2),
    s.fixedCost.toFixed(2),
    s.totalCost.toFixed(2),
    s.carryForward.toFixed(2),
    s.confirmedDeposits.toFixed(2),
    s.bazarPaid.toFixed(2),
    s.balance.toFixed(2),
    s.balance > 0.01 ? 'Refund' : s.balance < -0.01 ? 'Due' : 'Settled',
  ]);

  const footer = [
    'TOTAL',
    '',
    summary.totalMeals,
    round2(summary.memberSummaries.reduce((a, b) => a + b.mealCost, 0)).toFixed(2),
    summary.totalPersonalOtherCost.toFixed(2),
    summary.totalFixedCost.toFixed(2),
    round2(summary.memberSummaries.reduce((a, b) => a + b.totalCost, 0)).toFixed(2),
    summary.totalCarryForward.toFixed(2),
    summary.totalConfirmedDeposits.toFixed(2),
    summary.totalExpenses.toFixed(2),
    round2(summary.memberSummaries.reduce((a, b) => a + b.balance, 0)).toFixed(2),
    `Meal Rate: ${summary.mealRate.toFixed(2)}`,
  ];

  const csvContent = [
    [`Easy Mess Report — ${messName}`, `Month: ${summary.month}`, `Meal Rate: ${currency}${summary.mealRate.toFixed(2)}`],
    [],
    headers,
    ...rows,
    footer,
  ]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeName = messName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'mess';
  link.download = `easy-mess-${safeName}-${summary.month}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function extractInviteCodeFromInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('join=')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://easymess.local/${trimmed.replace(/^\?/, '?')}`);
      const codeParam = url.searchParams.get('join');
      if (codeParam) return codeParam.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
    }
  } catch {
    // Fall through to raw code parsing
  }
  return trimmed.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
}
