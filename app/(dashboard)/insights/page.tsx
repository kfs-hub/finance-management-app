import type { Metadata } from 'next';
import { getAllBudgets } from '@/lib/budgets';
import { getCategories } from '@/lib/categories';
import { getCurrentMonth } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { getTransactions } from '@/lib/transactions';
import { InsightsWorkspace } from '@/components/insights/InsightsWorkspace';

export const metadata: Metadata = {
  title: 'Insights',
};

export const dynamic = 'force-dynamic';

export default async function InsightsPage() {
  const supabase = await createClient();
  const currentMonth = getCurrentMonth();

  const [transactions, categories, budgets] = await Promise.all([
    getTransactions(supabase),
    getCategories(supabase),
    getAllBudgets(supabase),
  ]);

  return (
    <InsightsWorkspace
      initialMonth={currentMonth}
      transactions={transactions}
      categories={categories}
      budgets={budgets}
    />
  );
}
