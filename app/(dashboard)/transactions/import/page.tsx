import { getCategories } from '@/lib/categories';
import { getCategoryRules } from '@/lib/category-rules';
import { createClient } from '@/lib/supabase/server';
import { StatementImporter } from '@/components/transactions/StatementImporter';

export const dynamic = 'force-dynamic';

export default async function ImportTransactionsPage() {
  const supabase = await createClient();

  const [categories, userRules] = await Promise.all([
    getCategories(supabase),
    getCategoryRules(supabase),
  ]);

  return (
    <StatementImporter categories={categories} userRules={userRules} />
  );
}
