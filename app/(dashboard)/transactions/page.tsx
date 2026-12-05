import { getCategories } from '@/lib/categories';
import { createClient } from '@/lib/supabase/server';
import { getTransactions } from '@/lib/transactions';
import { TransactionsWorkspace } from '@/components/transactions/TransactionsWorkspace';

export const dynamic = 'force-dynamic';

export default async function TransactionsPage() {
  const supabase = await createClient();

  const [transactions, categories] = await Promise.all([
    getTransactions(supabase),
    getCategories(supabase),
  ]);

  return (
    <TransactionsWorkspace
      initialTransactions={transactions}
      initialCategories={categories}
    />
  );
}
