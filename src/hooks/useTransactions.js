import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { fetchWithCache, invalidateCache } from '@/lib/cache';
import { DEFAULT_CURRENCY, normalizeCurrency, roundMoney } from '@/lib/currency';
import { getLocalDateISO, getMonthDateRange } from '@/lib/date';
import { getOrderedCurrencies } from '@/lib/finance';

const TX_SELECT = `
  *,
  account:accounts!account_id ( id, name, icon, color, currency ),
  to_account:accounts!to_account_id ( id, name, icon, color, currency ),
  category:categories!category_id ( id, name, icon, color, type )
`;

/**
 * Comprueba si una transacción cumple los filtros activos actualmente en pantalla.
 */
function matchesActiveFilters(tx, filters) {
  if (!tx) return false;

  if (tx.transaction_date) {
    const [txYear, txMonth] = tx.transaction_date.split('-').map(Number);
    if (txYear !== filters.year || txMonth !== filters.month) {
      return false;
    }
  }

  if (filters.type && tx.type !== filters.type) {
    return false;
  }

  if (
    filters.accountId &&
    tx.account_id !== filters.accountId &&
    tx.to_account_id !== filters.accountId
  ) {
    return false;
  }

  return true;
}

/**
 * useTransactions — Hook del motor de flujo de caja con paginación y resumen exacto multimoneda.
 */
export function useTransactions() {
  const { user, preferredCurrency } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [summaryRows, setSummaryRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Paginación incremental
  const [limit, setLimit] = useState(50);
  const [hasMore, setHasMore] = useState(false);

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

  // --- Fetch transacciones paginadas + resumen exacto por RPC ---
  const fetchTransactions = useCallback(async (force = false) => {
    if (!user) return;

    setLoading(true);
    setError(null);

    const { startDate, endDate } = getMonthDateRange(filters.year, filters.month);

    const listCacheKey = `transactions_${user.id}_${filters.year}_${filters.month}_${filters.accountId || 'all'}_${filters.type || 'all'}_${limit}`;
    const summaryCacheKey = `transactions_summary_${user.id}_${filters.year}_${filters.month}_${filters.accountId || 'all'}_${filters.type || 'all'}`;

    try {
      const [listData, rpcSummary] = await Promise.all([
        fetchWithCache(listCacheKey, async () => {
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

          const { data: resData, error: fetchError } = await query;
          if (fetchError) throw fetchError;
          return resData || [];
        }, 60000, force),

        fetchWithCache(summaryCacheKey, async () => {
          const { data: sumData, error: sumError } = await supabase.rpc('get_transactions_summary', {
            p_start_date: startDate,
            p_end_date: endDate,
            p_account_id: filters.accountId,
            p_type: filters.type,
          });
          if (sumError) throw sumError;
          return sumData || [];
        }, 60000, force),
      ]);

      if (listData.length > limit) {
        setHasMore(true);
        setTransactions(listData.slice(0, limit));
      } else {
        setHasMore(false);
        setTransactions(listData);
      }

      setSummaryRows(rpcSummary);
    } catch (err) {
      setError(err.message || 'Error al obtener transacciones');
    } finally {
      setLoading(false);
    }
  }, [user, filters, limit]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // --- Resumen exacto del periodo agrupado por moneda ---
  const summaryByCurrency = useMemo(() => {
    const map = {};
    for (const row of summaryRows) {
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
  }, [summaryRows, preferredCurrency]);

  const summaryCurrencies = useMemo(
    () => getOrderedCurrencies(Object.keys(summaryByCurrency), preferredCurrency),
    [summaryByCurrency, preferredCurrency]
  );

  // Compatibilidad: resumen de la moneda prioritaria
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

  // --- Crear transacción ---
  async function createTransaction({ type, amount, account_id, to_account_id, category_id, description, transaction_date }) {
    setError(null);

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

    const { data, error: insertError } = await supabase
      .from('transactions')
      .insert(payload)
      .select(TX_SELECT)
      .single();

    if (insertError) {
      setError(insertError.message);
      return { data: null, error: insertError };
    }

    // Invalidar cachés relacionadas al cambiar flujo y saldos
    invalidateCache('transactions_');
    invalidateCache('dashboard_');
    invalidateCache('accounts_');
    invalidateCache('budgets_');

    // Solo agregar a la lista visible si coincide con los filtros activos
    if (matchesActiveFilters(data, filters)) {
      setTransactions((prev) => [data, ...prev]);
    }

    // Refrescar resumen exacto desde DB
    await fetchTransactions(true);
    return { data, error: null };
  }

  // --- Eliminar transacción ---
  async function deleteTransaction(id) {
    setError(null);

    const { error: deleteError } = await supabase
      .from('transactions')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (deleteError) {
      setError(deleteError.message);
      return { error: deleteError };
    }

    invalidateCache('transactions_');
    invalidateCache('dashboard_');
    invalidateCache('accounts_');
    invalidateCache('budgets_');

    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    await fetchTransactions(true);
    return { error: null };
  }

  // --- Cargar más registros ---
  function loadMore() {
    if (hasMore && !loading) {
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
    loading,
    error,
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
    refetch: () => fetchTransactions(true),
  };
}
