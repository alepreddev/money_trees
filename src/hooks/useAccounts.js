import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys } from '@/lib/queryClient';
import { DEFAULT_CURRENCY, normalizeCurrency, roundMoney } from '@/lib/currency';
import { calculateTotalsByCurrency, emptyAccountTotals, getOrderedCurrencies } from '@/lib/finance';

const EMPTY_ACCOUNTS = [];

/**
 * useAccounts — Hook reactivo (TanStack Query) para gestionar cuentas multimoneda y archivado (`is_active`).
 */
export function useAccounts() {
  const { user, preferredCurrency } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.accounts(user?.id),
    enabled: Boolean(user?.id),
    staleTime: 3 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('accounts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data || [];
    },
  });

  const accounts = query.data ?? EMPTY_ACCOUNTS;

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.is_active !== false),
    [accounts]
  );

  const archivedAccounts = useMemo(
    () => accounts.filter((a) => a.is_active === false),
    [accounts]
  );

  // Totales contables exactos agrupados por moneda (sobre cuentas activas)
  const totalsByCurrency = useMemo(
    () => calculateTotalsByCurrency(activeAccounts),
    [activeAccounts]
  );

  const currencies = useMemo(
    () => getOrderedCurrencies(activeAccounts.map((a) => a.currency), preferredCurrency),
    [activeAccounts, preferredCurrency]
  );

  const totals = useMemo(
    () => totalsByCurrency[currencies[0]] || emptyAccountTotals(preferredCurrency),
    [totalsByCurrency, currencies, preferredCurrency]
  );

  async function invalidateRelated() {
    if (!user?.id) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts(user.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(user.id) }),
    ]);
  }

  // --- Crear cuenta ---
  async function createAccount({
    name,
    type,
    balance = 0,
    currency = preferredCurrency || DEFAULT_CURRENCY,
    icon = 'wallet',
    color = '#18181b',
  }) {
    if (!user) return { data: null, error: { message: 'No autenticado' } };

    const { data, error } = await supabase
      .from('accounts')
      .insert({
        user_id: user.id,
        name: name.trim(),
        type,
        balance: roundMoney(balance),
        currency: normalizeCurrency(currency, preferredCurrency),
        icon,
        color,
        is_active: true,
      })
      .select()
      .single();

    if (error) return { data: null, error };

    queryClient.setQueryData(queryKeys.accounts(user.id), (prev = []) => [...prev, data]);
    await invalidateRelated();
    return { data, error: null };
  }

  // --- Actualizar cuenta ---
  async function updateAccount(id, updates) {
    if (!user) return { data: null, error: { message: 'No autenticado' } };

    const payload = { ...updates, updated_at: new Date().toISOString() };
    if (payload.currency !== undefined) {
      payload.currency = normalizeCurrency(payload.currency, preferredCurrency);
    }
    if (payload.balance !== undefined) {
      payload.balance = roundMoney(payload.balance);
    }

    const { data, error } = await supabase
      .from('accounts')
      .update(payload)
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) return { data: null, error };

    queryClient.setQueryData(queryKeys.accounts(user.id), (prev = []) =>
      prev.map((acc) => (acc.id === id ? data : acc))
    );
    await invalidateRelated();
    return { data, error: null };
  }

  // --- Archivar / Reactivar cuenta (conserva historial contable) ---
  async function toggleArchiveAccount(id, nextIsActive) {
    return updateAccount(id, { is_active: Boolean(nextIsActive) });
  }

  // --- Eliminar cuenta (protegida por ON DELETE RESTRICT si tiene historial) ---
  async function deleteAccount(id) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { error } = await supabase
      .from('accounts')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) return { error };

    queryClient.setQueryData(queryKeys.accounts(user.id), (prev = []) =>
      prev.filter((acc) => acc.id !== id)
    );
    await invalidateRelated();
    return { error: null };
  }

  return {
    accounts,
    activeAccounts,
    archivedAccounts,
    loading: query.isPending,
    error: query.error?.message || null,
    totals,
    totalsByCurrency,
    currencies,
    createAccount,
    updateAccount,
    toggleArchiveAccount,
    deleteAccount,
    refetch: query.refetch,
  };
}
