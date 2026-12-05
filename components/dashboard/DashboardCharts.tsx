'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CategoryBreakdownItem,
  MonthlyTrendItem,
} from '@/lib/analysis';
import { formatCurrency, formatCurrencyCompact } from '@/lib/format';

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function ChartEmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-6 text-center">
      <p className="text-sm font-medium text-slate-700">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-slate-500">{message}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

function formatTooltipCurrency(value: unknown): string {
  const numeric = Array.isArray(value) ? Number(value[0]) : Number(value);
  return Number.isFinite(numeric) ? formatCurrency(numeric) : formatCurrency(0);
}

export function ExpensesPieChart({
  data,
  monthLabel,
}: {
  data: CategoryBreakdownItem[];
  monthLabel: string;
}) {
  const mounted = useIsMounted();

  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Expenses by Category
          </h2>
          <p className="text-xs text-slate-500">{monthLabel}</p>
        </div>
      </div>

      {data.length === 0 ? (
        <ChartEmptyState
          title="No expenses recorded"
          message={`No expense transactions found for ${monthLabel}.`}
          action={
            <Link
              href="/transactions"
              className="text-xs font-medium text-slate-900 underline underline-offset-4"
            >
              Add or import transactions
            </Link>
          }
        />
      ) : !mounted ? (
        <div className="h-64 animate-pulse rounded-lg bg-slate-100" />
      ) : (
        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
          <div className="h-64 sm:col-span-7">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="amount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={54}
                  outerRadius={88}
                  paddingAngle={2}
                >
                  {data.map((entry) => (
                    <Cell
                      key={entry.categoryId ?? entry.name}
                      fill={entry.color}
                    />
                  ))}
                </Pie>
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
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="max-h-64 space-y-2 overflow-y-auto pr-1 sm:col-span-5">
            {data.map((item) => (
              <li
                key={item.categoryId ?? item.name}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate font-medium text-slate-700">
                    {item.name}
                  </span>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(item.amount)}
                  </span>
                  <span className="ml-1.5 text-slate-400">
                    {item.percentage.toFixed(0)}%
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function IncomeVsExpensesBarChart({
  data,
}: {
  data: MonthlyTrendItem[];
}) {
  const mounted = useIsMounted();

  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Income vs Expenses
        </h2>
        <p className="text-xs text-slate-500">Monthly cash flow comparison</p>
      </div>

      {data.length === 0 ? (
        <ChartEmptyState
          title="No monthly history yet"
          message="Add or import transactions to compare monthly income and expenses."
        />
      ) : !mounted ? (
        <div className="h-64 animate-pulse rounded-lg bg-slate-100" />
      ) : (
        <div className="min-w-0 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val) => formatCurrencyCompact(Number(val))}
                tick={{ fontSize: 12, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <Tooltip
                formatter={(value) => formatTooltipCurrency(value)}
                contentStyle={{
                  borderRadius: '0.5rem',
                  borderColor: '#e2e8f0',
                  fontSize: '0.75rem',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '0.75rem' }} />
              <Bar
                dataKey="income"
                name="Income"
                fill="#10b981"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="expenses"
                name="Expenses"
                fill="#f43f5e"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function SpendingTrendLineChart({
  data,
}: {
  data: MonthlyTrendItem[];
}) {
  const mounted = useIsMounted();
  const hasExpenses = data.some((d) => d.expenses > 0);

  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-slate-900">Spending Trend</h2>
        <p className="text-xs text-slate-500">
          Monthly total expenses over time
        </p>
      </div>

      {!hasExpenses ? (
        <ChartEmptyState
          title="No spending trend yet"
          message="Expense totals across months will appear here once recorded."
        />
      ) : !mounted ? (
        <div className="h-64 animate-pulse rounded-lg bg-slate-100" />
      ) : (
        <div className="min-w-0 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val) => formatCurrencyCompact(Number(val))}
                tick={{ fontSize: 12, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <Tooltip
                formatter={(value) => [
                  formatTooltipCurrency(value),
                  'Expenses',
                ]}
                contentStyle={{
                  borderRadius: '0.5rem',
                  borderColor: '#e2e8f0',
                  fontSize: '0.75rem',
                }}
              />
              <Line
                type="monotone"
                dataKey="expenses"
                name="Expenses"
                stroke="#f43f5e"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#f43f5e' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
