import { useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Trash2 } from 'lucide-react';
import ConfirmModal from '@/components/ConfirmModal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EntityIcon } from '@/components/ui/entity-icon';
import { Toast } from '@/lib/toast';
import { formatCurrency } from '@/lib/currency';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

const TYPE_LABELS = {
  cash: 'Efectivo',
  checking: 'Cuenta Corriente',
  savings: 'Ahorro',
  credit_card: 'Tarjeta de Crédito',
};

/**
 * AccountCard — Tarjeta minimalista estilo Radix UI / ProjectCard de power-diagram.
 */
export default function AccountCard({ account, onEdit, onDelete, onToggleArchive }) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const balance = Number(account.balance);
  const isNegative = balance < 0;
  const isArchived = account.is_active === false;

  async function handleDeleteConfirm() {
    const result = await onDelete(account.id);
    if (result?.error) {
      Toast.show(getFriendlyErrorMessage(result.error, 'No se pudo eliminar la cuenta.'), {
        status: 'error',
        duration: 4500,
      });
    } else {
      Toast.show(`Cuenta "${account.name}" eliminada`, { status: 'success' });
    }
  }

  async function handleToggleArchiveClick() {
    if (!onToggleArchive || archiving) return;
    setArchiving(true);
    const nextIsActive = isArchived;
    const result = await onToggleArchive(account.id, nextIsActive);
    setArchiving(false);

    if (result?.error) {
      Toast.show(getFriendlyErrorMessage(result.error, 'No se pudo actualizar el estado de la cuenta.'), {
        status: 'error',
      });
    } else {
      Toast.show(
        nextIsActive ? `Cuenta "${account.name}" reactivada` : `Cuenta "${account.name}" archivada`,
        { status: 'success' }
      );
    }
  }

  return (
    <>
      <article
        className={cn(
          'group flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 transition-all hover:border-app-accent-border hover:shadow-sm',
          isArchived && 'opacity-65'
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground shrink-0">
              <EntityIcon name={account.icon} fallback="wallet" className="size-4" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-foreground">{account.name}</h3>
              <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {TYPE_LABELS[account.type] || account.type}
                </span>
                {isArchived && <Badge variant="outline">Archivada</Badge>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {onEdit && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => onEdit(account)}
                aria-label={`Editar ${account.name}`}
                title="Editar cuenta"
              >
                <Pencil className="size-3.5" />
              </Button>
            )}
            {onToggleArchive && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={archiving}
                onClick={handleToggleArchiveClick}
                aria-label={isArchived ? `Reactivar ${account.name}` : `Archivar ${account.name}`}
                title={isArchived ? 'Reactivar cuenta' : 'Archivar cuenta (conserva historial)'}
              >
                {isArchived ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}
              </Button>
            )}
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setShowConfirm(true)}
                aria-label={`Eliminar ${account.name}`}
                title="Eliminar cuenta"
                className="hover:text-rose-600 hover:bg-rose-500/10"
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-border/60 flex items-baseline justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Saldo
          </span>
          <p
            className={cn(
              'text-xl font-bold tracking-tight tabular-nums',
              isNegative ? 'text-expense' : 'text-foreground'
            )}
          >
            {formatCurrency(balance, account.currency, { showCode: true })}
          </p>
        </div>
      </article>

      <ConfirmModal
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar cuenta?"
        message={`¿Deseas eliminar "${account.name}"? Solo se pueden eliminar cuentas sin transacciones; si tiene historial, puedes archivarla para conservar tus movimientos.`}
        confirmText="Eliminar cuenta"
      />
    </>
  );
}
