import { QueryClient } from '@tanstack/react-query';

/**
 * queryClient — Instancia global de TanStack Query para Money Trees.
 *
 * Centraliza caché reactiva, deduplicación automática y sincronización entre
 * todos los componentes montados sin peticiones redundantes a Supabase.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000, // 2 minutos por defecto
      gcTime: 10 * 60 * 1000,   // 10 minutos en memoria
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

/**
 * Fábrica centralizada de Query Keys para invalidaciones exactas y sin typos.
 */
export const queryKeys = {
  accounts: (userId) => ['accounts', userId],
  categories: (userId) => ['categories', userId],
  transactionsAll: (userId) => ['transactions', userId],
  transactionsList: (userId, filters, limit) => [
    'transactions',
    userId,
    'list',
    filters.year,
    filters.month,
    filters.accountId || 'all',
    filters.type || 'all',
    limit,
  ],
  transactionsSummary: (userId, filters) => [
    'transactions',
    userId,
    'summary',
    filters.year,
    filters.month,
    filters.accountId || 'all',
    filters.type || 'all',
  ],
  budgetsAll: (userId) => ['budgets', userId],
  budgetsPeriod: (userId, year, month) => ['budgets', userId, year, month],
  savingGoals: (userId) => ['saving_goals', userId],
  dashboard: (userId) => ['dashboard', userId],
};

/**
 * Limpia completamente la caché de servidor (al cerrar sesión o expirar token).
 */
export function clearQueryCache() {
  queryClient.clear();
}
