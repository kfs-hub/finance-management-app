'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Info,
  PiggyBank,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatMonthLabel,
} from '@/lib/format';
import { forecastNextMonthExpenses } from '@/lib/forecast';
import {
  generateSpendingInsights,
  type InsightKind,
  type InsightSeverity,
} from '@/lib/insights';
import type { Budget, Category, Transaction } from '@/types/database';

interface InsightsWorkspaceProps {
  initialMonth: string;
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
}

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

const SEVERITY_STYLE: Record<
  InsightSeverity,
  { card: string; badge: string; label: string; iconBg: string }
> = {
  danger: {
    card: 'border-rose-200 bg-white',
    badge: 'bg-rose-50 text-rose-700',
    label: 'Alert',
    iconBg: 'bg-rose-50 text-rose-600',
  },
  warning: {
    card: 'border-amber-200 bg-white',
    badge: 'bg-amber-50 text-amber-700',
    label: 'Watch',
    iconBg: 'bg-amber-50 text-amber-600',
  },
  info: {
    card: 'border-sky-200 bg-white',
    badge: 'bg-sky-50 text-sky-700',
    label: 'Info',
    iconBg: 'bg-sky-50 text-sky-600',
  },
  success: {
    card: 'border-emerald-200 bg-white',
    badge: 'bg-emerald-50 text-emerald-700',
    label: 'Positive',
    iconBg: 'bg-emerald-50 text-emerald-600',
  },
};

function InsightIcon({ kind }: { kind: InsightKind }) {
  switch (kind) {
    case 'top-category':
      return <Award className="h-4 w-4" />;
    case 'trend-up':
      return <TrendingUp className="h-4 w-4" />;
    case 'trend-down':
      return <TrendingDown className="h-4 w-4" />;
    case 'budget':
      return <Wallet className="h-4 w-4" />;
    case 'savings':
      return <PiggyBank className="h-4 w-4" />;
    case 'anomaly':
      return <AlertTriangle className="h-4 w-4" />;
    default:
      return <Info className="h-4 w-4" />;
  }
}

function formatTooltipCurrency(value: unknown): string {
  if (value === null || value === undefined) return '';
  const numeric = Array.isArray(value) ? Number(value[0]) : Number(value);
  return Number.isFinite(numeric) ? formatCurrency(numeric) : '';
}

export function InsightsWorkspace({
  initialMonth,
  transactions,
  categories,
  budgets,
}: InsightsWorkspaceProps) {
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const mounted = useIsMounted();

  const insights = useMemo(
    () =>
      generateSpendingInsights({
        month: selectedMonth,
        transactions,
        categories,
        budgets,
      }),
    [selectedMonth, transactions, categories, budgets]
  );

  const forecast = useMemo(
    () => forecastNextMonthExpenses(transactions, categories),
    [transactions, categories]
  );

  const latestDataMonth = useMemo(() => {
    const months = transactions
      .map((t) => t.date.slice(0, 7))
      .filter((m) => /^\d{4}-\d{2}$/.test(m))
      .sort((a, b) => a.localeCompare(b));
    return months.length > 0 ? months[months.length - 1] : null;
  }, [transactions]);

  return (
    <div className="space-y-6">
      {/* Header + Month Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Insights</h1>
          <p className="mt-1 text-sm text-slate-600">
            Spending signals for {formatMonthLabel(selectedMonth)} and next
            month&apos;s expense forecast.
          </p>
        </div>

        <div className="flex items-end gap-3">
          {insights.length === 0 &&
            latestDataMonth &&
            latestDataMonth !== selectedMonth && (
              <button
                type="button"
                onClick={() => setSelectedMonth(latestDataMonth)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Jump to {formatMonthLabel(latestDataMonth)}
              </button>
            )}
          <div>
            <label
              htmlFor="insights-month"
              className="block text-xs font-medium text-slate-600"
            >
              Month
            </label>
            <input
              id="insights-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Rule-Based Spending Insights */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Spending Insights ({formatMonthLabel(selectedMonth)})
        </h2>

        {insights.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              No insights for {formatMonthLabel(selectedMonth)} yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Add or import transactions to see category trends, budget alerts,
              and anomaly detection.
            </p>
            <Link
              href="/transactions"
              className="mt-3 inline-block text-xs font-medium text-slate-900 underline underline-offset-4"
            >
              Go to Transactions
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {insights.map((insight) => {
              const style = SEVERITY_STYLE[insight.severity];
              return (
                <div
                  key={insight.id}
                  className={`rounded-xl border p-4 shadow-xs ${style.card}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 rounded-lg p-2 ${style.iconBg}`}
                      >
                        <InsightIcon kind={insight.kind} />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          {insight.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {insight.description}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${style.badge}`}
                    >
                      {style.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Expense Forecast */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-slate-100 p-1.5 text-slate-700">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Expense Forecast
              </h2>
              <p className="text-xs text-slate-500">
                Predicted spending from your monthly history
              </p>
            </div>
          </div>

          {forecast.status === 'ok' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {forecast.method === 'linear_regression'
                  ? `Linear regression (${forecast.monthsOfHistory} mo)`
                  : `Weighted moving avg (${forecast.monthsOfHistory} mo)`}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                  forecast.confidence === 'high'
                    ? 'bg-emerald-50 text-emerald-700'
                    : forecast.confidence === 'medium'
                      ? 'bg-sky-50 text-sky-700'
                      : 'bg-amber-50 text-amber-700'
                }`}
              >
                {forecast.confidence} confidence
              </span>
            </div>
          )}
        </div>

        {forecast.status === 'insufficient_data' ? (
          <div className="flex items-start gap-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            <div>
              <p className="text-sm font-medium text-slate-800">
                Not enough data
              </p>
              <p className="mt-1 text-xs text-slate-500">{forecast.message}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Forecast Summary Strip */}
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">
                  Predicted ({forecast.targetMonthLabel})
                </p>
                <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(forecast.totalPredicted)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Latest Month Actual</p>
                <p className="mt-1 text-xl font-semibold text-slate-700 tabular-nums">
                  {formatCurrency(forecast.lastMonthActual)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Projected Change</p>
                <p
                  className={`mt-1 text-xl font-semibold tabular-nums ${
                    forecast.totalPredicted - forecast.lastMonthActual > 0
                      ? 'text-rose-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {forecast.totalPredicted - forecast.lastMonthActual >= 0
                    ? '+'
                    : ''}
                  {formatCurrency(
                    forecast.totalPredicted - forecast.lastMonthActual
                  )}
                </p>
              </div>
            </div>

            {/* Actual vs Predicted Chart */}
            {!mounted ? (
              <div className="h-64 animate-pulse rounded-lg bg-slate-100" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={forecast.chartSeries}
                    margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(val) =>
                        formatCurrencyCompact(Number(val))
                      }
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                      width={64}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatTooltipCurrency(value),
                        String(name ?? ''),
                      ]}
                      contentStyle={{
                        borderRadius: '0.5rem',
                        borderColor: '#e2e8f0',
                        fontSize: '0.75rem',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '0.75rem' }} />
                    <Line
                      type="monotone"
                      dataKey="actual"
                      name="Actual Expenses"
                      stroke="#0f172a"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#0f172a' }}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="predicted"
                      name="Predicted Next Month"
                      stroke="#f43f5e"
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                      dot={{ r: 5, fill: '#f43f5e' }}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Category Forecast Breakdown */}
            {forecast.categories.length > 0 && (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Category</th>
                      <th className="px-3 py-2 text-right">Last Month</th>
                      <th className="px-3 py-2 text-right">
                        Predicted ({forecast.targetMonthLabel})
                      </th>
                      <th className="py-2 pl-3 text-right">Difference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {forecast.categories.map((cat) => {
                      const diff = cat.predictedAmount - cat.lastMonthAmount;
                      return (
                        <tr key={cat.categoryId ?? cat.name}>
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: cat.color }}
                              />
                              <span className="font-medium text-slate-800">
                                {cat.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-500 tabular-nums">
                            {formatCurrency(cat.lastMonthAmount)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(cat.predictedAmount)}
                          </td>
                          <td
                            className={`py-2.5 pl-3 text-right font-medium tabular-nums ${
                              diff > 0
                                ? 'text-rose-700'
                                : diff < 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-500'
                            }`}
                          >
                            {diff > 0 ? '+' : ''}
                            {formatCurrency(diff)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
