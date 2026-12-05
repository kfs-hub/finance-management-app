import type { SupabaseClient } from '@supabase/supabase-js';
import type { Category, CategoryType, Database, Transaction } from '@/types/database';

type AppSupabaseClient = SupabaseClient<Database>;

const TRANSACTION_COLUMNS =
  'id, user_id, category_id, type, amount, description, date, created_at, import_hash, source';

export interface TransactionFilters {
  type?: 'all' | CategoryType;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export interface TransactionInput {
  type: CategoryType;
  amount: number;
  category_id: string | null;
  date: string;
  description: string;
}

export interface ImportedTransactionInput extends TransactionInput {
  import_hash: string;
}

export interface TransactionTotals {
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
}

function normalizeTransaction(row: Transaction): Transaction {
  return {
    ...row,
    amount: Number(row.amount),
  };
}

export async function getTransactions(
  supabase: AppSupabaseClient,
  filters: TransactionFilters = {}
): Promise<Transaction[]> {
  let query = supabase
    .from('transactions')
    .select(TRANSACTION_COLUMNS)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });

  if (filters.type && filters.type !== 'all') {
    query = query.eq('type', filters.type);
  }

  if (filters.categoryId && filters.categoryId !== 'all') {
    if (filters.categoryId === 'uncategorized') {
      query = query.is('category_id', null);
    } else {
      query = query.eq('category_id', filters.categoryId);
    }
  }

  if (filters.startDate) {
    query = query.gte('date', filters.startDate);
  }

  if (filters.endDate) {
    query = query.lte('date', filters.endDate);
  }

  const trimmedSearch = filters.search?.trim();
  if (trimmedSearch) {
    const escaped = trimmedSearch.replace(/[%_]/g, '\\$&');
    query = query.ilike('description', `%${escaped}%`);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeTransaction);
}

export async function createTransaction(
  supabase: AppSupabaseClient,
  input: TransactionInput
): Promise<Transaction> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('You must be signed in to add a transaction.');
  }

  const { data, error } = await supabase
    .from('transactions')
    .insert({
      user_id: user.id,
      type: input.type,
      amount: input.amount,
      category_id: input.category_id,
      date: input.date,
      description: input.description.trim(),
      source: 'manual',
    })
    .select(TRANSACTION_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return normalizeTransaction(data);
}

export async function updateTransaction(
  supabase: AppSupabaseClient,
  id: string,
  input: TransactionInput
): Promise<Transaction> {
  const { data, error } = await supabase
    .from('transactions')
    .update({
      type: input.type,
      amount: input.amount,
      category_id: input.category_id,
      date: input.date,
      description: input.description.trim(),
    })
    .eq('id', id)
    .select(TRANSACTION_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return normalizeTransaction(data);
}

export async function deleteTransaction(
  supabase: AppSupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase.from('transactions').delete().eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}

export async function getExistingImportHashes(
  supabase: AppSupabaseClient,
  hashes: string[]
): Promise<Set<string>> {
  const uniqueHashes = Array.from(new Set(hashes.filter(Boolean)));
  const existing = new Set<string>();

  if (uniqueHashes.length === 0) {
    return existing;
  }

  const chunkSize = 200;
  for (let i = 0; i < uniqueHashes.length; i += chunkSize) {
    const chunk = uniqueHashes.slice(i, i + chunkSize);
    const { data, error } = await supabase
      .from('transactions')
      .select('import_hash')
      .in('import_hash', chunk);

    if (error) {
      throw new Error(error.message);
    }

    for (const row of data ?? []) {
      if (row.import_hash) {
        existing.add(row.import_hash);
      }
    }
  }

  return existing;
}

export async function bulkCreateImportedTransactions(
  supabase: AppSupabaseClient,
  rows: ImportedTransactionInput[]
): Promise<Transaction[]> {
  if (rows.length === 0) {
    return [];
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('You must be signed in to import transactions.');
  }

  const payload = rows.map((row) => ({
    user_id: user.id,
    type: row.type,
    amount: row.amount,
    category_id: row.category_id,
    date: row.date,
    description: row.description.trim(),
    import_hash: row.import_hash,
    source: 'import' as const,
  }));

  const { data, error } = await supabase
    .from('transactions')
    .insert(payload)
    .select(TRANSACTION_COLUMNS);

  if (error) {
    if (error.code === '23505') {
      throw new Error(
        'One or more selected rows were already imported. Deselect duplicates and try again.'
      );
    }
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeTransaction);
}

export function calculateTransactionTotals(
  transactions: Transaction[]
): TransactionTotals {
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const tx of transactions) {
    const amount = Number(tx.amount) || 0;
    if (tx.type === 'income') {
      totalIncome += amount;
    } else {
      totalExpenses += amount;
    }
  }

  return {
    totalIncome,
    totalExpenses,
    netBalance: totalIncome - totalExpenses,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildTransactionsCsv(
  transactions: Transaction[],
  categoryMap: Map<string, Category>
): string {
  const header = 'Date,Type,Category,Description,Amount (INR),Source';
  const lines = transactions.map((tx) => {
    const categoryName = tx.category_id
      ? categoryMap.get(tx.category_id)?.name ?? 'Uncategorized'
      : 'Uncategorized';
    const amount = Number(tx.amount).toFixed(2);
    const source = tx.source ?? 'manual';

    return [
      escapeCsvCell(tx.date),
      escapeCsvCell(tx.type),
      escapeCsvCell(categoryName),
      escapeCsvCell(tx.description),
      amount,
      escapeCsvCell(source),
    ].join(',');
  });

  return [header, ...lines].join('\r\n');
}
