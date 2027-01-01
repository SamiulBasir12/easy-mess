import {
  ActivityLogEntry,
  DepositEntry,
  ExpenseEntry,
  MealEntry,
  MonthSummary,
  PersonalCharge,
  UtilityBill,
} from '../types';
import { round2 } from './calculations';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeXml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeFileSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'easy-mess'
  );
}

function triggerDownload(content: string, mimeType: string, filename: string): void {
  // Prepend UTF-8 BOM so Excel opens Bangla & Unicode symbols cleanly without garbled text
  const blob = new Blob(['\uFEFF' + content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function rowsToCsv(rows: (string | number | null | undefined)[][]): string {
  return rows.map((line) => line.map(escapeCsvCell).join(',')).join('\r\n');
}

export function exportSummaryCsvUtf8(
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

  const dataRows = summary.memberSummaries.map((s) => [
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

  const csv = rowsToCsv([
    [`Easy Mess Summary — ${messName}`, `Month: ${summary.month}`, `Meal Rate: ${currency}${summary.mealRate.toFixed(2)}`],
    [],
    headers,
    ...dataRows,
    footer,
  ]);
  triggerDownload(csv, 'text/csv;charset=utf-8;', `${safeFileSlug(messName)}-summary-${summary.month}.csv`);
}

export function exportMealsCsv(messName: string, month: string, meals: MealEntry[]): void {
  const sorted = [...meals].sort((a, b) => a.date.localeCompare(b.date) || a.memberName.localeCompare(b.memberName));
  const csv = rowsToCsv([
    [`Easy Mess Meals — ${messName}`, `Month: ${month}`, `Records: ${sorted.length}`],
    [],
    ['Date', 'Member', 'Breakfast', 'Lunch', 'Dinner', 'Guest Meals', 'Total Meals', 'Note'],
    ...sorted.map((m) => [
      m.date,
      m.memberName,
      m.breakfast,
      m.lunch,
      m.dinner,
      m.guestMeals,
      m.totalMeals,
      m.note || '',
    ]),
  ]);
  triggerDownload(csv, 'text/csv;charset=utf-8;', `${safeFileSlug(messName)}-meals-${month}.csv`);
}

export function exportExpensesCsv(
  messName: string,
  month: string,
  currency: string,
  expenses: ExpenseEntry[],
): void {
  const sorted = [...expenses].sort((a, b) => a.date.localeCompare(b.date));
  const total = round2(sorted.reduce((sum, e) => sum + Number(e.amount || 0), 0));
  const csv = rowsToCsv([
    [`Easy Mess Expenses — ${messName}`, `Month: ${month}`, `Total: ${currency}${total.toFixed(2)}`],
    [],
    ['Date', 'Category', 'Items / Details', `Amount (${currency})`, 'Paid By', 'Receipt URL'],
    ...sorted.map((e) => [
      e.date,
      e.category,
      e.items,
      Number(e.amount || 0).toFixed(2),
      e.paidByName,
      e.receiptURL || '',
    ]),
    ['TOTAL', '', '', total.toFixed(2), '', ''],
  ]);
  triggerDownload(csv, 'text/csv;charset=utf-8;', `${safeFileSlug(messName)}-expenses-${month}.csv`);
}

export function exportDepositsCsv(
  messName: string,
  month: string,
  currency: string,
  deposits: DepositEntry[],
): void {
  const sorted = [...deposits].sort((a, b) => a.date.localeCompare(b.date));
  const confirmed = round2(sorted.filter((d) => d.status === 'confirmed').reduce((s, d) => s + Number(d.amount || 0), 0));
  const csv = rowsToCsv([
    [`Easy Mess Deposits — ${messName}`, `Month: ${month}`, `Confirmed Total: ${currency}${confirmed.toFixed(2)}`],
    [],
    ['Date', 'Member', `Amount (${currency})`, 'Method', 'Status', 'Note'],
    ...sorted.map((d) => [
      d.date,
      d.memberName,
      Number(d.amount || 0).toFixed(2),
      d.method,
      d.status,
      d.note || '',
    ]),
    ['CONFIRMED TOTAL', '', confirmed.toFixed(2), '', '', ''],
  ]);
  triggerDownload(csv, 'text/csv;charset=utf-8;', `${safeFileSlug(messName)}-deposits-${month}.csv`);
}

export function exportFullBackupCsv(params: {
  messName: string;
  month: string;
  currency: string;
  summary: MonthSummary;
  meals: MealEntry[];
  expenses: ExpenseEntry[];
  deposits: DepositEntry[];
  utilities?: UtilityBill[];
  personalCharges?: PersonalCharge[];
}): void {
  const { messName, month, currency, summary, meals, expenses, deposits, utilities = [], personalCharges = [] } = params;
  const rows: (string | number)[][] = [
    [`EASY MESS FULL MONTHLY BACKUP — ${messName}`, `Month: ${month}`, `Generated: ${new Date().toISOString().slice(0, 10)}`],
    [],
    ['=== 1. MEMBER SETTLEMENT SUMMARY ==='],
    [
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
    ],
    ...summary.memberSummaries.map((s) => [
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
    ]),
    [],
    ['=== 2. DAILY MEALS ==='],
    ['Date', 'Member', 'Breakfast', 'Lunch', 'Dinner', 'Guest Meals', 'Total Meals', 'Note'],
    ...[...meals]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((m) => [m.date, m.memberName, m.breakfast, m.lunch, m.dinner, m.guestMeals, m.totalMeals, m.note || '']),
    [],
    ['=== 3. BAZAR / GROCERY EXPENSES ==='],
    ['Date', 'Category', 'Items', `Amount (${currency})`, 'Paid By'],
    ...[...expenses]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => [e.date, e.category, e.items, Number(e.amount || 0).toFixed(2), e.paidByName]),
    [],
    ['=== 4. MEMBER DEPOSITS ==='],
    ['Date', 'Member', `Amount (${currency})`, 'Method', 'Status', 'Note'],
    ...[...deposits]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => [d.date, d.memberName, Number(d.amount || 0).toFixed(2), d.method, d.status, d.note || '']),
  ];

  if (personalCharges.length > 0) {
    rows.push([]);
    rows.push(['=== 5. PERSONAL OTHER CHARGES ===']);
    rows.push(['Date', 'Member', 'Title', `Amount (${currency})`, 'Note']);
    for (const c of personalCharges) {
      rows.push([c.date, c.memberName, c.title, Number(c.amount || 0).toFixed(2), c.note || '']);
    }
  }

  if (utilities.length > 0) {
    rows.push([]);
    rows.push(['=== 6. UTILITY / FIXED BILLS ===']);
    rows.push(['Due Date', 'Category', 'Title', `Total (${currency})`, `Per Member (${currency})`, 'Paid Count']);
    for (const u of utilities) {
      rows.push([
        u.dueDate,
        u.category,
        u.title,
        Number(u.amount || 0).toFixed(2),
        Number(u.perMemberAmount || 0).toFixed(2),
        u.paidMemberUids.length,
      ]);
    }
  }

  triggerDownload(
    rowsToCsv(rows),
    'text/csv;charset=utf-8;',
    `${safeFileSlug(messName)}-full-backup-${month}.csv`,
  );
}

interface SheetDef {
  name: string;
  headers: string[];
  rows: (string | number)[][];
}

function buildWorksheetXml(sheet: SheetDef): string {
  const safeSheetName = escapeXml(sheet.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  const renderCell = (val: string | number, styleId: string) => {
    const isNum = typeof val === 'number' && Number.isFinite(val);
    return `<Cell ss:StyleID="${styleId}"><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(val)}</Data></Cell>`;
  };
  const headerXml = `<Row ss:Height="24">${sheet.headers.map((h) => renderCell(h, 'Header')).join('')}</Row>`;
  const bodyXml = sheet.rows
    .map(
      (r, idx) =>
        `<Row ss:Height="20">${r
          .map((cell) => renderCell(cell, idx % 2 === 1 ? 'AltRow' : 'Body'))
          .join('')}</Row>`,
    )
    .join('');

  return `<Worksheet ss:Name="${safeSheetName}"><Table>${headerXml}${bodyXml}</Table></Worksheet>`;
}

/**
 * Generates a real multi-sheet Excel XML workbook (.xls) with styled headers
 * and full Unicode/Bangla support — zero external dependencies required.
 */
export function exportMonthlyExcelWorkbook(params: {
  messName: string;
  month: string;
  currency: string;
  summary: MonthSummary;
  meals: MealEntry[];
  expenses: ExpenseEntry[];
  deposits: DepositEntry[];
  utilities?: UtilityBill[];
  personalCharges?: PersonalCharge[];
}): void {
  const { messName, month, currency, summary, meals, expenses, deposits, utilities = [], personalCharges = [] } = params;

  const sheets: SheetDef[] = [
    {
      name: 'Summary',
      headers: [
        'Member',
        'Role',
        'Meals',
        `Meal Cost (${currency})`,
        `Personal Other (${currency})`,
        `Fixed Cost (${currency})`,
        `Total Cost (${currency})`,
        `Carry Forward (${currency})`,
        `Deposit (${currency})`,
        `Bazar Paid (${currency})`,
        `Balance (${currency})`,
        'Status',
      ],
      rows: [
        ...summary.memberSummaries.map((s) => [
          s.member.displayName,
          s.member.role,
          s.totalMeals,
          s.mealCost,
          s.personalOtherCost,
          s.fixedCost,
          s.totalCost,
          s.carryForward,
          s.confirmedDeposits,
          s.bazarPaid,
          s.balance,
          s.balance > 0.01 ? 'Refund' : s.balance < -0.01 ? 'Due' : 'Settled',
        ]),
        [
          'TOTAL',
          '',
          summary.totalMeals,
          round2(summary.memberSummaries.reduce((a, b) => a + b.mealCost, 0)),
          summary.totalPersonalOtherCost,
          summary.totalFixedCost,
          round2(summary.memberSummaries.reduce((a, b) => a + b.totalCost, 0)),
          summary.totalCarryForward,
          summary.totalConfirmedDeposits,
          summary.totalExpenses,
          round2(summary.memberSummaries.reduce((a, b) => a + b.balance, 0)),
          `Rate: ${summary.mealRate.toFixed(2)}`,
        ],
      ],
    },
    {
      name: 'Meals',
      headers: ['Date', 'Member', 'Breakfast', 'Lunch', 'Dinner', 'Guest', 'Total', 'Note'],
      rows: [...meals]
        .sort((a, b) => a.date.localeCompare(b.date) || a.memberName.localeCompare(b.memberName))
        .map((m) => [m.date, m.memberName, m.breakfast, m.lunch, m.dinner, m.guestMeals, m.totalMeals, m.note || '']),
    },
    {
      name: 'Expenses',
      headers: ['Date', 'Category', 'Items', `Amount (${currency})`, 'Paid By'],
      rows: [...expenses]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((e) => [e.date, e.category, e.items, Number(e.amount || 0), e.paidByName]),
    },
    {
      name: 'Deposits',
      headers: ['Date', 'Member', `Amount (${currency})`, 'Method', 'Status', 'Note'],
      rows: [...deposits]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d) => [d.date, d.memberName, Number(d.amount || 0), d.method, d.status, d.note || '']),
    },
  ];

  if (personalCharges.length > 0) {
    sheets.push({
      name: 'Personal Charges',
      headers: ['Date', 'Member', 'Title', `Amount (${currency})`, 'Note'],
      rows: personalCharges.map((c) => [c.date, c.memberName, c.title, Number(c.amount || 0), c.note || '']),
    });
  }

  if (utilities.length > 0) {
    sheets.push({
      name: 'Utilities',
      headers: ['Due Date', 'Category', 'Title', `Amount (${currency})`, `Per Member (${currency})`, 'Paid Count'],
      rows: utilities.map((u) => [
        u.dueDate,
        u.category,
        u.title,
        Number(u.amount || 0),
        Number(u.perMemberAmount || 0),
        u.paidMemberUids.length,
      ]),
    });
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF" ss:Size="11"/>
   <Interior ss:Color="#0F766E" ss:Pattern="Solid"/>
   <Alignment ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="Body">
   <Font ss:Size="10"/>
   <Alignment ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="AltRow">
   <Font ss:Size="10"/>
   <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
   <Alignment ss:Vertical="Center"/>
  </Style>
 </Styles>
 ${sheets.map(buildWorksheetXml).join('\n')}
</Workbook>`;

  triggerDownload(
    xml,
    'application/vnd.ms-excel;charset=utf-8;',
    `${safeFileSlug(messName)}-backup-${month}.xls`,
  );
}

export function exportActivityLogsCsv(
  messName: string,
  month: string,
  logs: ActivityLogEntry[],
): void {
  const formatTime = (val: unknown): string => {
    if (!val) return '';
    if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
      return (val as { toDate: () => Date }).toDate().toLocaleString('en-GB');
    }
    return '';
  };

  const csv = rowsToCsv([
    [`Easy Mess Activity Log — ${messName}`, `Filter Month: ${month}`, `Records: ${logs.length}`],
    [],
    ['Timestamp', 'Month', 'Actor', 'Category', 'Action', 'Target', 'Summary', 'Details'],
    ...logs.map((l) => [
      formatTime(l.createdAt),
      l.month,
      l.actorName,
      l.entityType,
      l.action,
      l.targetName || '',
      l.summary,
      l.detail || '',
    ]),
  ]);

  triggerDownload(
    csv,
    'text/csv;charset=utf-8;',
    `${safeFileSlug(messName)}-activity-log-${month}.csv`,
  );
}
