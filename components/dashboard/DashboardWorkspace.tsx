'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Percent,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  categoryBreakdown,
  comparePeriods,
  monthlySummary,
  monthlyTrend,
} from '@/lib/analysis';
import { forecastNextMonthExpenses } from '@/lib/forecast';
import {
  formatCurrency,
  formatDate,
  formatMonthLabel,
  getPreviousMonth,
} from '@/lib/format';
import type { Category, Transaction } from '@/types/database';
import {
  ExpensesPieChart,
  IncomeVsExpensesBarChart,
  SpendingTrendLineChart,
} from '@/components/dashboard/DashboardCharts';

interface DashboardWorkspaceProps {
  initialMonth: string;
  transactions: Transaction[];
  categories: Category[];
}

function formatPercentDelta(current: number, previous: number): string | null {
  if (previous <= 0) return null;
  const pct = ((current - previous) / previous) * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}% vs prev mo`;
}

export function DashboardWorkspace({
  initialMonth,
  transactions,
  categories,
}: DashboardWorkspaceProps) {
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const previousMonth = useMemo(
    () => getPreviousMonth(selectedMonth),
    [selectedMonth]
  );

  const currentMonthTxs = useMemo(
    () => transactions.filter((tx) => tx.date.startsWith(selectedMonth)),
    [transactions, selectedMonth]
  );

  const previousMonthTxs = useMemo(
    () => transactions.filter((tx) => tx.date.startsWith(previousMonth)),
    [transactions, previousMonth]
  );

  const currentSummary = useMemo(
    () => monthlySummary(currentMonthTxs),
    [currentMonthTxs]
  );

  const previousSummary = useMemo(
    () => monthlySummary(previousMonthTxs),
    [previousMonthTxs]
  );

  const breakdown = useMemo(
    () => categoryBreakdown(currentMonthTxs, categories),
    [currentMonthTxs, categories]
  );

  const trend = useMemo(
    () => monthlyTrend(transactions).slice(-12),
    [transactions]
  );

  const comparison = useMemo(
    () => comparePeriods(currentMonthTxs, previousMonthTxs, categories),
    [currentMonthTxs, previousMonthTxs, categories]
  );

  const recentTransactions = useMemo(
    () => currentMonthTxs.slice(0, 6),
    [currentMonthTxs]
  );

  const latestAvailableMonth = useMemo(() => {
    if (trend.length === 0) return null;
    return trend[trend.length - 1].month;
  }, [trend]);

  const forecast = useMemo(
    () => forecastNextMonthExpenses(transactions, categories),
    [transactions, categories]
  );

  const incomeDelta = formatPercentDelta(
    currentSummary.income,
    previousSummary.income
  );
  const expenseDelta = formatPercentDelta(
    currentSummary.expenses,
    previousSummary.expenses
  );
  const savingsDiff = currentSummary.savings - previousSummary.savings;
  const hasPrevData = previousMonthTxs.length > 0;

  return (
    <div className="space-y-6">
      {/* Header + Month Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Financial overview for {formatMonthLabel(selectedMonth)}.
          </p>
        </div>

        <div className="flex items-end gap-3">
          {currentMonthTxs.length === 0 &&
            latestAvailableMonth &&
            latestAvailableMonth !== selectedMonth && (
              <button
                type="button"
                onClick={() => setSelectedMonth(latestAvailableMonth)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Jump to {formatMonthLabel(latestAvailableMonth)}
              </button>
            )}
          <div>
            <label
              htmlFor="dashboard-month"
              className="block text-xs font-medium text-slate-600"
            >
              Month
            </label>
            <input
              id="dashboard-month"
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

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Income
            </span>
            <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-emerald-700">
            {formatCurrency(currentSummary.income)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {incomeDelta ?? `vs ${formatMonthLabel(previousMonth)}`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Expenses
            </span>
            <span className="rounded-lg bg-rose-50 p-1.5 text-rose-600">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-rose-700">
            {formatCurrency(currentSummary.expenses)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {expenseDelta ?? `vs ${formatMonthLabel(previousMonth)}`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Net Savings
            </span>
            <span className="rounded-lg bg-slate-100 p-1.5 text-slate-600">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-semibold ${
              currentSummary.savings >= 0 ? 'text-slate-900' : 'text-rose-700'
            }`}
          >
            {formatCurrency(currentSummary.savings)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {hasPrevData
              ? `${savingsDiff >= 0 ? '+' : ''}${formatCurrency(savingsDiff)} vs prev mo`
              : `No data in ${formatMonthLabel(previousMonth)}`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Savings Rate
            </span>
            <span className="rounded-lg bg-slate-100 p-1.5 text-slate-600">
              <Percent className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-semibold ${
              currentSummary.savingsRate === null
                ? 'text-slate-900'
                : currentSummary.savingsRate >= 20
                  ? 'text-emerald-700'
                  : currentSummary.savingsRate >= 0
                    ? 'text-amber-700'
                    : 'text-rose-700'
            }`}
          >
            {currentSummary.savingsRate !== null
              ? `${currentSummary.savingsRate.toFixed(1)}%`
              : 'N/A'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {currentSummary.savingsRate !== null &&
            previousSummary.savingsRate !== null
              ? `${
                  currentSummary.savingsRate - previousSummary.savingsRate >= 0
                    ? '+'
                    : ''
                }${(
                  currentSummary.savingsRate - previousSummary.savingsRate
                ).toFixed(1)} pts vs prev mo`
              : 'Based on monthly income'}
          </p>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ExpensesPieChart
          data={breakdown}
          monthLabel={formatMonthLabel(selectedMonth)}
        />
        <IncomeVsExpensesBarChart data={trend} />
      </div>

      {/* Charts Row 2 + Next Month Forecast */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <SpendingTrendLineChart data={trend} />
        </div>

        <section className="min-w-0 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-slate-100 p-1.5 text-slate-700">
                  <Sparkles className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-semibold text-slate-900">
                  Next Month Forecast
                </h2>
              </div>
              {forecast.status === 'ok' && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                    forecast.confidence === 'high'
                      ? 'bg-emerald-50 text-emerald-700'
                      : forecast.confidence === 'medium'
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {forecast.confidence} confidence
                </span>
              )}
            </div>

            {forecast.status === 'insufficient_data' ? (
              <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-4">
                <p className="text-xs font-medium text-slate-700">
                  Not enough data
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {forecast.message}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-xs text-slate-500">
                    Estimated expenses for {forecast.targetMonthLabel}
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(forecast.totalPredicted)}
                  </p>
                </div>

                <div className="space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Last month actual</span>
                    <span className="font-medium text-slate-900 tabular-nums">
                      {formatCurrency(forecast.lastMonthActual)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Method</span>
                    <span className="font-medium text-slate-700">
                      {forecast.method === 'linear_regression'
                        ? 'Linear regression'
                        : 'Weighted moving avg'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <Link
            href="/insights"
            className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
          >
            View full forecast & insights
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      </div>

      {/* Bottom Row: Previous Month Comparison + Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Previous Month Comparison */}
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Category Comparison vs Previous Month
            </h2>
            <p className="text-xs text-slate-500">
              {formatMonthLabel(selectedMonth)} vs{' '}
              {formatMonthLabel(previousMonth)}
            </p>
          </div>

          {comparison.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center text-xs text-slate-500">
              No expense data in either month to compare.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Category</th>
                    <th className="px-3 py-2 text-right">Current</th>
                    <th className="px-3 py-2 text-right">Previous</th>
                    <th className="py-2 pl-3 text-right">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparison.map((row) => {
                    const increased = row.difference > 0;
                    const decreased = row.difference < 0;

                    return (
                      <tr key={row.categoryId ?? row.name}>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: row.color }}
                            />
                            <span className="font-medium text-slate-800">
                              {row.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(row.currentAmount)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-500 tabular-nums">
                          {formatCurrency(row.previousAmount)}
                        </td>
                        <td className="py-2.5 pl-3 text-right tabular-nums">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                              increased
                                ? 'bg-rose-50 text-rose-700'
                                : decreased
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {increased && <TrendingUp className="h-3 w-3" />}
                            {decreased && <TrendingDown className="h-3 w-3" />}
                            {row.percentageChange === null
                              ? 'New'
                              : `${row.percentageChange > 0 ? '+' : ''}${row.percentageChange.toFixed(1)}%`}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Transactions */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Recent Transactions
              </h2>
              <p className="text-xs text-slate-500">
                Latest activity in {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
              <p className="text-xs text-slate-500">
                No transactions recorded for {formatMonthLabel(selectedMonth)}.
              </p>
              <Link
                href="/transactions"
                className="mt-2 inline-block text-xs font-medium text-slate-900 underline underline-offset-4"
              >
                Go to Transactions
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentTransactions.map((tx) => {
                const cat = tx.category_id
                  ? categoryMap.get(tx.category_id)
                  : undefined;
                const isIncome = tx.type === 'income';

                return (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {tx.description || '—'}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                        <span>{formatDate(tx.date)}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: cat?.color ?? '#94a3b8',
                            }}
                          />
                          {cat?.name ?? 'Uncategorized'}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-semibold tabular-nums ${
                        isIncome ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
