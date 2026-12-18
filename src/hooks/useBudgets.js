import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_CURRENCY, normalizeCurrency, roundMoney } from '@/lib/currency';
import { getMonthDateRange } from '@/lib/date';
import { getOrderedCurrencies } from '@/lib/finance';

/**
 * useBudgets — Hook para gestionar techos de gasto mensuales por categoría y moneda.
 */
export function useBudgets() {
  const { user, preferredCurrency } = useAuth();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const [budgets, setBudgets] = useState([]);
  const [spentMap, setSpentMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchBudgetsAndSpending = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    try {
      const { startDate, endDate } = getMonthDateRange(year, month);

      const [budgetsRes, txRes] = await Promise.all([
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
      ]);

      if (budgetsRes.error) throw budgetsRes.error;
      if (txRes.error) throw txRes.error;

      // Agrupar gastos estrictamente por (category_id, currency)
      const spending = {};
      (txRes.data || []).forEach((tx) => {
        if (tx.category_id) {
          const cur = normalizeCurrency(tx.account?.currency, preferredCurrency);
          const key = `${tx.category_id}::${cur}`;
          spending[key] = roundMoney((spending[key] || 0) + Number(tx.amount));
        }
      });

      setBudgets(budgetsRes.data || []);
      setSpentMap(spending);
    } catch (err) {
      console.error('Error fetching budgets:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user, month, year, preferredCurrency]);

  useEffect(() => {
    fetchBudgetsAndSpending();
  }, [fetchBudgetsAndSpending]);

  // Lista de presupuestos con cálculo de gasto y porcentaje en su misma moneda
  const enrichedBudgets = useMemo(() => {
    return budgets.map((b) => {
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
  }, [budgets, spentMap, preferredCurrency]);

  const currencies = useMemo(
    () => getOrderedCurrencies(enrichedBudgets.map((b) => b.currency), preferredCurrency),
    [enrichedBudgets, preferredCurrency]
  );

  // Totales globales agrupados estrictamente por moneda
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

  // Compatibilidad: totales de la moneda prioritaria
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

  // Crear o actualizar un presupuesto para el mes actual en una moneda dada
  async function upsertBudget({ category_id, amount_limit, currency = preferredCurrency || DEFAULT_CURRENCY }) {
    if (!user) return { error: { message: 'No autenticado' } };

    const normalizedCurrency = normalizeCurrency(currency, preferredCurrency);

    const { data, error: upsertErr } = await supabase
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

    if (!upsertErr) {
      await fetchBudgetsAndSpending();
    }
    return { data, error: upsertErr };
  }

  async function deleteBudget(id) {
    if (!user) return { error: { message: 'No autenticado' } };

    const { error: delErr } = await supabase
      .from('budgets')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (!delErr) {
      setBudgets((prev) => prev.filter((b) => b.id !== id));
    }
    return { error: delErr };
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
    spentMap,
    loading,
    error,
    upsertBudget,
    deleteBudget,
    goToPreviousMonth,
    goToNextMonth,
    goToCurrentMonth,
    refetch: fetchBudgetsAndSpending,
  };
}
