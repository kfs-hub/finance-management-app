import type { Metadata } from 'next';
import { getCategories } from '@/lib/categories';
import { getCategoryRules } from '@/lib/category-rules';
import { createClient } from '@/lib/supabase/server';
import { StatementImporter } from '@/components/transactions/StatementImporter';

export const metadata: Metadata = {
  title: 'Import Statement',
};

export const dynamic = 'force-dynamic';

interface ImportTransactionsPageProps {
  searchParams: Promise<{ demo?: string }>;
}

export default async function ImportTransactionsPage({
  searchParams,
}: ImportTransactionsPageProps) {
  const [{ demo }, supabase] = await Promise.all([
    searchParams,
    createClient(),
  ]);

  const [categories, userRules] = await Promise.all([
    getCategories(supabase),
    getCategoryRules(supabase),
  ]);

  return (
    <StatementImporter
      categories={categories}
      userRules={userRules}
      initialDemoMode={demo === 'sample'}
    />
  );
}
