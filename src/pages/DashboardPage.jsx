import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Loader2,
  Plus,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useDashboard } from '@/hooks/useDashboard';
import { useTransactions } from '@/hooks/useTransactions';
import TransactionForm from '@/components/TransactionForm';
import Modal from '@/components/Modal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { EntityIcon } from '@/components/ui/entity-icon';
import { Toast } from '@/lib/toast';
import { DEFAULT_CURRENCY, formatCurrency, normalizeCurrency } from '@/lib/currency';
import { formatShortDate, getMonthName } from '@/lib/date';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

function formatSpanishToday() {
  const raw = new Date().toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/**
 * DashboardPage — Vista ejecutiva minimalista (sin redundancias).
 * Jerarquía clara: Balance Hero + Ingresos/Gastos del mes, Últimos Movimientos,
 * Cuentas activas, Distribución de gastos y Tendencia de 6 meses.
 */
export default function DashboardPage() {
  const { profile, preferredCurrency } = useAuth();
  const {
    currencies,
    getMetricsForCurrency,
    recentTransactions,
    savingGoalsProgress,
    loading,
  } = useDashboard();
  const { createTransaction } = useTransactions({ enabled: false });

  const [selectedCurrency, setSelectedCurrency] = useState(null);
  const [showNewTxModal, setShowNewTxModal] = useState(false);
  const [txLoading, setTxLoading] = useState(false);
  const [txError, setTxError] = useState(null);

  const isMultiCurrency = currencies.length > 1;
  const activeCurrency =
    selectedCurrency && currencies.includes(selectedCurrency)
      ? selectedCurrency
      : currencies[0] || preferredCurrency || DEFAULT_CURRENCY;

  const {
    netWorth,
    monthSummary,
    expensesByCategory,
    monthlyTrend,
    topAccounts,
    budgetHealth,
  } = useMemo(
    () => getMetricsForCurrency(activeCurrency),
    [getMetricsForCurrency, activeCurrency]
  );

  const fmt = (val, cur = activeCurrency) =>
    formatCurrency(val, cur, { showCode: isMultiCurrency });

  const hasTrendData = useMemo(
    () => monthlyTrend.some((m) => m.income > 0 || m.expense > 0),
    [monthlyTrend]
  );

  const maxTrendAmount = useMemo(() => {
    let max = 0;
    monthlyTrend.forEach((t) => {
      if (t.income > max) max = t.income;
      if (t.expense > max) max = t.expense;
    });
    return max > 0 ? max : 1;
  }, [monthlyTrend]);

  const currentMonthLabel = getMonthName(monthSummary.month);
  const hasBudgets = budgetHealth.totalLimit > 0;
  const hasGoals = savingGoalsProgress.length > 0;

  async function handleQuickCreate(data) {
    setTxLoading(true);
    setTxError(null);

    const { error } = await createTransaction(data);
    if (error) {
      const msg = getFriendlyErrorMessage(error, 'No se pudo registrar el movimiento.');
      setTxError(msg);
      Toast.show(msg, { status: 'error' });
      setTxLoading(false);
      return { error };
    }

    setTxLoading(false);
    setShowNewTxModal(false);
    Toast.show('Movimiento registrado con éxito', { status: 'success' });
    return { error: null };
  }

  return (
    <div className="space-y-6">
      {/* Header limpio con acción rápida */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Hola, {profile?.full_name || 'Usuario'}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">{formatSpanishToday()}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isMultiCurrency && (
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1">
              {currencies.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setSelectedCurrency(cur)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-all cursor-pointer',
                    activeCurrency === cur
                      ? 'bg-background text-foreground shadow-xs font-semibold dark:bg-zinc-900'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {cur}
                </button>
              ))}
            </div>
          )}

          <Button
            size="sm"
            onClick={() => {
              setTxError(null);
              setShowNewTxModal(true);
            }}
          >
            <Plus className="size-4" />
            <span>Nuevo movimiento</span>
          </Button>
        </div>
      </header>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-24 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>Cargando resumen...</span>
        </div>
      ) : (
        <>
          {/* Fila 1: Hero Balance + Ingresos y Gastos del mes */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Hero Balance */}
            <Card className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Balance total
                </span>
                <Badge variant="outline">{activeCurrency}</Badge>
              </div>

              <div className="space-y-2">
                <p
                  className={cn(
                    'text-3xl sm:text-4xl font-bold tracking-tight tabular-nums',
                    netWorth.netWorth >= 0 ? 'text-foreground' : 'text-expense'
                  )}
                >
                  {fmt(netWorth.netWorth)}
                </p>

                <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                  <span>
                    Activos <strong className="font-medium text-foreground">{fmt(netWorth.assets)}</strong>
                  </span>
                  {netWorth.debts > 0 && (
                    <>
                      <span>·</span>
                      <span>
                        Deudas <strong className="font-medium text-expense">{fmt(netWorth.debts)}</strong>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </Card>

            {/* Ingresos y Gastos del mes */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card className="p-6 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    Ingresos · {currentMonthLabel}
                  </span>
                  <div className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/50 text-foreground">
                    <ArrowUpRight className="size-4" strokeWidth={1.75} />
                  </div>
                </div>
                <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-income">
                  {fmt(monthSummary.totalIncome)}
                </p>
              </Card>

              <Card className="p-6 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    Gastos · {currentMonthLabel}
                  </span>
                  <div className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/50 text-foreground">
                    <ArrowDownLeft className="size-4" strokeWidth={1.75} />
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-expense">
                    {fmt(monthSummary.totalExpense)}
                  </p>
                  {monthSummary.netCashFlow !== 0 && (
                    <span
                      className={cn(
                        'text-xs font-medium tabular-nums',
                        monthSummary.netCashFlow > 0 ? 'text-income' : 'text-expense'
                      )}
                    >
                      Neto {monthSummary.netCashFlow > 0 ? '+' : ''}
                      {fmt(monthSummary.netCashFlow)}
                    </span>
                  )}
                </div>
              </Card>
            </div>
          </section>

          {/* Fila 2: Workspace principal asimétrico (Actividad + Cuentas/Analítica) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Columna izquierda: Movimientos + Gastos por categoría */}
            <div className="lg:col-span-7 space-y-4">
              {/* Últimos Movimientos */}
              <Card className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-foreground">Movimientos recientes</h2>
                  <Link
                    to="/transactions"
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <span>Ver todos</span>
                    <ArrowRight className="size-3" />
                  </Link>
                </div>

                {recentTransactions.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center space-y-2">
                    <ReceiptText className="size-5 text-muted-foreground" strokeWidth={1.75} />
                    <p className="text-xs text-muted-foreground">
                      Aún no has registrado movimientos.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border/70">
                    {recentTransactions.map((tx) => {
                      const txCur = normalizeCurrency(tx.account?.currency, preferredCurrency);
                      return (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted/50 text-foreground shrink-0">
                              <EntityIcon
                                name={tx.type === 'transfer' ? 'arrow-left-right' : tx.category?.icon}
                                fallback="banknote"
                                className="size-4"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                {tx.description ||
                                  (tx.type === 'transfer'
                                    ? 'Transferencia'
                                    : tx.category?.name || 'Movimiento')}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {tx.type === 'transfer'
                                  ? `${tx.account?.name || 'Origen'} → ${tx.to_account?.name || 'Destino'}`
                                  : tx.account?.name || 'Cuenta'}
                                {' · '}
                                {formatShortDate(tx.transaction_date)}
                              </p>
                            </div>
                          </div>
                          <span
                            className={cn(
                              'text-sm font-semibold tabular-nums shrink-0',
                              tx.type === 'income' && 'text-income',
                              tx.type === 'expense' && 'text-foreground',
                              tx.type === 'transfer' && 'text-muted-foreground'
                            )}
                          >
                            {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                            {formatCurrency(tx.amount, txCur, { showCode: isMultiCurrency })}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Gastos por categoría (solo cuando hay gastos, o estado compacto) */}
              <Card className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-foreground">
                    Gastos por categoría
                  </h2>
                  <span className="text-xs text-muted-foreground">{currentMonthLabel}</span>
                </div>

                {expensesByCategory.length === 0 ? (
                  <p className="py-4 text-xs text-muted-foreground">
                    Sin gastos registrados en {currentMonthLabel.toLowerCase()}.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {expensesByCategory.slice(0, 5).map((cat, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <EntityIcon
                              name={cat.icon}
                              fallback="tag"
                              className="size-3.5 text-muted-foreground"
                            />
                            <span className="truncate font-medium text-foreground">
                              {cat.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 tabular-nums">
                            <span className="font-semibold text-foreground">
                              {fmt(cat.total)}
                            </span>
                            <span className="w-8 text-right text-muted-foreground">
                              {Math.round(cat.percentage)}%
                            </span>
                          </div>
                        </div>
                        <Progress
                          value={cat.percentage}
                          className="h-1.5"
                          indicatorClassName="bg-foreground"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            {/* Columna derecha: Cuentas + Tendencia + Presupuestos/Metas (si existen) */}
            <div className="lg:col-span-5 space-y-4">
              {/* Cuentas activas */}
              <Card className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-foreground">Cuentas</h2>
                  <Link
                    to="/accounts"
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <span>Ver todas</span>
                    <ArrowRight className="size-3" />
                  </Link>
                </div>

                {topAccounts.length === 0 ? (
                  <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                    <Wallet className="size-4" />
                    <span>No hay cuentas activas.</span>
                  </div>
                ) : (
                  <div className="divide-y divide-border/70">
                    {topAccounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/50 text-foreground shrink-0">
                            <EntityIcon name={acc.icon} fallback="wallet" className="size-4" />
                          </div>
                          <span className="truncate text-sm font-medium text-foreground">
                            {acc.name}
                          </span>
                        </div>
                        <span
                          className={cn(
                            'text-sm font-semibold tabular-nums shrink-0',
                            Number(acc.balance) < 0 ? 'text-expense' : 'text-foreground'
                          )}
                        >
                          {fmt(acc.balance, normalizeCurrency(acc.currency, activeCurrency))}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Tendencia 6 meses */}
              <Card className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-foreground">Últimos 6 meses</h2>
                  {hasTrendData && (
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-foreground" />
                        Ingresos
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-muted-foreground/40" />
                        Gastos
                      </span>
                    </div>
                  )}
                </div>

                {!hasTrendData ? (
                  <div className="flex items-center gap-2.5 py-4 text-xs text-muted-foreground">
                    <BarChart3 className="size-4 shrink-0" />
                    <span>La evolución mensual aparecerá al registrar tus movimientos.</span>
                  </div>
                ) : (
                  <div className="flex items-end gap-2.5 h-32 pt-2">
                    {monthlyTrend.map((m, idx) => {
                      const incHeight = m.income > 0 ? Math.max((m.income / maxTrendAmount) * 100, 6) : 0;
                      const expHeight = m.expense > 0 ? Math.max((m.expense / maxTrendAmount) * 100, 6) : 0;
                      return (
                        <div
                          key={idx}
                          className="flex flex-1 flex-col items-center gap-2 h-full justify-end"
                        >
                          <div
                            className="flex flex-1 w-full items-end gap-1 border-b border-border/60 pb-1"
                            title={`${m.monthName}: Ingresos ${fmt(m.income)} · Gastos ${fmt(m.expense)}`}
                          >
                            <div
                              className="flex-1 rounded-t-sm bg-foreground transition-all duration-300"
                              style={{ height: `${incHeight}%` }}
                            />
                            <div
                              className="flex-1 rounded-t-sm bg-muted-foreground/35 transition-all duration-300"
                              style={{ height: `${expHeight}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-medium text-muted-foreground">
                            {m.monthName}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Presupuestos y Metas: solo visible cuando el usuario tiene alguno configurado */}
              {(hasBudgets || hasGoals) && (
                <Card className="p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-foreground">
                      {hasBudgets && hasGoals
                        ? 'Presupuestos y metas'
                        : hasBudgets
                          ? 'Presupuesto del mes'
                          : 'Metas de ahorro'}
                    </h2>
                    <Link
                      to="/budgets"
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <span>Gestionar</span>
                      <ArrowRight className="size-3" />
                    </Link>
                  </div>

                  {hasBudgets && (
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-muted-foreground">Ejecutado</span>
                        <span className="font-semibold tabular-nums text-foreground">
                          {fmt(budgetHealth.totalSpent)} / {fmt(budgetHealth.totalLimit)}
                        </span>
                      </div>
                      <Progress
                        value={Math.min(budgetHealth.percentage, 100)}
                        className="h-1.5"
                        indicatorClassName={cn(
                          budgetHealth.percentage > 100
                            ? 'bg-expense'
                            : budgetHealth.percentage > 85
                              ? 'bg-warning'
                              : 'bg-foreground'
                        )}
                      />
                      {budgetHealth.overBudgetCount > 0 && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-expense">
                          <AlertTriangle className="size-3" />
                          <span>{budgetHealth.overBudgetCount} categoría(s) excedidas</span>
                        </p>
                      )}
                    </div>
                  )}

                  {hasGoals && (
                    <div className={cn('space-y-2.5', hasBudgets && 'pt-3 border-t border-border/70')}>
                      {savingGoalsProgress.slice(0, 2).map((g) => (
                        <div key={g.id} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <EntityIcon
                                name={g.icon}
                                fallback="target"
                                className="size-3.5 text-muted-foreground"
                              />
                              <span className="truncate font-medium text-foreground">{g.name}</span>
                            </div>
                            <span className="font-semibold tabular-nums text-foreground">
                              {Math.round(g.percentage)}%
                            </span>
                          </div>
                          <Progress value={g.percentage} className="h-1.5" />
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </div>
          </section>
        </>
      )}

      {/* Modal rápido de nuevo movimiento */}
      <Modal
        isOpen={showNewTxModal}
        onClose={() => setShowNewTxModal(false)}
        title="Nuevo Movimiento"
      >
        {txError && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-expense-subtle px-3 py-2 text-xs text-expense"
          >
            <AlertCircle className="size-4 shrink-0" />
            <span>{txError}</span>
          </div>
        )}
        <TransactionForm
          onSubmit={handleQuickCreate}
          loading={txLoading}
          onCancel={() => setShowNewTxModal(false)}
        />
      </Modal>
    </div>
  );
}
