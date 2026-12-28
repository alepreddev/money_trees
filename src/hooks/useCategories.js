import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys } from '@/lib/queryClient';

const EMPTY_CATEGORIES = [];

/**
 * useCategories — Hook reactivo (TanStack Query) para gestionar categorías del usuario y del sistema.
 */
export function useCategories() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.categories(user?.id),
    enabled: Boolean(user?.id),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('is_system', { ascending: false })
        .order('name', { ascending: true });

      if (error) throw error;
      return data || [];
    },
  });

  const categories = query.data ?? EMPTY_CATEGORIES;

  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === 'income'),
    [categories]
  );

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const userCategories = useMemo(
    () => categories.filter((c) => !c.is_system),
    [categories]
  );

  async function invalidateRelated() {
    if (!user?.id) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.categories(user.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(user.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.budgetsAll(user.id) }),
    ]);
  }

  async function createCategory({ name, type, icon = 'tag', color = '#52525b' }) {
    if (!user) return { data: null, error: { message: 'No autenticado' } };

    if (!['income', 'expense'].includes(type)) {
      return { data: null, error: { message: 'El tipo de categoría debe ser "income" o "expense".' } };
    }

    const { data, error } = await supabase
      .from('categories')
      .insert({
        user_id: user.id,
        name: name.trim(),
        type,
        icon,
        color,
        is_system: false,
      })
      .select()
      .single();

    if (error) return { data: null, error };

    queryClient.setQueryData(queryKeys.categories(user.id), (prev = []) => [...prev, data]);
    await invalidateRelated();
    return { data, error: null };
  }

  async function updateCategory(id, updates) {
    if (!user) return { data: null, error: { message: 'No autenticado' } };

    const { data, error } = await supabase
      .from('categories')
      .update(updates)
      .eq('id', id)
      .eq('user_id', user.id)
      .eq('is_system', false)
      .select()
      .single();

    if (error) return { data: null, error };

    queryClient.setQueryData(queryKeys.categories(user.id), (prev = []) =>
      prev.map((cat) => (cat.id === id ? data : cat))
    );
    await invalidateRelated();
    return { data, error: null };
  }

  async function deleteCategory(id) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)
      .eq('is_system', false);

    if (error) return { error };

    queryClient.setQueryData(queryKeys.categories(user.id), (prev = []) =>
      prev.filter((cat) => cat.id !== id)
    );
    await invalidateRelated();
    return { error: null };
  }

  return {
    categories,
    incomeCategories,
    expenseCategories,
    userCategories,
    loading: query.isPending,
    error: query.error?.message || null,
    createCategory,
    updateCategory,
    deleteCategory,
    refetch: query.refetch,
  };
}
