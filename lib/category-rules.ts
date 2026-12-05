import type { SupabaseClient } from '@supabase/supabase-js';
import type { CategoryRule, Database } from '@/types/database';

type AppSupabaseClient = SupabaseClient<Database>;

export interface CategoryRuleInput {
  keyword: string;
  category_id: string;
}

export async function getCategoryRules(
  supabase: AppSupabaseClient
): Promise<CategoryRule[]> {
  const { data, error } = await supabase
    .from('category_rules')
    .select('id, user_id, keyword, category_id')
    .order('keyword', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function upsertCategoryRules(
  supabase: AppSupabaseClient,
  rules: CategoryRuleInput[]
): Promise<CategoryRule[]> {
  const deduped = new Map<string, string>();
  for (const rule of rules) {
    const normalizedKeyword = rule.keyword.trim().toLowerCase();
    if (normalizedKeyword && rule.category_id) {
      deduped.set(normalizedKeyword, rule.category_id);
    }
  }

  if (deduped.size === 0) {
    return [];
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('You must be signed in to save category rules.');
  }

  const payload = Array.from(deduped.entries()).map(
    ([keyword, category_id]) => ({
      user_id: user.id,
      keyword,
      category_id,
    })
  );

  const { data, error } = await supabase
    .from('category_rules')
    .upsert(payload, { onConflict: 'user_id,keyword' })
    .select('id, user_id, keyword, category_id');

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}
