import type { SupabaseClient } from '@supabase/supabase-js';
import { getBudgetsForMonth } from '@/lib/budgets';
import { createCategory, getCategories } from '@/lib/categories';
import { getCurrentMonth, getPreviousMonth } from '@/lib/format';
import { getSavingsGoals } from '@/lib/savings';
import type { Category, CategoryType, Database } from '@/types/database';

type AppSupabaseClient = SupabaseClient<Database>;

const DEMO_HASH_PREFIX = 'demo:v1:';
const DEMO_GOAL_NAME = 'Emergency Fund (Demo)';
const DEMO_BUDGET_STORAGE_KEY = 'pfa_demo_budget_ids';

const DEMO_BUDGET_SPECS: Array<{ categoryName: string; limit: number }> = [
  { categoryName: 'Food', limit: 7500 },
  { categoryName: 'Rent', limit: 22500 },
  { categoryName: 'Shopping', limit: 5000 },
  { categoryName: 'Bills', limit: 4000 },
];

interface SeedResult {
  transactionsAdded: number;
  budgetsAdded: number;
  goalAdded: boolean;
}

interface ClearResult {
  transactionsDeleted: number;
  budgetsDeleted: number;
  goalsDeleted: number;
}

function getPastMonths(count: number, currentMonth: string): string[] {
  const months: string[] = [];
  let cursor = currentMonth;
  for (let i = 0; i < count; i++) {
    cursor = getPreviousMonth(cursor);
    months.unshift(cursor);
  }
  return months;
}

function buildIsoDate(month: string, day: number): string {
  const [y, m] = month.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  const safeDay = Math.min(Math.max(1, day), maxDay);
  return `${month}-${String(safeDay).padStart(2, '0')}`;
}

async function ensureCategory(
  supabase: AppSupabaseClient,
  categories: Category[],
  name: string,
  type: CategoryType,
  color: string
): Promise<Category> {
  const existing = categories.find(
    (c) => c.name.toLowerCase() === name.toLowerCase() && c.type === type
  );
  if (existing) return existing;

  const created = await createCategory(supabase, { name, type, color });
  categories.push(created);
  return created;
}

function getStoredDemoBudgetIds(userId: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${DEMO_BUDGET_STORAGE_KEY}_${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveStoredDemoBudgetIds(userId: string, ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    const existing = new Set(getStoredDemoBudgetIds(userId));
    for (const id of ids) existing.add(id);
    window.localStorage.setItem(
      `${DEMO_BUDGET_STORAGE_KEY}_${userId}`,
      JSON.stringify(Array.from(existing))
    );
  } catch {
    // Ignore storage errors
  }
}

function clearStoredDemoBudgetIds(userId: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${DEMO_BUDGET_STORAGE_KEY}_${userId}`);
  } catch {
    // Ignore storage errors
  }
}

export async function countDemoTransactions(
  supabase: AppSupabaseClient
): Promise<number> {
  const { count, error } = await supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .like('import_hash', `${DEMO_HASH_PREFIX}%`);

  if (error) {
    throw new Error(error.message);
  }

  return count ?? 0;
}

export async function seedDemoData(
  supabase: AppSupabaseClient
): Promise<SeedResult> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('You must be signed in to seed demo data.');
  }

  const categories = await getCategories(supabase);

  const salaryCat = await ensureCategory(supabase, categories, 'Salary', 'income', '#22c55e');
  const rentCat = await ensureCategory(supabase, categories, 'Rent', 'expense', '#6366f1');
  const foodCat = await ensureCategory(supabase, categories, 'Food', 'expense', '#f97316');
  const transportCat = await ensureCategory(supabase, categories, 'Transport', 'expense', '#06b6d4');
  const shoppingCat = await ensureCategory(supabase, categories, 'Shopping', 'expense', '#ec4899');
  const billsCat = await ensureCategory(supabase, categories, 'Bills', 'expense', '#eab308');
  const entertainmentCat = await ensureCategory(supabase, categories, 'Entertainment', 'expense', '#a855f7');
  const healthCat = await ensureCategory(supabase, categories, 'Health', 'expense', '#ef4444');

  const currentMonth = getCurrentMonth();
  const pastSixMonths = getPastMonths(6, currentMonth);

  const txPayload: Database['public']['Tables']['transactions']['Insert'][] = [];

  pastSixMonths.forEach((month, idx) => {
    const salaryAmt = 84000 + idx * 1000;
    const foodSwiggy = 520 + idx * 45;
    const foodGroceries = 2850 + (idx % 3) * 420;
    const foodZomato = 680 + (idx % 2) * 190;
    const transportUber = 420 + idx * 55;
    const transportMetro = 950 + (idx % 2) * 150;
    const shoppingAmt = idx === 4 ? 7200 : 2100 + idx * 350;
    const billsElectric = 1850 + (idx % 3) * 320;
    const billsAirtel = 999;
    const entertainmentAmt = 649 + (idx % 2) * 350;
    const healthAmt = idx === 5 ? 9800 : 780 + (idx % 2) * 240;

    const entries: Array<{
      day: number;
      type: CategoryType;
      category_id: string;
      amount: number;
      description: string;
    }> = [
      {
        day: 1,
        type: 'income',
        category_id: salaryCat.id,
        amount: salaryAmt,
        description: 'CREDITED BY EMPLOYER - TECHCORP SALARY',
      },
      {
        day: 3,
        type: 'expense',
        category_id: rentCat.id,
        amount: 22500,
        description: 'RENT PAYMENT - KORAMANGALA APT',
      },
      {
        day: 5,
        type: 'expense',
        category_id: foodCat.id,
        amount: foodGroceries,
        description: 'BIGBASKET MONTHLY GROCERIES',
      },
      {
        day: 8,
        type: 'expense',
        category_id: billsCat.id,
        amount: billsElectric,
        description: 'BESCOM ELECTRICITY BILL',
      },
      {
        day: 10,
        type: 'expense',
        category_id: billsCat.id,
        amount: billsAirtel,
        description: 'AIRTEL FIBER BROADBAND',
      },
      {
        day: 12,
        type: 'expense',
        category_id: transportCat.id,
        amount: transportMetro,
        description: 'NAMMA METRO CARD RECHARGE',
      },
      {
        day: 14,
        type: 'expense',
        category_id: foodCat.id,
        amount: foodSwiggy,
        description: 'SWIGGY DINNER ORDER',
      },
      {
        day: 17,
        type: 'expense',
        category_id: shoppingCat.id,
        amount: shoppingAmt,
        description: idx === 4 ? 'AMAZON INDIA FESTIVE SHOPPING' : 'AMAZON INDIA RETAIL',
      },
      {
        day: 20,
        type: 'expense',
        category_id: entertainmentCat.id,
        amount: entertainmentAmt,
        description: idx % 2 === 0 ? 'NETFLIX INDIA SUBSCRIPTION' : 'PVR CINEMAS & NETFLIX',
      },
      {
        day: 23,
        type: 'expense',
        category_id: transportCat.id,
        amount: transportUber,
        description: 'UBER INDIA AIRPORT & CITY RIDES',
      },
      {
        day: 25,
        type: 'expense',
        category_id: healthCat.id,
        amount: healthAmt,
        description: idx === 5 ? 'APOLLO HOSPITAL ANNUAL CHECKUP' : 'APOLLO PHARMACY',
      },
      {
        day: 27,
        type: 'expense',
        category_id: foodCat.id,
        amount: foodZomato,
        description: 'ZOMATO WEEKEND LUNCH',
      },
    ];

    entries.forEach((entry, entryIdx) => {
      txPayload.push({
        user_id: user.id,
        type: entry.type,
        category_id: entry.category_id,
        amount: entry.amount,
        description: entry.description,
        date: buildIsoDate(month, entry.day),
        source: 'manual',
        import_hash: `${DEMO_HASH_PREFIX}${month}:${entryIdx}`,
      });
    });
  });

  const { data: insertedTxs, error: txError } = await supabase
    .from('transactions')
    .upsert(txPayload, {
      onConflict: 'user_id,import_hash',
      ignoreDuplicates: true,
    })
    .select('id');

  if (txError) {
    throw new Error(txError.message);
  }

  // Seed sample budgets for the most recent seeded month and the current month
  const budgetMonths = [pastSixMonths[pastSixMonths.length - 1], currentMonth];
  const createdBudgetIds: string[] = [];

  for (const month of budgetMonths) {
    const existingBudgets = await getBudgetsForMonth(supabase, month);
    const existingCatIds = new Set(existingBudgets.map((b) => b.category_id));

    const toInsert: Database['public']['Tables']['budgets']['Insert'][] = [];
    for (const spec of DEMO_BUDGET_SPECS) {
      const cat = categories.find(
        (c) => c.name.toLowerCase() === spec.categoryName.toLowerCase() && c.type === 'expense'
      );
      if (cat && !existingCatIds.has(cat.id)) {
        toInsert.push({
          user_id: user.id,
          category_id: cat.id,
          monthly_limit: spec.limit,
          month,
        });
      }
    }

    if (toInsert.length > 0) {
      const { data: insertedBudgets, error: budgetError } = await supabase
        .from('budgets')
        .insert(toInsert)
        .select('id');

      if (budgetError) {
        throw new Error(budgetError.message);
      }

      for (const b of insertedBudgets ?? []) {
        createdBudgetIds.push(b.id);
      }
    }
  }

  if (createdBudgetIds.length > 0) {
    saveStoredDemoBudgetIds(user.id, createdBudgetIds);
  }

  // Seed one sample savings goal
  const existingGoals = await getSavingsGoals(supabase);
  let goalAdded = false;

  if (!existingGoals.some((g) => g.name === DEMO_GOAL_NAME)) {
    const now = new Date();
    const targetDate = new Date(now.getFullYear(), now.getMonth() + 6, 15);
    const deadlineStr = `${targetDate.getFullYear()}-${String(
      targetDate.getMonth() + 1
    ).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}`;

    const { error: goalError } = await supabase.from('savings_goals').insert({
      user_id: user.id,
      name: DEMO_GOAL_NAME,
      target_amount: 300000,
      saved_amount: 120000,
      deadline: deadlineStr,
    });

    if (goalError) {
      throw new Error(goalError.message);
    }

    goalAdded = true;
  }

  return {
    transactionsAdded: insertedTxs?.length ?? 0,
    budgetsAdded: createdBudgetIds.length,
    goalAdded,
  };
}

export async function clearDemoData(
  supabase: AppSupabaseClient
): Promise<ClearResult> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('You must be signed in to clear demo data.');
  }

  const { data: deletedTxs, error: txError } = await supabase
    .from('transactions')
    .delete()
    .like('import_hash', `${DEMO_HASH_PREFIX}%`)
    .select('id');

  if (txError) {
    throw new Error(txError.message);
  }

  const { data: deletedGoals, error: goalError } = await supabase
    .from('savings_goals')
    .delete()
    .eq('name', DEMO_GOAL_NAME)
    .select('id');

  if (goalError) {
    throw new Error(goalError.message);
  }

  let budgetsDeleted = 0;
  const storedBudgetIds = getStoredDemoBudgetIds(user.id);
  if (storedBudgetIds.length > 0) {
    const { data: deletedBudgets, error: budgetError } = await supabase
      .from('budgets')
      .delete()
      .in('id', storedBudgetIds)
      .select('id');

    if (budgetError) {
      throw new Error(budgetError.message);
    }

    budgetsDeleted = deletedBudgets?.length ?? 0;
    clearStoredDemoBudgetIds(user.id);
  }

  return {
    transactionsDeleted: deletedTxs?.length ?? 0,
    budgetsDeleted,
    goalsDeleted: deletedGoals?.length ?? 0,
  };
}
