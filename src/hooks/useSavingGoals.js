import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys } from '@/lib/queryClient';
import { DEFAULT_CURRENCY, normalizeCurrency, roundMoney } from '@/lib/currency';

/**
 * useSavingGoals — Hook reactivo (TanStack Query) para metas de ahorro y fondo de emergencia.
 */
export function useSavingGoals() {
  const { user, preferredCurrency } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.savingGoals(user?.id),
    enabled: Boolean(user?.id),
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('saving_goals')
        .select('*')
        .eq('user_id', user.id)
        .order('is_emergency_fund', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    },
  });

  const goals = query.data || [];

  async function invalidateRelated() {
    if (!user?.id) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.savingGoals(user.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(user.id) }),
    ]);
  }

  async function createGoal(data) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { data: created, error } = await supabase
      .from('saving_goals')
      .insert([
        {
          user_id: user.id,
          name: data.name,
          target_amount: roundMoney(data.target_amount),
          current_amount: roundMoney(data.current_amount || 0),
          currency: normalizeCurrency(data.currency, preferredCurrency || DEFAULT_CURRENCY),
          target_date: data.target_date || null,
          icon: data.icon || 'target',
          color: data.color || '#18181b',
          is_emergency_fund: Boolean(data.is_emergency_fund),
        },
      ])
      .select()
      .single();

    if (!error && created) {
      queryClient.setQueryData(queryKeys.savingGoals(user.id), (prev = []) => [created, ...prev]);
      await invalidateRelated();
    }
    return { data: created, error };
  }

  async function updateGoal(id, data) {
    if (!user) return { error: { message: 'No autenticado' } };

    const payload = { updated_at: new Date().toISOString() };

    if ('name' in data && data.name !== undefined) payload.name = data.name;
    if ('target_amount' in data && data.target_amount !== undefined) {
      payload.target_amount = roundMoney(data.target_amount);
    }
    if ('current_amount' in data && data.current_amount !== undefined) {
      payload.current_amount = roundMoney(data.current_amount);
    }
    if ('currency' in data && data.currency !== undefined) {
      payload.currency = normalizeCurrency(data.currency, preferredCurrency || DEFAULT_CURRENCY);
    }
    if ('target_date' in data) {
      payload.target_date = data.target_date || null;
    }
    if ('icon' in data && data.icon !== undefined) payload.icon = data.icon;
    if ('color' in data && data.color !== undefined) payload.color = data.color;
    if ('is_emergency_fund' in data && data.is_emergency_fund !== undefined) {
      payload.is_emergency_fund = Boolean(data.is_emergency_fund);
    }

    const { data: updated, error } = await supabase
      .from('saving_goals')
      .update(payload)
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (!error && updated) {
      queryClient.setQueryData(queryKeys.savingGoals(user.id), (prev = []) =>
        prev.map((g) => (g.id === id ? updated : g))
      );
      await invalidateRelated();
    }
    return { data: updated, error };
  }

  async function addContribution(id, amountDelta) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { data: rpcData, error } = await supabase.rpc('contribute_to_saving_goal', {
      p_goal_id: id,
      p_delta: roundMoney(amountDelta),
    });

    const updated = Array.isArray(rpcData) ? rpcData[0] : rpcData;

    if (!error && updated) {
      queryClient.setQueryData(queryKeys.savingGoals(user.id), (prev = []) =>
        prev.map((g) => (g.id === id ? updated : g))
      );
      await invalidateRelated();
    }
    return { data: updated, error };
  }

  async function deleteGoal(id) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { error } = await supabase
      .from('saving_goals')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (!error) {
      queryClient.setQueryData(queryKeys.savingGoals(user.id), (prev = []) =>
        prev.filter((g) => g.id !== id)
      );
      await invalidateRelated();
    }
    return { error };
  }

  return {
    goals,
    loading: query.isPending,
    error: query.error?.message || null,
    createGoal,
    updateGoal,
    addContribution,
    deleteGoal,
    refetch: query.refetch,
  };
}
