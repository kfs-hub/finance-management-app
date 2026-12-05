import { formatShortMonthLabel } from '@/lib/format';
import type { Category, Transaction } from '@/types/database';

export interface MonthlySummary {
  income: number;
  expenses: number;
  savings: number;
  savingsRate: number | null;
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  name: string;
  color: string;
  amount: number;
  percentage: number;
}

export interface MonthlyTrendItem {
  month: string;
  label: string;
  income: number;
  expenses: number;
  savings: number;
}

export interface CategoryPeriodComparison {
  categoryId: string | null;
  name: string;
  color: string;
  currentAmount: number;
  previousAmount: number;
  difference: number;
  percentageChange: number | null;
}

const UNCATEGORIZED_KEY = '__uncategorized__';
const FALLBACK_COLORS = [
  '#6366f1',
  '#f97316',
  '#06b6d4',
  '#ec4899',
  '#eab308',
  '#a855f7',
  '#14b8a6',
  '#ef4444',
  '#64748b',
];

function resolveCategoryMeta(
  categoryId: string | null,
  categoryMap: Map<string, Category>,
  index: number
): { name: string; color: string } {
  if (!categoryId) {
    return { name: 'Uncategorized', color: '#94a3b8' };
  }
  const cat = categoryMap.get(categoryId);
  if (cat) {
    return { name: cat.name, color: cat.color };
  }
  return {
    name: 'Deleted Category',
    color: FALLBACK_COLORS[index % FALLBACK_COLORS.length],
  };
}

export function monthlySummary(transactions: Transaction[]): MonthlySummary {
  let income = 0;
  let expenses = 0;

  for (const tx of transactions) {
    const amount = Number(tx.amount) || 0;
    if (tx.type === 'income') {
      income += amount;
    } else if (tx.type === 'expense') {
      expenses += amount;
    }
  }

  const savings = income - expenses;
  const savingsRate = income > 0 ? (savings / income) * 100 : null;

  return {
    income: Math.round(income * 100) / 100,
    expenses: Math.round(expenses * 100) / 100,
    savings: Math.round(savings * 100) / 100,
    savingsRate,
  };
}

export function categoryBreakdown(
  transactions: Transaction[],
  categories: Category[] = []
): CategoryBreakdownItem[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, number>();
  let totalSpend = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const amount = Number(tx.amount) || 0;
    if (amount <= 0) continue;

    const key = tx.category_id ?? UNCATEGORIZED_KEY;
    totals.set(key, (totals.get(key) ?? 0) + amount);
    totalSpend += amount;
  }

  if (totalSpend <= 0) {
    return [];
  }

  return Array.from(totals.entries())
    .map(([key, amount], index) => {
      const categoryId = key === UNCATEGORIZED_KEY ? null : key;
      const meta = resolveCategoryMeta(categoryId, categoryMap, index);
      const roundedAmount = Math.round(amount * 100) / 100;
      return {
        categoryId,
        name: meta.name,
        color: meta.color,
        amount: roundedAmount,
        percentage: (roundedAmount / totalSpend) * 100,
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export function monthlyTrend(transactions: Transaction[]): MonthlyTrendItem[] {
  const byMonth = new Map<string, { income: number; expenses: number }>();

  for (const tx of transactions) {
    const month = tx.date?.slice(0, 7);
    if (!month || !/^\d{4}-\d{2}$/.test(month)) continue;

    const entry = byMonth.get(month) ?? { income: 0, expenses: 0 };
    const amount = Number(tx.amount) || 0;

    if (tx.type === 'income') {
      entry.income += amount;
    } else if (tx.type === 'expense') {
      entry.expenses += amount;
    }

    byMonth.set(month, entry);
  }

  return Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, values]) => {
      const income = Math.round(values.income * 100) / 100;
      const expenses = Math.round(values.expenses * 100) / 100;
      return {
        month,
        label: formatShortMonthLabel(month),
        income,
        expenses,
        savings: Math.round((income - expenses) * 100) / 100,
      };
    });
}

export function comparePeriods(
  current: Transaction[],
  previous: Transaction[],
  categories: Category[] = []
): CategoryPeriodComparison[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const currentTotals = new Map<string, number>();
  const previousTotals = new Map<string, number>();
  const keys = new Set<string>();

  for (const tx of current) {
    if (tx.type !== 'expense') continue;
    const key = tx.category_id ?? UNCATEGORIZED_KEY;
    const amount = Number(tx.amount) || 0;
    currentTotals.set(key, (currentTotals.get(key) ?? 0) + amount);
    keys.add(key);
  }

  for (const tx of previous) {
    if (tx.type !== 'expense') continue;
    const key = tx.category_id ?? UNCATEGORIZED_KEY;
    const amount = Number(tx.amount) || 0;
    previousTotals.set(key, (previousTotals.get(key) ?? 0) + amount);
    keys.add(key);
  }

  return Array.from(keys)
    .map((key, index) => {
      const categoryId = key === UNCATEGORIZED_KEY ? null : key;
      const meta = resolveCategoryMeta(categoryId, categoryMap, index);
      const currentAmount =
        Math.round((currentTotals.get(key) ?? 0) * 100) / 100;
      const previousAmount =
        Math.round((previousTotals.get(key) ?? 0) * 100) / 100;
      const difference =
        Math.round((currentAmount - previousAmount) * 100) / 100;

      let percentageChange: number | null = 0;
      if (previousAmount > 0) {
        percentageChange = ((currentAmount - previousAmount) / previousAmount) * 100;
      } else if (currentAmount > 0) {
        percentageChange = null;
      }

      return {
        categoryId,
        name: meta.name,
        color: meta.color,
        currentAmount,
        previousAmount,
        difference,
        percentageChange,
      };
    })
    .sort((a, b) => b.currentAmount - a.currentAmount || b.previousAmount - a.previousAmount);
}
