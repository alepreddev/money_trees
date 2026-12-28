import { useState } from 'react';
import { ArrowRight, Trash2 } from 'lucide-react';
import ConfirmModal from '@/components/ConfirmModal';
import { Button } from '@/components/ui/button';
import { EntityIcon } from '@/components/ui/entity-icon';
import { Toast } from '@/lib/toast';
import { formatCurrency } from '@/lib/currency';
import { formatShortDate } from '@/lib/date';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

export default function TransactionCard({ transaction, onDelete }) {
  const [showConfirm, setShowConfirm] = useState(false);
  const isIncome = transaction.type === 'income';
  const isExpense = transaction.type === 'expense';
  const isTransfer = transaction.type === 'transfer';

  const amount = Number(transaction.amount);
  const accountName = transaction.account?.name || 'Cuenta eliminada';
  const accountCurrency = transaction.account?.currency || 'USD';

  let iconName = 'banknote';
  let title = transaction.description || 'Transacción';

  if (isTransfer) {
    iconName = 'arrow-left-right';
    const toAccountName = transaction.to_account?.name || 'Cuenta';
    title = transaction.description || `Transferencia a ${toAccountName}`;
  } else if (transaction.category) {
    iconName = transaction.category.icon || (isIncome ? 'wallet' : 'shopping-bag');
    title = transaction.description || transaction.category.name;
  }

  async function handleDeleteConfirm() {
    const result = await onDelete(transaction.id);
    if (result?.error) {
      Toast.show(getFriendlyErrorMessage(result.error, 'No se pudo eliminar la transacción.'), {
        status: 'error',
      });
    } else {
      Toast.show('Transacción eliminada y balance revertido', { status: 'success' });
    }
  }

  return (
    <>
      <article className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/40">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground shrink-0">
            <EntityIcon name={iconName} fallback="banknote" className="size-4" />
          </div>

          <div className="min-w-0 flex-1">
            <h4 className="truncate text-sm font-medium text-foreground">{title}</h4>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground flex-wrap">
              <span className="inline-flex items-center gap-1">
                <EntityIcon name={transaction.account?.icon} fallback="landmark" className="size-3" />
                <span>{accountName}</span>
              </span>
              {isTransfer && transaction.to_account && (
                <span className="inline-flex items-center gap-1">
                  <ArrowRight className="size-3" />
                  <EntityIcon name={transaction.to_account.icon} fallback="landmark" className="size-3" />
                  <span>{transaction.to_account.name}</span>
                </span>
              )}
              {transaction.category && transaction.description && (
                <span>· {transaction.category.name}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            <span
              className={cn(
                'block text-sm font-semibold tabular-nums',
                isIncome && 'text-income',
                isExpense && 'text-expense',
                isTransfer && 'text-muted-foreground'
              )}
            >
              {isIncome ? '+' : isExpense ? '-' : ''}
              {formatCurrency(amount, accountCurrency, { showCode: true })}
            </span>
            <span className="block text-[11px] text-muted-foreground">
              {formatShortDate(transaction.transaction_date)}
            </span>
          </div>

          {onDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setShowConfirm(true)}
              aria-label="Eliminar transacción"
              className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:text-rose-600 hover:bg-rose-500/10 transition-opacity"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      </article>

      <ConfirmModal
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar transacción?"
        message="¿Eliminar esta transacción? El balance de la cuenta asociada se revertirá automáticamente."
        confirmText="Eliminar y revertir"
      />
    </>
  );
}
