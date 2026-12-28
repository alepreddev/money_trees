import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Loader2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useDashboard } from '@/hooks/useDashboard';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { EntityIcon } from '@/components/ui/entity-icon';
import { DEFAULT_CURRENCY, formatCurrency, normalizeCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';

const MONO_PALETTE_LIGHT = ['#18181b', '#52525b', '#71717a', '#a1a1aa', '#d4d4d8', '#e4e4e7'];
const MONO_PALETTE_DARK = ['#f4f4f5', '#a1a1aa', '#71717a', '#52525b', '#3f3f46', '#27272a'];

export default function DashboardPage() {
  const { profile, preferredCurrency } = useAuth();
  const { resolvedMode } = useTheme();
  const {
    currencies,
    getMetricsForCurrency,
    recentTransactions,
    savingGoalsProgress,
    loading,
  } = useDashboard();

  const [selectedCurrency, setSelectedCurrency] = useState(null);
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

  const fmt = (val, cur = activeCurrency) => formatCurrency(val, cur, { showCode: true });

  const maxTrendAmount = useMemo(() => {
    let max = 0;
    monthlyTrend.forEach((t) => {
      if (t.income > max) max = t.income;
      if (t.expense > max) max = t.expense;
    });
    return max > 0 ? max : 1;
  }, [monthlyTrend]);

  const palette = resolvedMode === 'dark' ? MONO_PALETTE_DARK : MONO_PALETTE_LIGHT;

  const pieConicStyle = useMemo(() => {
    if (!expensesByCategory || expensesByCategory.length === 0) {
      return { background: 'var(--muted)' };
    }
    let currentAngle = 0;
    const slices = expensesByCategory.map((cat, idx) => {
      const start = currentAngle;
      const deg = (cat.percentage / 100) * 360;
      currentAngle += deg;
      const sliceColor = palette[idx % palette.length];
      return `${sliceColor} ${start}deg ${currentAngle}deg`;
    });
    return {
      background: `conic-gradient(${slices.join(', ')})`,
    };
  }, [expensesByCategory, palette]);

  return (
    <div className="space-y-6">
      {/* Saludo y Fecha */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Hola, {profile?.full_name || 'Usuario'}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Resumen ejecutivo de tu situación financiera
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground capitalize">
            <Calendar className="size-3.5" />
            {new Date().toLocaleDateString('es-ES', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </span>

          {currencies.length > 1 && (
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
        </div>
      </header>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>Consolidando información financiera...</span>
        </div>
      ) : (
        <>
          {/* KPIs principales */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Patrimonio Neto
                </span>
                <Wallet className="size-4 text-muted-foreground" strokeWidth={1.75} />
              </div>
              <p
                className={cn(
                  'text-2xl font-bold tracking-tight tabular-nums',
                  netWorth.netWorth >= 0 ? 'text-foreground' : 'text-expense'
                )}
              >
                {fmt(netWorth.netWorth)}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums truncate">
                Activos {fmt(netWorth.assets)} · Deudas {fmt(netWorth.debts)}
              </p>
            </Card>

            <Card className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Ingresos del Mes
                </span>
                <TrendingUp className="size-4 text-muted-foreground" strokeWidth={1.75} />
              </div>
              <p className="text-2xl font-bold tracking-tight tabular-nums text-income">
                {fmt(monthSummary.totalIncome)}
              </p>
              <p className="text-[11px] text-muted-foreground">Mes en curso ({activeCurrency})</p>
            </Card>

            <Card className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Gastos del Mes
                </span>
                <TrendingDown className="size-4 text-muted-foreground" strokeWidth={1.75} />
              </div>
              <p className="text-2xl font-bold tracking-tight tabular-nums text-expense">
                {fmt(monthSummary.totalExpense)}
              </p>
              <p className="text-[11px] text-muted-foreground">Mes en curso ({activeCurrency})</p>
            </Card>

            <Card className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Flujo de Caja Neto
                </span>
                <Activity className="size-4 text-muted-foreground" strokeWidth={1.75} />
              </div>
              <p
                className={cn(
                  'text-2xl font-bold tracking-tight tabular-nums',
                  monthSummary.netCashFlow >= 0 ? 'text-income' : 'text-expense'
                )}
              >
                {monthSummary.netCashFlow > 0 ? '+' : ''}
                {fmt(monthSummary.netCashFlow)}
              </p>
              <p className="text-[11px] text-muted-foreground">Ingresos − Gastos ({activeCurrency})</p>
            </Card>
          </section>

          {/* Gráficos principales */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Barras 6 meses */}
            <Card className="p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Evolución: Ingresos vs Gastos ({activeCurrency})
                </h2>
                <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-foreground" />
                    Ingresos
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-muted-foreground/45" />
                    Gastos
                  </span>
                </div>
              </div>

              <div className="flex items-end gap-3 h-44 pt-2">
                {monthlyTrend.map((m, idx) => {
                  const incHeight = Math.max((m.income / maxTrendAmount) * 100, m.income > 0 ? 4 : 0);
                  const expHeight = Math.max((m.expense / maxTrendAmount) * 100, m.expense > 0 ? 4 : 0);
                  return (
                    <div key={idx} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
                      <div
                        className="flex flex-1 w-full items-end gap-1"
                        title={`Ingresos: ${fmt(m.income)} | Gastos: ${fmt(m.expense)}`}
                      >
                        <div
                          className="flex-1 rounded-t-sm bg-foreground transition-all duration-300 min-h-[2px]"
                          style={{ height: `${incHeight}%` }}
                        />
                        <div
                          className="flex-1 rounded-t-sm bg-muted-foreground/40 transition-all duration-300 min-h-[2px]"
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
            </Card>

            {/* Donut de distribución por categoría */}
            <Card className="p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">
                Distribución de Gastos ({activeCurrency})
              </h2>

              {expensesByCategory.length === 0 ? (
                <div className="flex h-44 items-center justify-center text-xs text-muted-foreground">
                  Sin gastos registrados este mes
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  {/* Donut monocromático */}
                  <div className="relative size-40 rounded-full shrink-0 flex items-center justify-center" style={pieConicStyle}>
                    <div className="flex size-24 flex-col items-center justify-center rounded-full bg-card border border-border text-center px-2">
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Total
                      </span>
                      <span className="text-xs font-bold tabular-nums text-foreground truncate max-w-full">
                        {formatCurrency(monthSummary.totalExpense, activeCurrency)}
                      </span>
                    </div>
                  </div>

                  {/* Leyenda */}
                  <div className="flex-1 w-full space-y-2.5">
                    {expensesByCategory.slice(0, 5).map((cat, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="size-2.5 rounded-full shrink-0 border border-border"
                            style={{ backgroundColor: palette[idx % palette.length] }}
                          />
                          <EntityIcon name={cat.icon} fallback="tag" className="size-3.5 text-muted-foreground" />
                          <span className="truncate text-foreground">{cat.name}</span>
                        </div>
                        <span className="font-semibold tabular-nums text-foreground shrink-0">
                          {Math.round(cat.percentage)}%
                        </span>
                      </div>
                    ))}
                    {expensesByCategory.length > 5 && (
                      <p className="text-[11px] text-muted-foreground pl-4">
                        + {expensesByCategory.length - 5} categorías más
                      </p>
                    )}
                  </div>
                </div>
              )}
            </Card>
          </div>

          {/* Segunda fila: Cuentas y Salud Presupuestaria + Metas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Cuentas principales */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Cuentas & Billeteras ({activeCurrency})
                </h2>
                <Link
                  to="/accounts"
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <span>Ver todas</span>
                  <ArrowRight className="size-3" />
                </Link>
              </div>

              {topAccounts.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No hay cuentas activas en {activeCurrency}.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {topAccounts.map((acc) => (
                    <div key={acc.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground shrink-0">
                          <EntityIcon name={acc.icon} fallback="wallet" className="size-4" />
                        </div>
                        <span className="truncate text-sm font-medium text-foreground">{acc.name}</span>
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

            {/* Presupuestos y Metas */}
            <Card className="p-5 space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Ejecución Presupuestaria ({activeCurrency})
                  </h2>
                  <Link
                    to="/budgets"
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <span>Gestionar</span>
                    <ArrowRight className="size-3" />
                  </Link>
                </div>

                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-muted-foreground">Consumido vs Techo Total</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {fmt(budgetHealth.totalSpent)} / {fmt(budgetHealth.totalLimit)}
                  </span>
                </div>

                <Progress
                  value={Math.min(budgetHealth.percentage, 100)}
                  indicatorClassName={cn(
                    budgetHealth.percentage > 100
                      ? 'bg-expense'
                      : budgetHealth.percentage > 85
                        ? 'bg-warning'
                        : 'bg-foreground'
                  )}
                />

                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="tabular-nums">{Math.round(budgetHealth.percentage || 0)}% ejecutado</span>
                  {budgetHealth.overBudgetCount > 0 && (
                    <span className="inline-flex items-center gap-1 font-semibold text-expense">
                      <AlertTriangle className="size-3" />
                      {budgetHealth.overBudgetCount} categoría(s) excedidas
                    </span>
                  )}
                </div>
              </div>

              <div className="border-t border-border pt-4 space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Avance de Metas Rápidas
                </h2>

                {savingGoalsProgress.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No hay metas configuradas aún.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {savingGoalsProgress.slice(0, 2).map((g) => (
                      <div key={g.id} className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <EntityIcon name={g.icon} fallback="target" className="size-3.5 text-foreground" />
                            <span className="truncate text-xs font-medium text-foreground">{g.name}</span>
                          </div>
                          <span className="text-[11px] font-semibold tabular-nums text-foreground">
                            {Math.round(g.percentage)}%
                          </span>
                        </div>
                        <Progress value={g.percentage} className="h-1.5" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Últimos Movimientos */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Últimos Movimientos Registrados
              </h2>
              <Link
                to="/transactions"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <span>Ver historial</span>
                <ArrowRight className="size-3" />
              </Link>
            </div>

            {recentTransactions.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Aún no has registrado transacciones.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {recentTransactions.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground shrink-0">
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
                              ? 'Transferencia entre cuentas'
                              : tx.category?.name || 'Movimiento')}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {tx.type === 'transfer'
                            ? `${tx.account?.name || 'Origen'} → ${tx.to_account?.name || 'Destino'}`
                            : `${tx.account?.name || 'Cuenta'} · ${tx.transaction_date}`}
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
                      {fmt(tx.amount, normalizeCurrency(tx.account?.currency, preferredCurrency))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
