import { ArrowDownLeft, ArrowUpRight, Scale } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import type { TransactionTotals } from '@/lib/transactions';

interface TransactionSummaryCardsProps {
  totals: TransactionTotals;
  count: number;
}

export function TransactionSummaryCards({
  totals,
  count,
}: TransactionSummaryCardsProps) {
  const isPositive = totals.netBalance >= 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
          {formatCurrency(totals.totalIncome)}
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
          {formatCurrency(totals.totalExpenses)}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Net Balance ({count})
          </span>
          <span className="rounded-lg bg-slate-100 p-1.5 text-slate-600">
            <Scale className="h-4 w-4" />
          </span>
        </div>
        <p
          className={`mt-2 text-2xl font-semibold ${
            isPositive ? 'text-slate-900' : 'text-rose-700'
          }`}
        >
          {formatCurrency(totals.netBalance)}
        </p>
      </div>
    </div>
  );
}
