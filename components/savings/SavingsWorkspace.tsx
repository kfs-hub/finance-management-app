'use client';

import { useCallback, useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  Percent,
  PiggyBank,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import {
  formatCurrency,
  formatDate,
  formatMonthLabel,
  getMonthDateRange,
} from '@/lib/format';
import {
  addContributionToGoal,
  calculateMonthlyNeeded,
  calculateSavingsRate,
  createSavingsGoal,
  deleteSavingsGoal,
} from '@/lib/savings';
import { createClient } from '@/lib/supabase/client';
import {
  calculateTransactionTotals,
  getTransactions,
} from '@/lib/transactions';
import type { SavingsGoal, Transaction } from '@/types/database';
import { useToast } from '@/components/ui/Toast';

interface SavingsWorkspaceProps {
  initialMonth: string;
  initialGoals: SavingsGoal[];
  initialMonthTransactions: Transaction[];
}

interface GoalFormErrors {
  name?: string;
  target?: string;
}

export function SavingsWorkspace({
  initialMonth,
  initialGoals,
  initialMonthTransactions,
}: SavingsWorkspaceProps) {
  const toast = useToast();

  const [month, setMonth] = useState(initialMonth);
  const [monthTransactions, setMonthTransactions] = useState<Transaction[]>(
    initialMonthTransactions
  );
  const [loadingMonth, setLoadingMonth] = useState(false);

  const [goals, setGoals] = useState<SavingsGoal[]>(initialGoals);

  // Create goal form
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [formErrors, setFormErrors] = useState<GoalFormErrors>({});
  const [creatingGoal, setCreatingGoal] = useState(false);

  // Per-goal contribution & delete state
  const [contributions, setContributions] = useState<Record<string, string>>({});
  const [addingGoalId, setAddingGoalId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const monthTotals = useMemo(
    () => calculateTransactionTotals(monthTransactions),
    [monthTransactions]
  );

  const savingsRateInfo = useMemo(
    () =>
      calculateSavingsRate(monthTotals.totalIncome, monthTotals.totalExpenses),
    [monthTotals]
  );

  const goalsTotals = useMemo(() => {
    let saved = 0;
    let target = 0;
    for (const g of goals) {
      saved += g.saved_amount;
      target += g.target_amount;
    }
    return { saved, target };
  }, [goals]);

  const handleMonthChange = useCallback(
    async (nextMonth: string) => {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(nextMonth)) return;
      setMonth(nextMonth);
      setLoadingMonth(true);
      try {
        const supabase = createClient();
        const { startDate, endDate } = getMonthDateRange(nextMonth);
        const rows = await getTransactions(supabase, { startDate, endDate });
        setMonthTransactions(rows);
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : 'Failed to load monthly transactions.'
        );
      } finally {
        setLoadingMonth(false);
      }
    },
    [toast]
  );

  async function handleCreateGoal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const nextErrors: GoalFormErrors = {};

    const trimmedName = name.trim();
    if (!trimmedName) {
      nextErrors.name = 'Goal name is required.';
    } else if (trimmedName.length > 60) {
      nextErrors.name = 'Goal name must be 60 characters or less.';
    }

    const parsedTarget = Number(targetAmount);
    if (!targetAmount.trim()) {
      nextErrors.target = 'Target amount is required.';
    } else if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      nextErrors.target = 'Enter a target greater than 0.';
    } else if (parsedTarget > 9999999999.99) {
      nextErrors.target = 'Amount exceeds maximum allowed value.';
    }

    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setCreatingGoal(true);
    try {
      const supabase = createClient();
      const created = await createSavingsGoal(supabase, {
        name: trimmedName,
        target_amount: Math.round(parsedTarget * 100) / 100,
        deadline: deadline || null,
      });

      setGoals((prev) => [...prev, created]);
      setName('');
      setTargetAmount('');
      setDeadline('');
      setFormErrors({});
      toast.success(`Savings goal "${created.name}" created.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to create savings goal.'
      );
    } finally {
      setCreatingGoal(false);
    }
  }

  async function handleAddMoney(goal: SavingsGoal) {
    const raw = contributions[goal.id] ?? '';
    const amount = Number(raw);

    if (!raw.trim() || !Number.isFinite(amount) || amount <= 0) {
      toast.error('Enter an amount greater than 0.');
      return;
    }

    setAddingGoalId(goal.id);
    try {
      const supabase = createClient();
      const updated = await addContributionToGoal(
        supabase,
        goal.id,
        Math.round(amount * 100) / 100
      );
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? updated : g)));
      setContributions((prev) => ({ ...prev, [goal.id]: '' }));
      toast.success(
        `Added ${formatCurrency(amount)} to "${goal.name}".`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update savings goal.'
      );
    } finally {
      setAddingGoalId(null);
    }
  }

  async function handleDeleteGoal(goal: SavingsGoal) {
    setDeletingId(goal.id);
    try {
      const supabase = createClient();
      await deleteSavingsGoal(supabase, goal.id);
      setGoals((prev) => prev.filter((g) => g.id !== goal.id));
      setConfirmDeleteId(null);
      toast.success(`Deleted goal "${goal.name}".`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete savings goal.'
      );
    } finally {
      setDeletingId(null);
    }
  }

  const rateColor =
    savingsRateInfo.rate === null
      ? 'text-slate-900'
      : savingsRateInfo.rate >= 20
        ? 'text-emerald-700'
        : savingsRateInfo.rate >= 0
          ? 'text-amber-700'
          : 'text-rose-700';

  return (
    <div className="space-y-6">
      {/* Header + Month Picker */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Savings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track savings goals and your monthly savings rate for{' '}
            {formatMonthLabel(month)}.
          </p>
        </div>

        <div>
          <label
            htmlFor="savings-month"
            className="block text-xs font-medium text-slate-600"
          >
            Month
          </label>
          <input
            id="savings-month"
            type="month"
            value={month}
            onChange={(e) => void handleMonthChange(e.target.value)}
            className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>
      </div>

      {/* Savings Rate & Monthly Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Savings Rate
            </span>
            <span className="rounded-lg bg-slate-100 p-1.5 text-slate-600">
              <Percent className="h-4 w-4" />
            </span>
          </div>
          <p className={`mt-2 text-2xl font-semibold ${rateColor}`}>
            {loadingMonth
              ? '...'
              : savingsRateInfo.rate === null
                ? 'N/A'
                : `${savingsRateInfo.rate.toFixed(1)}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {savingsRateInfo.rate === null
              ? 'No income recorded this month'
              : `Net saved: ${formatCurrency(savingsRateInfo.netSaved)}`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Monthly Income
          </span>
          <p className="mt-2 text-2xl font-semibold text-emerald-700">
            {formatCurrency(monthTotals.totalIncome)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {formatMonthLabel(month)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Monthly Expenses
          </span>
          <p className="mt-2 text-2xl font-semibold text-rose-700">
            {formatCurrency(monthTotals.totalExpenses)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {formatMonthLabel(month)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Goal Progress
            </span>
            <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600">
              <PiggyBank className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatCurrency(goalsTotals.saved)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            of {formatCurrency(goalsTotals.target)} total target
          </p>
        </div>
      </div>

      {/* Create Savings Goal Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-4 text-sm font-semibold text-slate-900">
          Create Savings Goal
        </h2>
        <form
          onSubmit={handleCreateGoal}
          noValidate
          className="grid grid-cols-1 items-start gap-4 sm:grid-cols-12"
        >
          <div className="sm:col-span-4">
            <label
              htmlFor="goal-name"
              className="block text-xs font-medium text-slate-700"
            >
              Goal Name
            </label>
            <input
              id="goal-name"
              type="text"
              maxLength={60}
              placeholder="e.g. Emergency Fund"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formErrors.name) {
                  setFormErrors((prev) => ({ ...prev, name: undefined }));
                }
              }}
              className={`mt-1 block w-full rounded-lg border px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 ${
                formErrors.name
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                  : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900'
              }`}
            />
            {formErrors.name && (
              <p className="mt-1 text-xs text-rose-600">{formErrors.name}</p>
            )}
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="goal-target"
              className="block text-xs font-medium text-slate-700"
            >
              Target Amount (₹)
            </label>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                ₹
              </span>
              <input
                id="goal-target"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={targetAmount}
                onChange={(e) => {
                  setTargetAmount(e.target.value);
                  if (formErrors.target) {
                    setFormErrors((prev) => ({ ...prev, target: undefined }));
                  }
                }}
                className={`block w-full rounded-lg border py-1.5 pr-3 pl-7 text-sm text-slate-900 focus:outline-none focus:ring-1 ${
                  formErrors.target
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900'
                }`}
              />
            </div>
            {formErrors.target && (
              <p className="mt-1 text-xs text-rose-600">{formErrors.target}</p>
            )}
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="goal-deadline"
              className="block text-xs font-medium text-slate-700"
            >
              Deadline (optional)
            </label>
            <input
              id="goal-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          <div className="sm:col-span-2 sm:pt-5">
            <button
              type="submit"
              disabled={creatingGoal}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {creatingGoal ? 'Saving...' : 'Add Goal'}
            </button>
          </div>
        </form>
      </section>

      {/* Goals List */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Your Savings Goals ({goals.length})
        </h2>

        {goals.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500 shadow-xs">
            No savings goals yet. Create one above to start tracking your
            progress.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {goals.map((goal) => {
              const pct = Math.min(
                100,
                goal.target_amount > 0
                  ? (goal.saved_amount / goal.target_amount) * 100
                  : 0
              );
              const req = calculateMonthlyNeeded(goal);
              const isConfirming = confirmDeleteId === goal.id;
              const isAdding = addingGoalId === goal.id;

              return (
                <div
                  key={goal.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Target className="h-4 w-4 text-slate-500" />
                          <h3 className="text-base font-semibold text-slate-900">
                            {goal.name}
                          </h3>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {goal.deadline
                              ? `Target: ${formatDate(goal.deadline)}`
                              : 'No deadline'}
                          </span>
                          {req.isCompleted && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              Goal reached
                            </span>
                          )}
                          {req.isPastDeadline && !req.isCompleted && (
                            <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                              Past deadline
                            </span>
                          )}
                        </div>
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === goal.id}
                            onClick={() => void handleDeleteGoal(goal)}
                            className="rounded bg-rose-600 px-2 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            {deletingId === goal.id ? 'Deleting...' : 'Confirm'}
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
                        <button
                          type="button"
                          aria-label={`Delete ${goal.name}`}
                          onClick={() => setConfirmDeleteId(goal.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* Progress amounts & bar */}
                    <div className="mt-4 flex items-baseline justify-between text-xs text-slate-600">
                      <span>
                        <span className="font-semibold text-slate-900">
                          {formatCurrency(goal.saved_amount)}
                        </span>{' '}
                        saved of {formatCurrency(goal.target_amount)}
                      </span>
                      <span className="font-medium text-slate-700">
                        {pct.toFixed(0)}%
                      </span>
                    </div>

                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          req.isCompleted ? 'bg-emerald-500' : 'bg-slate-900'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {/* Monthly target hint */}
                    <p className="mt-3 text-xs text-slate-600">
                      {req.isCompleted ? (
                        <span className="font-medium text-emerald-700">
                          Target achieved!
                        </span>
                      ) : req.isPastDeadline ? (
                        <span className="font-medium text-rose-700">
                          Deadline passed — {formatCurrency(req.remaining)}{' '}
                          remaining
                        </span>
                      ) : req.monthlyNeeded !== null && req.monthsLeft !== null ? (
                        <>
                          Save{' '}
                          <span className="font-semibold text-slate-900">
                            {formatCurrency(req.monthlyNeeded)}/mo
                          </span>{' '}
                          ({req.monthsLeft}{' '}
                          {req.monthsLeft === 1 ? 'month' : 'months'} left)
                        </>
                      ) : (
                        <>
                          {formatCurrency(req.remaining)} remaining — add a
                          deadline to calculate monthly savings
                        </>
                      )}
                    </p>
                  </div>

                  {/* Add money control */}
                  <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4">
                    <div className="relative flex-1">
                      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-slate-500">
                        ₹
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        aria-label={`Add money to ${goal.name}`}
                        placeholder="Add amount"
                        value={contributions[goal.id] ?? ''}
                        onChange={(e) =>
                          setContributions((prev) => ({
                            ...prev,
                            [goal.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleAddMoney(goal);
                          }
                        }}
                        className="block w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-7 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isAdding}
                      onClick={() => void handleAddMoney(goal)}
                      className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                    >
                      {isAdding ? 'Adding...' : 'Add money'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
