import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_CURRENCY, normalizeCurrency, roundMoney } from '@/lib/currency';

/**
 * useSavingGoals — Hook para gestionar metas de ahorro y fondo de emergencia (multimoneda + aportes atómicos).
 */
export function useSavingGoals() {
  const { user, preferredCurrency } = useAuth();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchGoals = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    try {
      const { data, error: err } = await supabase
        .from('saving_goals')
        .select('*')
        .eq('user_id', user.id)
        .order('is_emergency_fund', { ascending: false })
        .order('created_at', { ascending: false });

      if (err) throw err;
      setGoals(data || []);
    } catch (err) {
      console.error('Error fetching saving goals:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  async function createGoal(data) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { data: created, error: createErr } = await supabase
      .from('saving_goals')
      .insert([
        {
          user_id: user.id,
          name: data.name,
          target_amount: roundMoney(data.target_amount),
          current_amount: roundMoney(data.current_amount || 0),
          currency: normalizeCurrency(data.currency, preferredCurrency || DEFAULT_CURRENCY),
          target_date: data.target_date || null,
          icon: data.icon || '🎯',
          color: data.color || '#10b981',
          is_emergency_fund: Boolean(data.is_emergency_fund),
        },
      ])
      .select()
      .single();

    if (!createErr && created) {
      setGoals((prev) => [created, ...prev]);
    }
    return { data: created, error: createErr };
  }

  /**
   * Actualización parcial segura: solo envía los campos presentes en `data`,
   * evitando sobrescribir `target_date` u otras columnas no incluidas.
   */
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

    const { data: updated, error: updateErr } = await supabase
      .from('saving_goals')
      .update(payload)
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (!updateErr && updated) {
      setGoals((prev) => prev.map((g) => (g.id === id ? updated : g)));
    }
    return { data: updated, error: updateErr };
  }

  /**
   * Aporte atómico vía RPC en PostgreSQL: evita condiciones de carrera
   * y preserva intacta la fecha límite (`target_date`).
   */
  async function addContribution(id, amountDelta) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { data: rpcData, error: rpcErr } = await supabase.rpc('contribute_to_saving_goal', {
      p_goal_id: id,
      p_delta: roundMoney(amountDelta),
    });

    const updated = Array.isArray(rpcData) ? rpcData[0] : rpcData;

    if (!rpcErr && updated) {
      setGoals((prev) => prev.map((g) => (g.id === id ? updated : g)));
    }
    return { data: updated, error: rpcErr };
  }

  async function deleteGoal(id) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { error: delErr } = await supabase
      .from('saving_goals')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (!delErr) {
      setGoals((prev) => prev.filter((g) => g.id !== id));
    }
    return { error: delErr };
  }

  return {
    goals,
    loading,
    error,
    createGoal,
    updateGoal,
    addContribution,
    deleteGoal,
    refetch: fetchGoals,
  };
}
