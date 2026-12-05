import { categoryBreakdown, comparePeriods, monthlySummary } from '@/lib/analysis';
import { computeBudgetStatus } from '@/lib/budgets';
import { formatCurrency, formatDate, getPreviousMonth } from '@/lib/format';
import type { Budget, Category, Transaction } from '@/types/database';

export type InsightSeverity = 'danger' | 'warning' | 'info' | 'success';

export type InsightKind =
  | 'top-category'
  | 'trend-up'
  | 'trend-down'
  | 'budget'
  | 'savings'
  | 'anomaly';

export interface SpendingInsight {
  id: string;
  kind: InsightKind;
  severity: InsightSeverity;
  title: string;
  description: string;
}

const SEVERITY_ORDER: Record<InsightSeverity, number> = {
  danger: 0,
  warning: 1,
  info: 2,
  success: 3,
};

export function generateSpendingInsights(params: {
  month: string;
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
}): SpendingInsight[] {
  const { month, transactions, categories, budgets } = params;
  const insights: SpendingInsight[] = [];

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const prevMonth = getPreviousMonth(month);

  const currentMonthTxs = transactions.filter((tx) =>
    tx.date.startsWith(month)
  );
  const prevMonthTxs = transactions.filter((tx) =>
    tx.date.startsWith(prevMonth)
  );

  // 1. Top spending category this month and its share
  const breakdown = categoryBreakdown(currentMonthTxs, categories);
  if (breakdown.length > 0) {
    const top = breakdown[0];
    insights.push({
      id: `top-cat-${top.categoryId ?? 'uncat'}`,
      kind: 'top-category',
      severity: top.percentage >= 45 ? 'warning' : 'info',
      title: `${top.name} is your top expense`,
      description: `${top.name} accounts for ${top.percentage.toFixed(1)}% (${formatCurrency(top.amount)}) of this month's spending.`,
    });
  }

  // 2. Categories where spending rose or fell > 20% vs last month
  if (prevMonthTxs.length > 0) {
    const comparisons = comparePeriods(currentMonthTxs, prevMonthTxs, categories);
    for (const item of comparisons) {
      if (item.previousAmount <= 0 || item.percentageChange === null) continue;

      if (item.percentageChange > 20) {
        insights.push({
          id: `trend-up-${item.categoryId ?? item.name}`,
          kind: 'trend-up',
          severity: 'warning',
          title: `${item.name} spending up ${item.percentageChange.toFixed(0)}%`,
          description: `Spent ${formatCurrency(item.currentAmount)} vs ${formatCurrency(item.previousAmount)} last month.`,
        });
      } else if (item.percentageChange < -20) {
        insights.push({
          id: `trend-down-${item.categoryId ?? item.name}`,
          kind: 'trend-down',
          severity: 'success',
          title: `${item.name} spending down ${Math.abs(item.percentageChange).toFixed(0)}%`,
          description: `Dropped from ${formatCurrency(item.previousAmount)} to ${formatCurrency(item.currentAmount)} vs last month.`,
        });
      }
    }
  }

  // 3. Budgets exceeded or about to be exceeded
  const spentByCategory = new Map<string, number>();
  for (const tx of currentMonthTxs) {
    if (tx.type !== 'expense' || !tx.category_id) continue;
    spentByCategory.set(
      tx.category_id,
      (spentByCategory.get(tx.category_id) ?? 0) + Number(tx.amount)
    );
  }

  for (const budget of budgets) {
    if (budget.month !== month) continue;
    const spent = spentByCategory.get(budget.category_id) ?? 0;
    const status = computeBudgetStatus(spent, budget.monthly_limit);
    const catName = categoryMap.get(budget.category_id)?.name ?? 'Category';

    if (status.health === 'over') {
      insights.push({
        id: `budget-over-${budget.id}`,
        kind: 'budget',
        severity: 'danger',
        title: `${catName} budget exceeded`,
        description: `Spent ${formatCurrency(spent)} of ${formatCurrency(budget.monthly_limit)} (${status.percentage.toFixed(0)}%, over by ${formatCurrency(Math.abs(status.remaining))}).`,
      });
    } else if (status.health === 'warning') {
      insights.push({
        id: `budget-warn-${budget.id}`,
        kind: 'budget',
        severity: 'warning',
        title: `${catName} budget nearly full`,
        description: `At ${status.percentage.toFixed(0)}% (${formatCurrency(spent)} of ${formatCurrency(budget.monthly_limit)}).`,
      });
    }
  }

  // 4. Savings rate feedback (<10%, 10-20%, >20%)
  const summary = monthlySummary(currentMonthTxs);
  if (summary.income > 0 && summary.savingsRate !== null) {
    const rate = summary.savingsRate;
    if (rate < 10) {
      insights.push({
        id: 'savings-low',
        kind: 'savings',
        severity: rate < 0 ? 'danger' : 'warning',
        title: rate < 0 ? 'Spending exceeded income' : 'Low savings rate',
        description:
          rate < 0
            ? `Savings rate is ${rate.toFixed(1)}% (${formatCurrency(summary.savings)}). Expenses exceeded income this month.`
            : `Savings rate is ${rate.toFixed(1)}% (${formatCurrency(summary.savings)}). Try to reach 10–20% or higher.`,
      });
    } else if (rate <= 20) {
      insights.push({
        id: 'savings-mid',
        kind: 'savings',
        severity: 'info',
        title: 'Moderate savings rate',
        description: `Saving ${rate.toFixed(1)}% of income (${formatCurrency(summary.savings)}). Close to the 20% target.`,
      });
    } else {
      insights.push({
        id: 'savings-high',
        kind: 'savings',
        severity: 'success',
        title: 'Strong savings rate',
        description: `Saving ${rate.toFixed(1)}% of income (${formatCurrency(summary.savings)}) this month.`,
      });
    }
  }

  // 5. Unusually large transactions (> mean + 2 * stddev for that category)
  const historyByCategory = new Map<string, number[]>();
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const key = tx.category_id ?? '__uncategorized__';
    const list = historyByCategory.get(key) ?? [];
    list.push(Number(tx.amount));
    historyByCategory.set(key, list);
  }

  const statsByCategory = new Map<
    string,
    { mean: number; threshold: number }
  >();
  for (const [key, amounts] of historyByCategory.entries()) {
    if (amounts.length < 3) continue;
    const mean = amounts.reduce((sum, v) => sum + v, 0) / amounts.length;
    const variance =
      amounts.reduce((sum, v) => sum + (v - mean) ** 2, 0) / amounts.length;
    const stdDev = Math.sqrt(variance);
    if (stdDev > 0) {
      statsByCategory.set(key, {
        mean,
        threshold: mean + 2 * stdDev,
      });
    }
  }

  for (const tx of currentMonthTxs) {
    if (tx.type !== 'expense') continue;
    const key = tx.category_id ?? '__uncategorized__';
    const stats = statsByCategory.get(key);
    if (!stats) continue;

    if (Number(tx.amount) > stats.threshold) {
      const catName = tx.category_id
        ? categoryMap.get(tx.category_id)?.name ?? 'Category'
        : 'Uncategorized';
      insights.push({
        id: `anomaly-${tx.id}`,
        kind: 'anomaly',
        severity: 'warning',
        title: `Unusually large ${catName} expense`,
        description: `"${tx.description}" (${formatCurrency(tx.amount)} on ${formatDate(tx.date)}) is well above your ${catName} average of ${formatCurrency(stats.mean)}.`,
      });
    }
  }

  return insights.sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
  );
}
