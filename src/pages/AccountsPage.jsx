import { useState } from 'react';
import { AlertCircle, Archive, Loader2, Plus, Wallet } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAccounts } from '@/hooks/useAccounts';
import AccountCard from '@/components/AccountCard';
import AccountForm from '@/components/AccountForm';
import Modal from '@/components/Modal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Toast } from '@/lib/toast';
import { DEFAULT_CURRENCY, formatCurrency } from '@/lib/currency';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { emptyAccountTotals } from '@/lib/finance';
import { cn } from '@/lib/utils';

export default function AccountsPage() {
  const { preferredCurrency } = useAuth();
  const {
    activeAccounts,
    archivedAccounts,
    loading,
    error,
    totalsByCurrency,
    currencies,
    createAccount,
    updateAccount,
    toggleArchiveAccount,
    deleteAccount,
  } = useAccounts();

  const [selectedCurrency, setSelectedCurrency] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const activeCurrency =
    selectedCurrency && currencies.includes(selectedCurrency)
      ? selectedCurrency
      : currencies[0] || preferredCurrency || DEFAULT_CURRENCY;

  const activeTotals = totalsByCurrency[activeCurrency] || emptyAccountTotals(activeCurrency);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  async function handleCreate(data) {
    setFormLoading(true);
    setFormError(null);

    const { error: createError } = await createAccount(data);

    if (createError) {
      const msg = getFriendlyErrorMessage(createError, 'No se pudo crear la cuenta.');
      setFormError(msg);
      Toast.show(msg, { status: 'error' });
      setFormLoading(false);
      return;
    }

    setFormLoading(false);
    setShowCreateModal(false);
    Toast.show('¡Cuenta creada exitosamente!', { status: 'success' });
  }

  async function handleUpdate(data) {
    if (!editingAccount) return;

    setFormLoading(true);
    setFormError(null);

    const { error: updateError } = await updateAccount(editingAccount.id, data);

    if (updateError) {
      const msg = getFriendlyErrorMessage(updateError, 'No se pudo actualizar la cuenta.');
      setFormError(msg);
      Toast.show(msg, { status: 'error' });
      setFormLoading(false);
      return;
    }

    setFormLoading(false);
    setEditingAccount(null);
    Toast.show('Cuenta actualizada', { status: 'success' });
  }

  async function handleDelete(id) {
    return deleteAccount(id);
  }

  async function handleToggleArchive(id, nextIsActive) {
    return toggleArchiveAccount(id, nextIsActive);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Mis Cuentas</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Gestiona tus billeteras, cuentas bancarias y tarjetas de crédito
          </p>
        </div>
        <Button
          onClick={() => {
            setFormError(null);
            setShowCreateModal(true);
          }}
          size="sm"
        >
          <Plus className="size-4" />
          <span>Nueva cuenta</span>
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

      {/* Selector de divisa si hay más de una */}
      {currencies.length > 1 && (
        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1">
          {currencies.map((cur) => (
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

      {/* Resumen financiero */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 space-y-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Activos ({activeCurrency})
          </span>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-income">
            {formatCurrency(activeTotals.assets, activeCurrency, { showCode: true })}
          </p>
        </Card>
        <Card className="p-5 space-y-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Deudas ({activeCurrency})
          </span>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-expense">
            {formatCurrency(activeTotals.debts, activeCurrency, { showCode: true })}
          </p>
        </Card>
        <Card className="p-5 space-y-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Patrimonio Neto ({activeCurrency})
          </span>
          <p
            className={cn(
              'text-2xl font-bold tracking-tight tabular-nums',
              activeTotals.netWorth >= 0 ? 'text-foreground' : 'text-expense'
            )}
          >
            {formatCurrency(activeTotals.netWorth, activeCurrency, { showCode: true })}
          </p>
        </Card>
      </section>

      {/* Lista de cuentas */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>Cargando cuentas...</span>
        </div>
      ) : activeAccounts.length === 0 && archivedAccounts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center space-y-3">
          <div className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
            <Wallet className="size-5" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">No tienes cuentas aún</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Crea tu primera cuenta para empezar a registrar tus finanzas.
            </p>
          </div>
          <Button onClick={() => setShowCreateModal(true)} size="sm">
            <Plus className="size-4" />
            <span>Crear mi primera cuenta</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {activeAccounts.length > 0 && (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeAccounts.map((account) => (
                <AccountCard
                  key={account.id}
                  account={account}
                  onEdit={(acc) => {
                    setFormError(null);
                    setEditingAccount(acc);
                  }}
                  onToggleArchive={handleToggleArchive}
                  onDelete={handleDelete}
                />
              ))}
            </section>
          )}

          {archivedAccounts.length > 0 && (
            <div className="space-y-4 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowArchived((prev) => !prev)}
              >
                <Archive className="size-3.5" />
                <span>
                  {showArchived ? 'Ocultar' : 'Mostrar'} cuentas archivadas ({archivedAccounts.length})
                </span>
              </Button>

              {showArchived && (
                <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {archivedAccounts.map((account) => (
                    <AccountCard
                      key={account.id}
                      account={account}
                      onEdit={(acc) => {
                        setFormError(null);
                        setEditingAccount(acc);
                      }}
                      onToggleArchive={handleToggleArchive}
                      onDelete={handleDelete}
                    />
                  ))}
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modal: Crear */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Nueva Cuenta"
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
        <AccountForm
          onSubmit={handleCreate}
          loading={formLoading}
          onCancel={() => setShowCreateModal(false)}
        />
      </Modal>

      {/* Modal: Editar */}
      <Modal
        isOpen={!!editingAccount}
        onClose={() => setEditingAccount(null)}
        title="Editar Cuenta"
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
        {editingAccount && (
          <AccountForm
            onSubmit={handleUpdate}
            initialData={editingAccount}
            loading={formLoading}
            onCancel={() => setEditingAccount(null)}
          />
        )}
      </Modal>
    </div>
  );
}
