import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, SavingsGoal } from '@/types/database';

type AppSupabaseClient = SupabaseClient<Database>;

const GOAL_COLUMNS = 'id, user_id, name, target_amount, saved_amount, deadline';

export interface SavingsGoalInput {
  name: string;
  target_amount: number;
  deadline: string | null;
}

export interface MonthlyGoalRequirement {
  remaining: number;
  monthsLeft: number | null;
  monthlyNeeded: number | null;
  isPastDeadline: boolean;
  isCompleted: boolean;
}

function normalizeGoal(row: SavingsGoal): SavingsGoal {
  return {
    ...row,
    target_amount: Number(row.target_amount),
    saved_amount: Number(row.saved_amount),
  };
}

export async function getSavingsGoals(
  supabase: AppSupabaseClient
): Promise<SavingsGoal[]> {
  const { data, error } = await supabase
    .from('savings_goals')
    .select(GOAL_COLUMNS)
    .order('deadline', { ascending: true, nullsFirst: false })
    .order('name', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeGoal);
}

export async function createSavingsGoal(
  supabase: AppSupabaseClient,
  input: SavingsGoalInput
): Promise<SavingsGoal> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('You must be signed in to create a savings goal.');
  }

  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Goal name is required.');
  }

  const { data, error } = await supabase
    .from('savings_goals')
    .insert({
      user_id: user.id,
      name: trimmedName,
      target_amount: input.target_amount,
      saved_amount: 0,
      deadline: input.deadline,
    })
    .select(GOAL_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return normalizeGoal(data);
}

export async function addContributionToGoal(
  supabase: AppSupabaseClient,
  goalId: string,
  amountToAdd: number
): Promise<SavingsGoal> {
  if (!Number.isFinite(amountToAdd) || amountToAdd <= 0) {
    throw new Error('Contribution amount must be greater than 0.');
  }

  const { data: current, error: fetchError } = await supabase
    .from('savings_goals')
    .select('saved_amount')
    .eq('id', goalId)
    .single();

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  const nextSaved =
    Math.round((Number(current.saved_amount) + amountToAdd) * 100) / 100;

  const { data, error } = await supabase
    .from('savings_goals')
    .update({ saved_amount: nextSaved })
    .eq('id', goalId)
    .select(GOAL_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return normalizeGoal(data);
}

export async function deleteSavingsGoal(
  supabase: AppSupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase.from('savings_goals').delete().eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}

export function calculateMonthlyNeeded(
  goal: Pick<SavingsGoal, 'target_amount' | 'saved_amount' | 'deadline'>,
  referenceDate: Date = new Date()
): MonthlyGoalRequirement {
  const remaining = Math.max(
    0,
    Math.round((goal.target_amount - goal.saved_amount) * 100) / 100
  );

  if (remaining === 0) {
    return {
      remaining: 0,
      monthsLeft: 0,
      monthlyNeeded: 0,
      isPastDeadline: false,
      isCompleted: true,
    };
  }

  if (!goal.deadline) {
    return {
      remaining,
      monthsLeft: null,
      monthlyNeeded: null,
      isPastDeadline: false,
      isCompleted: false,
    };
  }

  const [dYear, dMonth, dDay] = goal.deadline.split('-').map(Number);
  if (!dYear || !dMonth || !dDay) {
    return {
      remaining,
      monthsLeft: null,
      monthlyNeeded: null,
      isPastDeadline: false,
      isCompleted: false,
    };
  }

  const tYear = referenceDate.getFullYear();
  const tMonth = referenceDate.getMonth() + 1;
  const tDay = referenceDate.getDate();

  const deadlineKey = dYear * 10000 + dMonth * 100 + dDay;
  const todayKey = tYear * 10000 + tMonth * 100 + tDay;

  if (deadlineKey < todayKey) {
    return {
      remaining,
      monthsLeft: 0,
      monthlyNeeded: remaining,
      isPastDeadline: true,
      isCompleted: false,
    };
  }

  const rawMonths = (dYear - tYear) * 12 + (dMonth - tMonth);
  const monthsLeft = Math.max(1, rawMonths);
  const monthlyNeeded = Math.round((remaining / monthsLeft) * 100) / 100;

  return {
    remaining,
    monthsLeft,
    monthlyNeeded,
    isPastDeadline: false,
    isCompleted: false,
  };
}

export function calculateSavingsRate(
  income: number,
  expenses: number
): { rate: number | null; netSaved: number } {
  const safeIncome = Number(income) || 0;
  const safeExpenses = Number(expenses) || 0;
  const netSaved = safeIncome - safeExpenses;

  if (safeIncome <= 0) {
    return { rate: null, netSaved };
  }

  return {
    rate: (netSaved / safeIncome) * 100,
    netSaved,
  };
}
