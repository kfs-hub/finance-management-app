import type { SupabaseClient } from '@supabase/supabase-js';
import type { Category, CategoryType, Database } from '@/types/database';

type AppSupabaseClient = SupabaseClient<Database>;

export interface CategoryInput {
  name: string;
  type: CategoryType;
  color: string;
}

export interface CategoryUpdateInput {
  name?: string;
  color?: string;
}

export async function getCategories(
  supabase: AppSupabaseClient
): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, user_id, name, type, color')
    .order('type', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function createCategory(
  supabase: AppSupabaseClient,
  input: CategoryInput
): Promise<Category> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('You must be signed in to add a category.');
  }

  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Category name is required.');
  }

  const { data, error } = await supabase
    .from('categories')
    .insert({
      user_id: user.id,
      name: trimmedName,
      type: input.type,
      color: input.color,
    })
    .select('id, user_id, name, type, color')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(
        `A ${input.type} category named "${trimmedName}" already exists.`
      );
    }
    throw new Error(error.message);
  }

  return data;
}

export async function updateCategory(
  supabase: AppSupabaseClient,
  id: string,
  input: CategoryUpdateInput
): Promise<Category> {
  const updates: Database['public']['Tables']['categories']['Update'] = {};

  if (input.name !== undefined) {
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      throw new Error('Category name cannot be empty.');
    }
    updates.name = trimmedName;
  }

  if (input.color !== undefined) {
    updates.color = input.color;
  }

  const { data, error } = await supabase
    .from('categories')
    .update(updates)
    .eq('id', id)
    .select('id, user_id, name, type, color')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('A category with that name and type already exists.');
    }
    throw new Error(error.message);
  }

  return data;
}

export async function deleteCategory(
  supabase: AppSupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}
