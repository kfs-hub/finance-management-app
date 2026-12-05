import type { SupabaseClient } from '@supabase/supabase-js';
import type { Budget, Database } from '@/types/database';

type AppSupabaseClient = SupabaseClient<Database>;

const BUDGET_COLUMNS = 'id, user_id, category_id, monthly_limit, month';

export interface BudgetInput {
  category_id: string;
  monthly_limit: number;
  month: string;
}

export type BudgetHealth = 'ok' | 'warning' | 'over';

export interface BudgetStatus {
  percentage: number;
  health: BudgetHealth;
  remaining: number;
}

function normalizeBudget(row: Budget): Budget {
  return {
    ...row,
    monthly_limit: Number(row.monthly_limit),
  };
}

export async function getBudgetsForMonth(
  supabase: AppSupabaseClient,
  month: string
): Promise<Budget[]> {
  const { data, error } = await supabase
    .from('budgets')
    .select(BUDGET_COLUMNS)
    .eq('month', month);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeBudget);
}

export async function getAllBudgets(
  supabase: AppSupabaseClient
): Promise<Budget[]> {
  const { data, error } = await supabase
    .from('budgets')
    .select(BUDGET_COLUMNS)
    .order('month', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeBudget);
}

export async function upsertBudget(
  supabase: AppSupabaseClient,
  input: BudgetInput
): Promise<Budget> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('You must be signed in to save a budget.');
  }

  const { data, error } = await supabase
    .from('budgets')
    .upsert(
      {
        user_id: user.id,
        category_id: input.category_id,
        monthly_limit: input.monthly_limit,
        month: input.month,
      },
      { onConflict: 'user_id,category_id,month' }
    )
    .select(BUDGET_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return normalizeBudget(data);
}

export async function deleteBudget(
  supabase: AppSupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase.from('budgets').delete().eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}

export function computeBudgetStatus(spent: number, limit: number): BudgetStatus {
  const safeSpent = Math.max(0, Number(spent) || 0);
  const safeLimit = Math.max(0, Number(limit) || 0);

  if (safeLimit === 0) {
    return {
      percentage: safeSpent > 0 ? 100 : 0,
      health: safeSpent > 0 ? 'over' : 'ok',
      remaining: -safeSpent,
    };
  }

  const percentage = (safeSpent / safeLimit) * 100;
  let health: BudgetHealth = 'ok';
  if (safeSpent > safeLimit) {
    health = 'over';
  } else if (percentage >= 70) {
    health = 'warning';
  }

  return {
    percentage,
    health,
    remaining: safeLimit - safeSpent,
  };
}
