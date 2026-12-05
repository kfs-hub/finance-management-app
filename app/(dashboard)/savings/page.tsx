import type { Metadata } from 'next';
import { getCurrentMonth, getMonthDateRange } from '@/lib/format';
import { getSavingsGoals } from '@/lib/savings';
import { createClient } from '@/lib/supabase/server';
import { getTransactions } from '@/lib/transactions';
import { SavingsWorkspace } from '@/components/savings/SavingsWorkspace';

export const metadata: Metadata = {
  title: 'Savings',
};

export const dynamic = 'force-dynamic';

export default async function SavingsPage() {
  const supabase = await createClient();
  const currentMonth = getCurrentMonth();
  const { startDate, endDate } = getMonthDateRange(currentMonth);

  const [goals, monthTransactions] = await Promise.all([
    getSavingsGoals(supabase),
    getTransactions(supabase, { startDate, endDate }),
  ]);

  return (
    <SavingsWorkspace
      initialMonth={currentMonth}
      initialGoals={goals}
      initialMonthTransactions={monthTransactions}
    />
  );
}
