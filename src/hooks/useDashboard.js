import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_CURRENCY, normalizeCurrency, roundMoney } from '@/lib/currency';
import { MONTH_SHORT_NAMES } from '@/lib/date';
import { calculateTotalsByCurrency, emptyAccountTotals, getOrderedCurrencies } from '@/lib/finance';

function buildEmptyCurrencyMetrics(currency, currentMonth, currentYear, now) {
  const monthlyTrend = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthlyTrend.push({
      month: d.getMonth() + 1,
      monthName: MONTH_SHORT_NAMES[d.getMonth()],
      year: d.getFullYear(),
      income: 0,
      expense: 0,
    });
  }

  return {
    currency,
    netWorth: emptyAccountTotals(currency),
    monthSummary: {
      totalIncome: 0,
      totalExpense: 0,
      netCashFlow: 0,
      month: currentMonth,
      year: currentYear,
    },
    expensesByCategory: [],
    monthlyTrend,
    topAccounts: [],
    budgetHealth: { totalLimit: 0, totalSpent: 0, percentage: 0, overBudgetCount: 0 },
  };
}

/**
 * useDashboard — Hook central multimoneda para la vista principal del Dashboard.
 *
 * Agrupa métricas financieras estrictamente por moneda (`byCurrency`) sin mezclar divisas 1:1.
 * Unifica las transacciones del mes actual y tendencia de 6 meses en una sola consulta (5 queries totales).
 */
export function useDashboard() {
  const { user, preferredCurrency } = useAuth();
  const [data, setData] = useState({
    currencies: [preferredCurrency || DEFAULT_CURRENCY],
    byCurrency: {},
    recentTransactions: [],
    savingGoalsProgress: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const currentMonthKey = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

    // Rango últimos 6 meses (incluye el mes actual)
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const startDateTrend = `${sixMonthsAgo.getFullYear()}-${String(sixMonthsAgo.getMonth() + 1).padStart(2, '0')}-01`;

    try {
      const [
        accountsRes,
        trendTxRes,
        recentTxRes,
        goalsRes,
        budgetsRes,
      ] = await Promise.all([
        // 1. Cuentas
        supabase.from('accounts').select('*').eq('user_id', user.id),

        // 2. Transacciones de últimos 6 meses (incluye el mes actual, con cuenta/moneda y categoría)
        supabase
          .from('transactions')
          .select(`
            id,
            amount,
            type,
            category_id,
            transaction_date,
            account:accounts!account_id ( currency ),
            category:categories!category_id ( id, name, icon, color )
          `)
          .eq('user_id', user.id)
          .gte('transaction_date', startDateTrend),

        // 3. Últimas 5 transacciones (con moneda de origen y destino)
        supabase
          .from('transactions')
          .select(`
            *,
            account:accounts!account_id ( id, name, icon, color, currency ),
            to_account:accounts!to_account_id ( id, name, icon, color, currency ),
            category:categories!category_id ( id, name, icon, color, type )
          `)
          .eq('user_id', user.id)
          .order('transaction_date', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(5),

        // 4. Metas de ahorro
        supabase
          .from('saving_goals')
          .select('*')
          .eq('user_id', user.id)
          .order('is_emergency_fund', { ascending: false })
          .order('created_at', { ascending: false }),

        // 5. Presupuestos del mes actual
        supabase
          .from('budgets')
          .select('*')
          .eq('user_id', user.id)
          .eq('month', currentMonth)
          .eq('year', currentYear),
      ]);

      if (accountsRes.error) throw accountsRes.error;
      if (trendTxRes.error) throw trendTxRes.error;
      if (recentTxRes.error) throw recentTxRes.error;
      if (goalsRes.error) throw goalsRes.error;
      if (budgetsRes.error) throw budgetsRes.error;

      const accounts = accountsRes.data || [];
      const trendTx = trendTxRes.data || [];
      const recentTx = recentTxRes.data || [];
      const goals = goalsRes.data || [];
      const budgets = budgetsRes.data || [];

      const rawCurrencies = [
        ...accounts.map((a) => a.currency),
        ...trendTx.map((t) => t.account?.currency),
        ...budgets.map((b) => b.currency),
      ];
      const currencies = getOrderedCurrencies(rawCurrencies, preferredCurrency);

      const totalsByCurrency = calculateTotalsByCurrency(accounts);
      const byCurrency = {};

      for (const cur of currencies) {
        // --- 1. Net Worth y Top Accounts en esta moneda ---
        const curAccounts = accounts.filter(
          (a) => normalizeCurrency(a.currency, preferredCurrency) === cur
        );
        const topAccounts = [...curAccounts]
          .sort((a, b) => Number(b.balance) - Number(a.balance))
          .slice(0, 5);

        // --- 2 y 3. Resumen del mes, gastos por categoría y evolución 6 meses ---
        const trendMap = {};
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          trendMap[key] = {
            month: d.getMonth() + 1,
            monthName: MONTH_SHORT_NAMES[d.getMonth()],
            year: d.getFullYear(),
            income: 0,
            expense: 0,
          };
        }

        let totalIncome = 0;
        let totalExpense = 0;
        const catSpentMap = {};
        const budgetSpentMap = {};

        for (const tx of trendTx) {
          const txCur = normalizeCurrency(tx.account?.currency, preferredCurrency);
          if (txCur !== cur || !tx.transaction_date) continue;

          const amt = roundMoney(tx.amount);
          const monthKey = tx.transaction_date.substring(0, 7);

          if (trendMap[monthKey]) {
            if (tx.type === 'income') {
              trendMap[monthKey].income = roundMoney(trendMap[monthKey].income + amt);
            } else if (tx.type === 'expense') {
              trendMap[monthKey].expense = roundMoney(trendMap[monthKey].expense + amt);
            }
          }

          if (monthKey === currentMonthKey) {
            if (tx.type === 'income') {
              totalIncome = roundMoney(totalIncome + amt);
            } else if (tx.type === 'expense') {
              totalExpense = roundMoney(totalExpense + amt);

              const catId = tx.category_id || 'unassigned';
              if (!catSpentMap[catId]) {
                catSpentMap[catId] = {
                  name: tx.category?.name || 'Sin Categoría',
                  icon: tx.category?.icon || '📦',
                  color: tx.category?.color || '#9CA3AF',
                  total: 0,
                };
              }
              catSpentMap[catId].total = roundMoney(catSpentMap[catId].total + amt);

              if (tx.category_id) {
                budgetSpentMap[tx.category_id] = roundMoney(
                  (budgetSpentMap[tx.category_id] || 0) + amt
                );
              }
            }
          }
        }

        const expensesByCategory = Object.values(catSpentMap)
          .map((item) => ({
            ...item,
            percentage: totalExpense > 0 ? (item.total / totalExpense) * 100 : 0,
          }))
          .sort((a, b) => b.total - a.total);

        const monthlyTrend = Object.values(trendMap);

        // --- 4. Salud Presupuestaria en esta moneda ---
        const curBudgets = budgets.filter(
          (b) => normalizeCurrency(b.currency, preferredCurrency) === cur
        );
        let totalLimit = 0;
        let totalSpentInBudgets = 0;
        let overBudgetCount = 0;

        for (const b of curBudgets) {
          const limit = roundMoney(b.amount_limit);
          const spent = budgetSpentMap[b.category_id] || 0;
          totalLimit = roundMoney(totalLimit + limit);
          totalSpentInBudgets = roundMoney(totalSpentInBudgets + spent);
          if (spent > limit && limit > 0) {
            overBudgetCount++;
          }
        }

        byCurrency[cur] = {
          currency: cur,
          netWorth: totalsByCurrency[cur] || emptyAccountTotals(cur),
          monthSummary: {
            totalIncome,
            totalExpense,
            netCashFlow: roundMoney(totalIncome - totalExpense),
            month: currentMonth,
            year: currentYear,
          },
          expensesByCategory,
          monthlyTrend,
          topAccounts,
          budgetHealth: {
            totalLimit,
            totalSpent: totalSpentInBudgets,
            percentage: totalLimit > 0 ? (totalSpentInBudgets / totalLimit) * 100 : 0,
            overBudgetCount,
          },
        };
      }

      // --- Metas de ahorro (cada una con su propia moneda) ---
      const savingGoalsProgress = goals.map((g) => {
        const current = roundMoney(g.current_amount);
        const target = roundMoney(g.target_amount);
        return {
          ...g,
          currency: normalizeCurrency(g.currency, preferredCurrency),
          percentage: target > 0 ? Math.min((current / target) * 100, 100) : 0,
        };
      });

      setData({
        currencies,
        byCurrency,
        recentTransactions: recentTx,
        savingGoalsProgress,
      });
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user, preferredCurrency]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const getMetricsForCurrency = useCallback(
    (currency) => {
      const normalized = normalizeCurrency(currency, data.currencies[0] || preferredCurrency);
      if (data.byCurrency[normalized]) {
        return data.byCurrency[normalized];
      }
      const now = new Date();
      return buildEmptyCurrencyMetrics(normalized, now.getMonth() + 1, now.getFullYear(), now);
    },
    [data.byCurrency, data.currencies, preferredCurrency]
  );

  return {
    currencies: data.currencies,
    byCurrency: data.byCurrency,
    getMetricsForCurrency,
    recentTransactions: data.recentTransactions,
    savingGoalsProgress: data.savingGoalsProgress,
    loading,
    error,
    refetch: fetchDashboardData,
  };
}
