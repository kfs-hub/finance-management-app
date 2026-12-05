import type { Metadata } from 'next';
import { getBudgetsForMonth } from '@/lib/budgets';
import { getCategories } from '@/lib/categories';
import { getCurrentMonth, getMonthDateRange } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { getTransactions } from '@/lib/transactions';
import { BudgetsWorkspace } from '@/components/budgets/BudgetsWorkspace';

export const metadata: Metadata = {
  title: 'Budgets',
};

export const dynamic = 'force-dynamic';

export default async function BudgetsPage() {
  const supabase = await createClient();
  const currentMonth = getCurrentMonth();
  const { startDate, endDate } = getMonthDateRange(currentMonth);

  const [budgets, expenseTransactions, categories] = await Promise.all([
    getBudgetsForMonth(supabase, currentMonth),
    getTransactions(supabase, {
      type: 'expense',
      startDate,
      endDate,
    }),
    getCategories(supabase),
  ]);

  return (
    <BudgetsWorkspace
      initialMonth={currentMonth}
      initialBudgets={budgets}
      initialExpenseTransactions={expenseTransactions}
      categories={categories}
    />
  );
}
