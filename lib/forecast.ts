import { formatMonthLabel, formatShortMonthLabel, getNextMonth } from '@/lib/format';
import type { Category, Transaction } from '@/types/database';

export type ForecastConfidence = 'low' | 'medium' | 'high';
export type ForecastMethod = 'weighted_moving_average' | 'linear_regression';

export interface CategoryForecast {
  categoryId: string | null;
  name: string;
  color: string;
  predictedAmount: number;
  lastMonthAmount: number;
}

export interface ForecastChartPoint {
  month: string;
  label: string;
  actual: number | null;
  predicted: number | null;
}

export type ExpenseForecastResult =
  | {
      status: 'insufficient_data';
      monthsOfHistory: number;
      confidence: 'low';
      message: string;
    }
  | {
      status: 'ok';
      targetMonth: string;
      targetMonthLabel: string;
      monthsOfHistory: number;
      method: ForecastMethod;
      confidence: ForecastConfidence;
      totalPredicted: number;
      lastMonthActual: number;
      categories: CategoryForecast[];
      chartSeries: ForecastChartPoint[];
    };

const UNCATEGORIZED_KEY = '__uncategorized__';

function weightedMovingAverage(values: number[]): number {
  const recent = values.slice(-3);
  if (recent.length === 0) return 0;

  const weights = recent.length === 2 ? [1, 2] : [1, 2, 3];
  let weightedSum = 0;
  let weightTotal = 0;

  for (let i = 0; i < recent.length; i++) {
    weightedSum += recent[i] * weights[i];
    weightTotal += weights[i];
  }

  return Math.max(0, Math.round((weightedSum / weightTotal) * 100) / 100);
}

function linearRegressionPredict(values: number[]): number {
  const n = values.length;
  if (n === 0) return 0;
  if (n === 1) return Math.max(0, Math.round(values[0] * 100) / 100);

  const xMean = (n - 1) / 2;
  const yMean = values.reduce((sum, v) => sum + v, 0) / n;

  let numerator = 0;
  let denominator = 0;

  for (let i = 0; i < n; i++) {
    const dx = i - xMean;
    numerator += dx * (values[i] - yMean);
    denominator += dx * dx;
  }

  const slope = denominator === 0 ? 0 : numerator / denominator;
  const intercept = yMean - slope * xMean;
  const prediction = intercept + slope * n;

  return Math.max(0, Math.round(prediction * 100) / 100);
}

function buildContiguousMonths(startMonth: string, endMonth: string): string[] {
  const months: string[] = [];
  let cursor = startMonth;
  let guard = 0;

  while (cursor <= endMonth && guard < 60) {
    months.push(cursor);
    if (cursor === endMonth) break;
    cursor = getNextMonth(cursor);
    guard += 1;
  }

  return months;
}

export function forecastNextMonthExpenses(
  transactions: Transaction[],
  categories: Category[] = []
): ExpenseForecastResult {
  const expenses = transactions.filter(
    (tx) => tx.type === 'expense' && /^\d{4}-\d{2}/.test(tx.date)
  );

  const monthTotals = new Map<string, number>();
  const categoryMonthTotals = new Map<string, Map<string, number>>();

  for (const tx of expenses) {
    const month = tx.date.slice(0, 7);
    const amount = Number(tx.amount) || 0;
    if (amount <= 0) continue;

    monthTotals.set(month, (monthTotals.get(month) ?? 0) + amount);

    const catKey = tx.category_id ?? UNCATEGORIZED_KEY;
    const catMap = categoryMonthTotals.get(catKey) ?? new Map<string, number>();
    catMap.set(month, (catMap.get(month) ?? 0) + amount);
    categoryMonthTotals.set(catKey, catMap);
  }

  const activeMonths = Array.from(monthTotals.keys()).sort((a, b) =>
    a.localeCompare(b)
  );

  if (activeMonths.length < 2) {
    return {
      status: 'insufficient_data',
      monthsOfHistory: activeMonths.length,
      confidence: 'low',
      message:
        'Not enough data to forecast next month. Record expenses across at least 2 months first.',
    };
  }

  const timeline = buildContiguousMonths(
    activeMonths[0],
    activeMonths[activeMonths.length - 1]
  );
  const recentTimeline = timeline.slice(-12);
  const monthsOfHistory = timeline.length;

  const method: ForecastMethod =
    monthsOfHistory >= 4 ? 'linear_regression' : 'weighted_moving_average';
  const confidence: ForecastConfidence =
    monthsOfHistory < 3
      ? 'low'
      : monthsOfHistory >= 6
        ? 'high'
        : 'medium';

  const predict =
    method === 'linear_regression'
      ? linearRegressionPredict
      : weightedMovingAverage;

  const monthlySeries = recentTimeline.map(
    (m) => Math.round((monthTotals.get(m) ?? 0) * 100) / 100
  );
  const totalPredicted = predict(monthlySeries);
  const lastMonth = recentTimeline[recentTimeline.length - 1];
  const lastMonthActual = monthlySeries[monthlySeries.length - 1] ?? 0;
  const targetMonth = getNextMonth(lastMonth);

  const categoryLookup = new Map(categories.map((c) => [c.id, c]));
  const categoryForecasts: CategoryForecast[] = Array.from(
    categoryMonthTotals.entries()
  )
    .map(([key, map]) => {
      const series = recentTimeline.map(
        (m) => Math.round((map.get(m) ?? 0) * 100) / 100
      );
      const predictedAmount = predict(series);
      const lastMonthAmount = series[series.length - 1] ?? 0;

      if (key === UNCATEGORIZED_KEY) {
        return {
          categoryId: null,
          name: 'Uncategorized',
          color: '#94a3b8',
          predictedAmount,
          lastMonthAmount,
        };
      }

      const cat = categoryLookup.get(key);
      return {
        categoryId: key,
        name: cat?.name ?? 'Deleted Category',
        color: cat?.color ?? '#64748b',
        predictedAmount,
        lastMonthAmount,
      };
    })
    .filter((c) => c.predictedAmount > 0 || c.lastMonthAmount > 0)
    .sort((a, b) => b.predictedAmount - a.predictedAmount);

  const chartSeries: ForecastChartPoint[] = [
    ...recentTimeline.map((month, idx) => ({
      month,
      label: formatShortMonthLabel(month),
      actual: monthlySeries[idx],
      predicted: idx === recentTimeline.length - 1 ? monthlySeries[idx] : null,
    })),
    {
      month: targetMonth,
      label: formatShortMonthLabel(targetMonth),
      actual: null,
      predicted: totalPredicted,
    },
  ];

  return {
    status: 'ok',
    targetMonth,
    targetMonthLabel: formatMonthLabel(targetMonth),
    monthsOfHistory,
    method,
    confidence,
    totalPredicted,
    lastMonthActual,
    categories: categoryForecasts,
    chartSeries,
  };
}
