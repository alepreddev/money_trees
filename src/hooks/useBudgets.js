import { useState, useMemo } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys } from '@/lib/queryClient';
import { DEFAULT_CURRENCY, normalizeCurrency, roundMoney } from '@/lib/currency';
import { getMonthDateRange } from '@/lib/date';
import { getOrderedCurrencies } from '@/lib/finance';

const EMPTY_BUDGETS = [];
const EMPTY_MAP = {};

/**
 * useBudgets — Hook reactivo (TanStack Query) para presupuestos mensuales multimoneda
 * e ingresos reales del mismo periodo (para el Asistente 50/30/20).
 */
export function useBudgets() {
  const { user, preferredCurrency } = useAuth();
  const queryClient = useQueryClient();

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const query = useQuery({
    queryKey: queryKeys.budgetsPeriod(user?.id, year, month),
    enabled: Boolean(user?.id),
    staleTime: 60 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { startDate, endDate } = getMonthDateRange(year, month);

      const [budgetsRes, txRes, incomeSummaryRes] = await Promise.all([
        supabase
          .from('budgets')
          .select(`
            id,
            category_id,
            amount_limit,
            currency,
            month,
            year,
            categories (
              id,
              name,
              icon,
              color,
              type
            )
          `)
          .eq('user_id', user.id)
          .eq('month', month)
          .eq('year', year),

        supabase
          .from('transactions')
          .select('category_id, amount, account:accounts!account_id ( currency )')
          .eq('user_id', user.id)
          .eq('type', 'expense')
          .gte('transaction_date', startDate)
          .lte('transaction_date', endDate),

        supabase.rpc('get_transactions_summary', {
          p_start_date: startDate,
          p_end_date: endDate,
          p_account_id: null,
          p_type: 'income',
        }),
      ]);

      if (budgetsRes.error) throw budgetsRes.error;
      if (txRes.error) throw txRes.error;
      if (incomeSummaryRes.error) throw incomeSummaryRes.error;

      // Agrupar gastos estrictamente por (category_id, currency)
      const spentMap = {};
      (txRes.data || []).forEach((tx) => {
        if (tx.category_id) {
          const cur = normalizeCurrency(tx.account?.currency, preferredCurrency);
          const key = `${tx.category_id}::${cur}`;
          spentMap[key] = roundMoney((spentMap[key] || 0) + Number(tx.amount));
        }
      });

      // Ingresos reales del mismo mes/año agrupados por moneda
      const incomeByCurrency = {};
      (incomeSummaryRes.data || []).forEach((row) => {
        const cur = normalizeCurrency(row.currency, preferredCurrency);
        incomeByCurrency[cur] = roundMoney(row.total_income);
      });

      return {
        budgets: budgetsRes.data || [],
        spentMap,
        incomeByCurrency,
      };
    },
  });

  const rawBudgets = query.data?.budgets ?? EMPTY_BUDGETS;
  const spentMap = query.data?.spentMap ?? EMPTY_MAP;
  const incomeByCurrency = query.data?.incomeByCurrency ?? EMPTY_MAP;

  // Lista de presupuestos con cálculo de gasto y porcentaje en su misma moneda
  const enrichedBudgets = useMemo(() => {
    return rawBudgets.map((b) => {
      const currency = normalizeCurrency(b.currency, preferredCurrency);
      const spent = spentMap[`${b.category_id}::${currency}`] || 0;
      const limit = roundMoney(b.amount_limit);
      const percentage = limit > 0 ? (spent / limit) * 100 : 0;
      return {
        ...b,
        currency,
        spent,
        percentage,
      };
    });
  }, [rawBudgets, spentMap, preferredCurrency]);

  const currencies = useMemo(
    () =>
      getOrderedCurrencies(
        [...enrichedBudgets.map((b) => b.currency), ...Object.keys(incomeByCurrency)],
        preferredCurrency
      ),
    [enrichedBudgets, incomeByCurrency, preferredCurrency]
  );

  const totalsByCurrency = useMemo(() => {
    const map = {};
    for (const b of enrichedBudgets) {
      const cur = b.currency;
      if (!map[cur]) {
        map[cur] = { currency: cur, totalLimit: 0, totalSpentInBudgets: 0, percentage: 0 };
      }
      map[cur].totalLimit = roundMoney(map[cur].totalLimit + Number(b.amount_limit));
      map[cur].totalSpentInBudgets = roundMoney(map[cur].totalSpentInBudgets + b.spent);
    }
    Object.values(map).forEach((entry) => {
      entry.percentage = entry.totalLimit > 0 ? (entry.totalSpentInBudgets / entry.totalLimit) * 100 : 0;
    });
    return map;
  }, [enrichedBudgets]);

  const totals = useMemo(() => {
    const primary = currencies[0] || preferredCurrency || DEFAULT_CURRENCY;
    return (
      totalsByCurrency[primary] || {
        currency: primary,
        totalLimit: 0,
        totalSpentInBudgets: 0,
        percentage: 0,
      }
    );
  }, [totalsByCurrency, currencies, preferredCurrency]);

  async function invalidateRelated() {
    if (!user?.id) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.budgetsAll(user.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(user.id) }),
    ]);
  }

  async function upsertBudget({ category_id, amount_limit, currency = preferredCurrency || DEFAULT_CURRENCY }) {
    if (!user) return { error: { message: 'No autenticado' } };

    const normalizedCurrency = normalizeCurrency(currency, preferredCurrency);

    const { data, error } = await supabase
      .from('budgets')
      .upsert(
        {
          user_id: user.id,
          category_id,
          amount_limit: roundMoney(amount_limit),
          currency: normalizedCurrency,
          month,
          year,
        },
        { onConflict: 'user_id, category_id, month, year, currency' }
      )
      .select()
      .single();

    if (!error) {
      await invalidateRelated();
    }
    return { data, error };
  }

  async function deleteBudget(id) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { error } = await supabase
      .from('budgets')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (!error) {
      await invalidateRelated();
    }
    return { error };
  }

  function goToPreviousMonth() {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function goToNextMonth() {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  }

  function goToCurrentMonth() {
    const n = new Date();
    setMonth(n.getMonth() + 1);
    setYear(n.getFullYear());
  }

  return {
    month,
    year,
    budgets: enrichedBudgets,
    currencies,
    totals,
    totalsByCurrency,
    incomeByCurrency,
    spentMap,
    loading: query.isPending,
    error: query.error?.message || null,
    upsertBudget,
    deleteBudget,
    goToPreviousMonth,
    goToNextMonth,
    goToCurrentMonth,
    refetch: query.refetch,
  };
}
