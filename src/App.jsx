import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { Loader2 } from 'lucide-react';
import { queryClient } from '@/lib/queryClient';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import PublicRoute from '@/components/PublicRoute';
import AppLayout from '@/layouts/AppLayout';

// Code Splitting por ruta
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const AccountsPage = lazy(() => import('@/pages/AccountsPage'));
const CategoriesPage = lazy(() => import('@/pages/CategoriesPage'));
const TransactionsPage = lazy(() => import('@/pages/TransactionsPage'));
const NewTransactionPage = lazy(() => import('@/pages/NewTransactionPage'));
const BudgetsPage = lazy(() => import('@/pages/BudgetsPage'));

function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground">
      <Loader2 className="size-5 animate-spin" />
    </div>
  );
}

function ThemedToaster() {
  const { resolvedMode } = useTheme();
  return (
    <Toaster
      theme={resolvedMode}
      position="top-center"
      closeButton
      toastOptions={{
        classNames: {
          toast: 'font-sans border border-border bg-popover text-popover-foreground shadow-lg rounded-xl text-xs',
          title: 'font-medium',
          description: 'text-muted-foreground',
        },
      }}
    />
  );
}

/**
 * App — Componente raíz con TanStack Query, Code Splitting y Radix UI / Sonner.
 */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeProvider>
          <AuthProvider>
            <ThemedToaster />
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* --- Rutas públicas (solo sin sesión) --- */}
                <Route element={<PublicRoute />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                </Route>

                {/* --- Rutas protegidas (requieren sesión) --- */}
                <Route element={<ProtectedRoute />}>
                  <Route element={<AppLayout />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/accounts" element={<AccountsPage />} />
                    <Route path="/categories" element={<CategoriesPage />} />
                    <Route path="/transactions" element={<TransactionsPage />} />
                    <Route path="/transactions/new" element={<NewTransactionPage />} />
                    <Route path="/budgets" element={<BudgetsPage />} />
                  </Route>
                </Route>

                {/* --- Fallback --- */}
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
