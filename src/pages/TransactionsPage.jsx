import { useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  ReceiptText,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTransactions } from '@/hooks/useTransactions';
import { useAccounts } from '@/hooks/useAccounts';
import TransactionCard from '@/components/TransactionCard';
import TransactionForm from '@/components/TransactionForm';
import Modal from '@/components/Modal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EntityIcon } from '@/components/ui/entity-icon';
import { Toast } from '@/lib/toast';
import { DEFAULT_CURRENCY, formatCurrency } from '@/lib/currency';
import { getMonthName } from '@/lib/date';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

const ALL_ACCOUNTS_VALUE = '__all__';

export default function TransactionsPage() {
  const { preferredCurrency } = useAuth();
  const {
    transactions,
    loading,
    error,
    filters,
    setFilters,
    summaryByCurrency,
    summaryCurrencies,
    hasMore,
    loadMore,
    createTransaction,
    deleteTransaction,
    goToPreviousMonth,
    goToNextMonth,
    goToCurrentMonth,
  } = useTransactions();

  const { accounts } = useAccounts();
  const [selectedCurrency, setSelectedCurrency] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  const activeCurrency =
    selectedCurrency && summaryCurrencies.includes(selectedCurrency)
      ? selectedCurrency
      : summaryCurrencies[0] || preferredCurrency || DEFAULT_CURRENCY;

  const activeSummary = summaryByCurrency[activeCurrency] || {
    currency: activeCurrency,
    totalIncome: 0,
    totalExpense: 0,
    netCashFlow: 0,
    txCount: 0,
  };

  async function handleCreate(data) {
    setFormLoading(true);
    setFormError(null);

    const { error: insertError } = await createTransaction(data);

    if (insertError) {
      const msg = getFriendlyErrorMessage(insertError, 'No se pudo registrar el movimiento.');
      setFormError(msg);
      Toast.show(msg, { status: 'error' });
      setFormLoading(false);
      return { error: insertError };
    }

    setFormLoading(false);
    setShowModal(false);
    Toast.show('Movimiento registrado con éxito', { status: 'success' });
    return { error: null };
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Flujo de Caja</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Historial detallado de ingresos, gastos y transferencias
          </p>
        </div>
        <Button size="sm" onClick={() => setShowModal(true)}>
          <Plus className="size-4" />
          <span>Nueva transacción</span>
        </Button>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-expense-subtle px-3.5 py-2.5 text-xs text-expense"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Navegador de mes + selector de divisa */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={goToPreviousMonth}
            aria-label="Mes anterior"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <button
            type="button"
            onClick={goToCurrentMonth}
            title="Volver al mes actual"
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <Calendar className="size-3.5 text-muted-foreground" />
            <span>{getMonthName(filters.month)}</span>
            <span className="text-muted-foreground font-normal">{filters.year}</span>
          </button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={goToNextMonth}
            aria-label="Mes siguiente"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>

        {summaryCurrencies.length > 1 && (
          <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1">
            {summaryCurrencies.map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setSelectedCurrency(cur)}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-medium transition-all cursor-pointer',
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

      {/* Resumen exacto del periodo */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 space-y-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Ingresos ({activeCurrency})
          </span>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-income">
            +{formatCurrency(activeSummary.totalIncome, activeCurrency, { showCode: true })}
          </p>
        </Card>
        <Card className="p-5 space-y-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Gastos ({activeCurrency})
          </span>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-expense">
            -{formatCurrency(activeSummary.totalExpense, activeCurrency, { showCode: true })}
          </p>
        </Card>
        <Card className="p-5 space-y-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Flujo Neto ({activeCurrency})
          </span>
          <p
            className={cn(
              'text-2xl font-bold tracking-tight tabular-nums',
              activeSummary.netCashFlow >= 0 ? 'text-income' : 'text-expense'
            )}
          >
            {activeSummary.netCashFlow >= 0 ? '+' : ''}
            {formatCurrency(activeSummary.netCashFlow, activeCurrency, { showCode: true })}
          </p>
        </Card>
      </section>

      {/* Barra de filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, type: null }))}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer',
              !filters.type
                ? 'bg-background text-foreground shadow-xs font-semibold dark:bg-zinc-900'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Todos
          </button>
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, type: 'income' }))}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer',
              filters.type === 'income'
                ? 'bg-background text-income shadow-xs font-semibold dark:bg-zinc-900'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <ArrowUpRight className="size-3.5" />
            <span>Ingresos</span>
          </button>
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, type: 'expense' }))}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer',
              filters.type === 'expense'
                ? 'bg-background text-expense shadow-xs font-semibold dark:bg-zinc-900'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <ArrowDownLeft className="size-3.5" />
            <span>Gastos</span>
          </button>
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, type: 'transfer' }))}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer',
              filters.type === 'transfer'
                ? 'bg-background text-foreground shadow-xs font-semibold dark:bg-zinc-900'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <ArrowLeftRight className="size-3.5" />
            <span>Transferencias</span>
          </button>
        </div>

        <Select
          value={filters.accountId || ALL_ACCOUNTS_VALUE}
          onValueChange={(val) =>
            setFilters((prev) => ({
              ...prev,
              accountId: val === ALL_ACCOUNTS_VALUE ? null : val,
            }))
          }
        >
          <SelectTrigger className="w-full sm:w-56 h-9 text-xs" aria-label="Filtrar por cuenta">
            <SelectValue placeholder="Todas las cuentas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_ACCOUNTS_VALUE}>Todas las cuentas</SelectItem>
            {accounts.map((acc) => (
              <SelectItem key={acc.id} value={acc.id}>
                <span className="inline-flex items-center gap-2">
                  <EntityIcon name={acc.icon} fallback="landmark" className="size-3.5" />
                  <span>{acc.name}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Lista de transacciones */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>Cargando movimientos de {getMonthName(filters.month)}...</span>
        </div>
      ) : transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center space-y-3">
          <div className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
            <ReceiptText className="size-5" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Sin movimientos este mes</h3>
            <p className="text-xs text-muted-foreground mt-1">
              No hay transacciones registradas en {getMonthName(filters.month)} de {filters.year} con los filtros seleccionados.
            </p>
          </div>
          <Button size="sm" onClick={() => setShowModal(true)}>
            <Plus className="size-4" />
            <span>Registrar movimiento</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {transactions.map((tx) => (
            <TransactionCard key={tx.id} transaction={tx} onDelete={deleteTransaction} />
          ))}

          {hasMore && (
            <div className="flex justify-center pt-4">
              <Button type="button" variant="outline" size="sm" onClick={loadMore}>
                <ChevronDown className="size-4" />
                <span>Cargar más movimientos</span>
              </Button>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Nuevo Movimiento"
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-expense-subtle px-3 py-2 text-xs text-expense"
          >
            <AlertCircle className="size-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}
        <TransactionForm
          onSubmit={handleCreate}
          loading={formLoading}
          onCancel={() => setShowModal(false)}
        />
      </Modal>
    </div>
  );
}
