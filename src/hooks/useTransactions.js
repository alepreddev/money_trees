import { useState, useEffect, useMemo } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys } from '@/lib/queryClient';
import { DEFAULT_CURRENCY, normalizeCurrency, roundMoney } from '@/lib/currency';
import { getLocalDateISO, getMonthDateRange } from '@/lib/date';
import { getOrderedCurrencies } from '@/lib/finance';

const EMPTY_TRANSACTIONS = [];

const TX_SELECT = `
  *,
  account:accounts!account_id ( id, name, icon, color, currency ),
  to_account:accounts!to_account_id ( id, name, icon, color, currency ),
  category:categories!category_id ( id, name, icon, color, type )
`;

/**
 * useTransactions — Hook reactivo (TanStack Query) del motor de flujo de caja.
 *
 * @param {Object} [options]
 * @param {boolean} [options.enabled=true] - Desactivar en pantallas solo de escritura (ej. NewTransactionPage) para evitar consultas ociosas.
 */
export function useTransactions({ enabled = true } = {}) {
  const { user, preferredCurrency } = useAuth();
  const queryClient = useQueryClient();

  // Paginación incremental
  const [limit, setLimit] = useState(50);

  // Filtros: mes/año actuales por defecto
  const now = new Date();
  const [filters, setFilters] = useState({
    month: now.getMonth() + 1,   // 1-12
    year: now.getFullYear(),
    accountId: null,              // null = todas
    type: null,                   // null = todos, 'income', 'expense', 'transfer'
  });

  // Reset limit al cambiar filtros
  useEffect(() => {
    setLimit(50);
  }, [filters.month, filters.year, filters.accountId, filters.type]);

  const { startDate, endDate } = useMemo(
    () => getMonthDateRange(filters.year, filters.month),
    [filters.year, filters.month]
  );

  const shouldFetch = Boolean(user?.id) && enabled;

  const listQuery = useQuery({
    queryKey: queryKeys.transactionsList(user?.id, filters, limit),
    enabled: shouldFetch,
    staleTime: 60 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let query = supabase
        .from('transactions')
        .select(TX_SELECT)
        .eq('user_id', user.id)
        .gte('transaction_date', startDate)
        .lte('transaction_date', endDate)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false })
        .range(0, limit); // Pedimos limit + 1 para detectar si hay más

      if (filters.accountId) {
        query = query.or(`account_id.eq.${filters.accountId},to_account_id.eq.${filters.accountId}`);
      }

      if (filters.type) {
        query = query.eq('type', filters.type);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  const summaryQuery = useQuery({
    queryKey: queryKeys.transactionsSummary(user?.id, filters),
    enabled: shouldFetch,
    staleTime: 60 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_transactions_summary', {
        p_start_date: startDate,
        p_end_date: endDate,
        p_account_id: filters.accountId,
        p_type: filters.type,
      });
      if (error) throw error;
      return data || [];
    },
  });

  const rawList = listQuery.data ?? EMPTY_TRANSACTIONS;
  const hasMore = rawList.length > limit;
  const transactions = useMemo(
    () => (hasMore ? rawList.slice(0, limit) : rawList),
    [rawList, hasMore, limit]
  );

  // --- Resumen exacto del periodo agrupado por moneda ---
  const summaryByCurrency = useMemo(() => {
    const map = {};
    for (const row of summaryQuery.data || []) {
      const cur = normalizeCurrency(row.currency, preferredCurrency);
      map[cur] = {
        currency: cur,
        totalIncome: roundMoney(row.total_income),
        totalExpense: roundMoney(row.total_expense),
        netCashFlow: roundMoney(row.net_cash_flow),
        txCount: Number(row.tx_count || 0),
      };
    }
    return map;
  }, [summaryQuery.data, preferredCurrency]);

  const summaryCurrencies = useMemo(
    () => getOrderedCurrencies(Object.keys(summaryByCurrency), preferredCurrency),
    [summaryByCurrency, preferredCurrency]
  );

  const summary = useMemo(() => {
    const primary = summaryCurrencies[0] || preferredCurrency || DEFAULT_CURRENCY;
    return (
      summaryByCurrency[primary] || {
        currency: primary,
        totalIncome: 0,
        totalExpense: 0,
        netCashFlow: 0,
        txCount: 0,
      }
    );
  }, [summaryByCurrency, summaryCurrencies, preferredCurrency]);

  async function invalidateAllFinancialCaches() {
    if (!user?.id) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.transactionsAll(user.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts(user.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(user.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.budgetsAll(user.id) }),
    ]);
  }

  // --- Crear transacción ---
  async function createTransaction({ type, amount, account_id, to_account_id, category_id, description, transaction_date }) {
    if (!user) return { data: null, error: { message: 'No autenticado' } };

    const payload = {
      user_id: user.id,
      type,
      amount: roundMoney(amount),
      account_id,
      description: description?.trim() || null,
      transaction_date: transaction_date || getLocalDateISO(),
    };

    if (type === 'transfer') {
      payload.to_account_id = to_account_id;
      payload.category_id = null;
    } else {
      payload.category_id = category_id;
      payload.to_account_id = null;
    }

    const { data, error } = await supabase
      .from('transactions')
      .insert(payload)
      .select(TX_SELECT)
      .single();

    if (error) return { data: null, error };

    await invalidateAllFinancialCaches();
    return { data, error: null };
  }

  // --- Eliminar transacción ---
  async function deleteTransaction(id) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) return { error };

    await invalidateAllFinancialCaches();
    return { error: null };
  }

  // --- Cargar más registros ---
  function loadMore() {
    if (hasMore && !listQuery.isFetching) {
      setLimit((prev) => prev + 50);
    }
  }

  // --- Navegar meses ---
  function goToPreviousMonth() {
    setFilters((prev) => {
      if (prev.month === 1) {
        return { ...prev, month: 12, year: prev.year - 1 };
      }
      return { ...prev, month: prev.month - 1 };
    });
  }

  function goToNextMonth() {
    setFilters((prev) => {
      if (prev.month === 12) {
        return { ...prev, month: 1, year: prev.year + 1 };
      }
      return { ...prev, month: prev.month + 1 };
    });
  }

  function goToCurrentMonth() {
    const current = new Date();
    setFilters((prev) => ({
      ...prev,
      month: current.getMonth() + 1,
      year: current.getFullYear(),
    }));
  }

  return {
    transactions,
    loading: enabled && (listQuery.isPending || summaryQuery.isPending),
    isFetching: listQuery.isFetching,
    error: listQuery.error?.message || summaryQuery.error?.message || null,
    filters,
    setFilters,
    summary,
    summaryByCurrency,
    summaryCurrencies,
    hasMore,
    loadMore,
    createTransaction,
    deleteTransaction,
    goToPreviousMonth,
    goToNextMonth,
    goToCurrentMonth,
    refetch: () => Promise.all([listQuery.refetch(), summaryQuery.refetch()]),
  };
}
