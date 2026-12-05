'use client';

import { useCallback, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Pencil,
  PiggyBank,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  computeBudgetStatus,
  deleteBudget,
  getBudgetsForMonth,
  upsertBudget,
  type BudgetHealth,
} from '@/lib/budgets';
import {
  formatCurrency,
  formatMonthLabel,
  getMonthDateRange,
} from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import { getTransactions } from '@/lib/transactions';
import type { Budget, Category, Transaction } from '@/types/database';
import { useToast } from '@/components/ui/Toast';

interface BudgetsWorkspaceProps {
  initialMonth: string;
  initialBudgets: Budget[];
  initialExpenseTransactions: Transaction[];
  categories: Category[];
}

interface BudgetRowView {
  budget: Budget;
  category: Category | undefined;
  spent: number;
  percentage: number;
  health: BudgetHealth;
  remaining: number;
}

const HEALTH_BADGE: Record<
  BudgetHealth,
  { label: string; badgeClass: string; barClass: string }
> = {
  ok: {
    label: 'On track',
    badgeClass: 'bg-emerald-50 text-emerald-700',
    barClass: 'bg-emerald-500',
  },
  warning: {
    label: 'Near limit',
    badgeClass: 'bg-amber-50 text-amber-700',
    barClass: 'bg-amber-500',
  },
  over: {
    label: 'Over budget',
    badgeClass: 'bg-rose-50 text-rose-700',
    barClass: 'bg-rose-600',
  },
};

export function BudgetsWorkspace({
  initialMonth,
  initialBudgets,
  initialExpenseTransactions,
  categories,
}: BudgetsWorkspaceProps) {
  const toast = useToast();

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const [month, setMonth] = useState(initialMonth);
  const [budgets, setBudgets] = useState<Budget[]>(initialBudgets);
  const [transactions, setTransactions] = useState<Transaction[]>(
    initialExpenseTransactions
  );
  const [loadingMonth, setLoadingMonth] = useState(false);

  // Add/update budget form state
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    expenseCategories[0]?.id ?? ''
  );
  const [limitInput, setLimitInput] = useState<string>(() => {
    const firstId = expenseCategories[0]?.id;
    const existing = initialBudgets.find((b) => b.category_id === firstId);
    return existing ? String(existing.monthly_limit) : '';
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);

  // Inline row edit / delete state
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [inlineLimit, setInlineLimit] = useState('');
  const [savingInline, setSavingInline] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const spentByCategory = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== 'expense' || !tx.category_id) continue;
      totals.set(
        tx.category_id,
        (totals.get(tx.category_id) ?? 0) + Number(tx.amount)
      );
    }
    return totals;
  }, [transactions]);

  const budgetRows = useMemo<BudgetRowView[]>(() => {
    return budgets
      .map((budget) => {
        const category = categoryMap.get(budget.category_id);
        const spent = spentByCategory.get(budget.category_id) ?? 0;
        const status = computeBudgetStatus(spent, budget.monthly_limit);
        return {
          budget,
          category,
          spent,
          ...status,
        };
      })
      .sort((a, b) => {
        const nameA = a.category?.name ?? '';
        const nameB = b.category?.name ?? '';
        return nameA.localeCompare(nameB);
      });
  }, [budgets, categoryMap, spentByCategory]);

  const unbudgetedExpenses = useMemo(() => {
    const budgetedIds = new Set(budgets.map((b) => b.category_id));
    return expenseCategories
      .filter((c) => !budgetedIds.has(c.id))
      .map((category) => ({
        category,
        spent: spentByCategory.get(category.id) ?? 0,
      }))
      .filter((item) => item.spent > 0)
      .sort((a, b) => b.spent - a.spent);
  }, [budgets, expenseCategories, spentByCategory]);

  const summary = useMemo(() => {
    const totalBudgeted = budgets.reduce((sum, b) => sum + b.monthly_limit, 0);
    const totalSpent = transactions.reduce(
      (sum, tx) => sum + Number(tx.amount),
      0
    );
    const totalBudgetedSpent = budgetRows.reduce(
      (sum, row) => sum + row.spent,
      0
    );
    return {
      totalBudgeted,
      totalSpent,
      remainingBudget: totalBudgeted - totalBudgetedSpent,
    };
  }, [budgets, transactions, budgetRows]);

  const flaggedAlerts = useMemo(
    () =>
      budgetRows.filter(
        (row) => row.health === 'over' || row.health === 'warning'
      ),
    [budgetRows]
  );

  const hasOverBudget = useMemo(
    () => flaggedAlerts.some((row) => row.health === 'over'),
    [flaggedAlerts]
  );

  const handleMonthChange = useCallback(
    async (nextMonth: string) => {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(nextMonth)) return;
      setMonth(nextMonth);
      setLoadingMonth(true);
      setEditingBudgetId(null);
      setConfirmDeleteId(null);

      try {
        const supabase = createClient();
        const { startDate, endDate } = getMonthDateRange(nextMonth);
        const [nextBudgets, nextTxs] = await Promise.all([
          getBudgetsForMonth(supabase, nextMonth),
          getTransactions(supabase, {
            type: 'expense',
            startDate,
            endDate,
          }),
        ]);
        setBudgets(nextBudgets);
        setTransactions(nextTxs);

        const existing = nextBudgets.find(
          (b) => b.category_id === selectedCategoryId
        );
        setLimitInput(existing ? String(existing.monthly_limit) : '');
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : 'Failed to load month budgets.'
        );
      } finally {
        setLoadingMonth(false);
      }
    },
    [selectedCategoryId, toast]
  );

  function handleSelectCategory(catId: string) {
    setSelectedCategoryId(catId);
    const existing = budgets.find((b) => b.category_id === catId);
    setLimitInput(existing ? String(existing.monthly_limit) : '');
    setFormError(null);
  }

  async function handleSaveBudget(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedCategoryId) {
      setFormError('Select an expense category.');
      return;
    }

    const parsedLimit = Number(limitInput);
    if (!limitInput.trim()) {
      setFormError('Monthly limit is required.');
      return;
    }
    if (!Number.isFinite(parsedLimit) || parsedLimit < 0) {
      setFormError('Enter a valid amount of 0 or greater.');
      return;
    }
    if (parsedLimit > 9999999999.99) {
      setFormError('Amount exceeds maximum allowed value.');
      return;
    }

    setFormError(null);
    setSavingForm(true);
    try {
      const supabase = createClient();
      const saved = await upsertBudget(supabase, {
        category_id: selectedCategoryId,
        monthly_limit: Math.round(parsedLimit * 100) / 100,
        month,
      });

      setBudgets((prev) => {
        const idx = prev.findIndex((b) => b.category_id === saved.category_id);
        if (idx >= 0) {
          return prev.map((b, i) => (i === idx ? saved : b));
        }
        return [...prev, saved];
      });

      const catName = categoryMap.get(saved.category_id)?.name ?? 'category';
      toast.success(`Budget saved for ${catName}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save budget.'
      );
    } finally {
      setSavingForm(false);
    }
  }

  async function handleSaveInline(row: BudgetRowView) {
    const parsed = Number(inlineLimit);
    if (!inlineLimit.trim() || !Number.isFinite(parsed) || parsed < 0) {
      toast.error('Enter a valid limit of 0 or greater.');
      return;
    }

    setSavingInline(true);
    try {
      const supabase = createClient();
      const updated = await upsertBudget(supabase, {
        category_id: row.budget.category_id,
        monthly_limit: Math.round(parsed * 100) / 100,
        month,
      });
      setBudgets((prev) =>
        prev.map((b) => (b.id === updated.id ? updated : b))
      );
      if (selectedCategoryId === updated.category_id) {
        setLimitInput(String(updated.monthly_limit));
      }
      setEditingBudgetId(null);
      toast.success(
        `Updated budget for ${row.category?.name ?? 'category'}.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update budget.'
      );
    } finally {
      setSavingInline(false);
    }
  }

  async function handleDeleteBudget(row: BudgetRowView) {
    setDeletingId(row.budget.id);
    try {
      const supabase = createClient();
      await deleteBudget(supabase, row.budget.id);
      setBudgets((prev) => prev.filter((b) => b.id !== row.budget.id));
      if (selectedCategoryId === row.budget.category_id) {
        setLimitInput('');
      }
      setConfirmDeleteId(null);
      toast.success(
        `Removed budget for ${row.category?.name ?? 'category'}.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to remove budget.'
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + Month Picker */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Budgets</h1>
          <p className="mt-1 text-sm text-slate-600">
            Monthly spending limits for {formatMonthLabel(month)}.
          </p>
        </div>

        <div>
          <label
            htmlFor="budget-month"
            className="block text-xs font-medium text-slate-600"
          >
            Month
          </label>
          <input
            id="budget-month"
            type="month"
            value={month}
            onChange={(e) => void handleMonthChange(e.target.value)}
            className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>
      </div>

      {/* Warning Banner for Near or Over-Limit Categories */}
      {flaggedAlerts.length > 0 && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm ${
            hasOverBudget
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <AlertTriangle
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              hasOverBudget ? 'text-rose-600' : 'text-amber-600'
            }`}
          />
          <div className="space-y-1">
            <p className="font-semibold">
              {hasOverBudget
                ? 'Budget alert: one or more categories exceeded or are near their limit'
                : 'Heads up: one or more categories are approaching their monthly limit'}
            </p>
            <ul className="list-disc space-y-0.5 pl-4 text-xs">
              {flaggedAlerts.map((item) => (
                <li key={item.budget.id}>
                  <span className="font-medium">
                    {item.category?.name ?? 'Category'}
                  </span>
                  {': '}
                  {formatCurrency(item.spent)} spent of{' '}
                  {formatCurrency(item.budget.monthly_limit)} (
                  {item.percentage.toFixed(0)}%
                  {item.health === 'over'
                    ? ` — over by ${formatCurrency(Math.abs(item.remaining))}`
                    : ''}
                  )
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Budgeted
            </span>
            <span className="rounded-lg bg-slate-100 p-1.5 text-slate-600">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatCurrency(summary.totalBudgeted)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Spent ({formatMonthLabel(month)})
            </span>
            <span className="rounded-lg bg-rose-50 p-1.5 text-rose-600">
              <PiggyBank className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-rose-700">
            {formatCurrency(summary.totalSpent)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Budgeted Remaining
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-semibold ${
              summary.remainingBudget >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatCurrency(summary.remainingBudget)}
          </p>
        </div>
      </div>

      {/* Set Monthly Limit Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-4 text-sm font-semibold text-slate-900">
          Set Monthly Spending Limit
        </h2>

        {expenseCategories.length === 0 ? (
          <p className="text-sm text-slate-500">
            No expense categories found. Create one on the Transactions page
            first.
          </p>
        ) : (
          <form
            onSubmit={handleSaveBudget}
            noValidate
            className="grid grid-cols-1 items-start gap-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-5">
              <label
                htmlFor="budget-category"
                className="block text-xs font-medium text-slate-700"
              >
                Expense Category
              </label>
              <select
                id="budget-category"
                value={selectedCategoryId}
                onChange={(e) => handleSelectCategory(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              >
                {expenseCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="budget-limit"
                className="block text-xs font-medium text-slate-700"
              >
                Monthly Limit (₹)
              </label>
              <div className="relative mt-1">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                  ₹
                </span>
                <input
                  id="budget-limit"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={limitInput}
                  onChange={(e) => {
                    setLimitInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="block w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-7 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>
              {formError && (
                <p className="mt-1 text-xs text-rose-600">{formError}</p>
              )}
            </div>

            <div className="sm:col-span-3 sm:pt-5">
              <button
                type="submit"
                disabled={savingForm}
                className="w-full rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingForm ? 'Saving...' : 'Save Budget'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Budget Progress Bars */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Category Progress
          </h2>
          {loadingMonth && (
            <span className="text-xs text-slate-500">Updating...</span>
          )}
        </div>

        {budgetRows.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No category budgets set for {formatMonthLabel(month)} yet. Set a
            monthly limit above to track spending.
          </p>
        ) : (
          <div className="space-y-4">
            {budgetRows.map((row) => {
              const style = HEALTH_BADGE[row.health];
              const barWidth = Math.min(100, Math.max(0, row.percentage));
              const isEditing = editingBudgetId === row.budget.id;
              const isConfirmingDelete = confirmDeleteId === row.budget.id;

              return (
                <div
                  key={row.budget.id}
                  className="rounded-lg border border-slate-200 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{
                          backgroundColor: row.category?.color ?? '#64748b',
                        }}
                      />
                      <span className="text-sm font-semibold text-slate-900">
                        {row.category?.name ?? 'Deleted Category'}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${style.badgeClass}`}
                      >
                        {style.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <div className="relative w-32">
                            <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center text-xs text-slate-500">
                              ₹
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={inlineLimit}
                              onChange={(e) => setInlineLimit(e.target.value)}
                              className="w-full rounded-md border border-slate-300 py-1 pr-2 pl-5 text-xs text-slate-900"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={savingInline}
                            aria-label="Save budget limit"
                            onClick={() => void handleSaveInline(row)}
                            className="rounded-md bg-slate-900 p-1.5 text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={savingInline}
                            aria-label="Cancel budget edit"
                            onClick={() => setEditingBudgetId(null)}
                            className="rounded-md border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : isConfirmingDelete ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === row.budget.id}
                            onClick={() => void handleDeleteBudget(row)}
                            className="rounded bg-rose-600 px-2 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            {deletingId === row.budget.id
                              ? 'Removing...'
                              : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            aria-label={`Edit ${row.category?.name ?? 'category'} budget`}
                            onClick={() => {
                              setEditingBudgetId(row.budget.id);
                              setInlineLimit(String(row.budget.monthly_limit));
                              setConfirmDeleteId(null);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${row.category?.name ?? 'category'} budget`}
                            onClick={() => {
                              setConfirmDeleteId(row.budget.id);
                              setEditingBudgetId(null);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Amounts row */}
                  <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-600">
                    <span>
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(row.spent)}
                      </span>{' '}
                      spent of {formatCurrency(row.budget.monthly_limit)}
                    </span>
                    <span
                      className={
                        row.health === 'over'
                          ? 'font-medium text-rose-700'
                          : 'text-slate-500'
                      }
                    >
                      {row.percentage.toFixed(0)}%{' '}
                      {row.remaining >= 0
                        ? `• ${formatCurrency(row.remaining)} left`
                        : `• Over by ${formatCurrency(Math.abs(row.remaining))}`}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${style.barClass}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Unbudgeted Expenses (if any) */}
      {unbudgetedExpenses.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Unbudgeted Spending ({formatMonthLabel(month)})
          </h2>
          <div className="divide-y divide-slate-200">
            {unbudgetedExpenses.map(({ category, spent }) => (
              <div
                key={category.id}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: category.color }}
                  />
                  <span className="font-medium text-slate-800">
                    {category.name}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatCurrency(spent)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectCategory(category.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Set limit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
