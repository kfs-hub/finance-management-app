import type { Metadata } from 'next';
import { getCategories } from '@/lib/categories';
import { getCurrentMonth } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { getTransactions } from '@/lib/transactions';
import { DashboardWorkspace } from '@/components/dashboard/DashboardWorkspace';

export const metadata: Metadata = {
  title: 'Dashboard',
};

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await createClient();
  const currentMonth = getCurrentMonth();

  const [transactions, categories] = await Promise.all([
    getTransactions(supabase),
    getCategories(supabase),
  ]);

  return (
    <DashboardWorkspace
      initialMonth={currentMonth}
      transactions={transactions}
      categories={categories}
    />
  );
}
