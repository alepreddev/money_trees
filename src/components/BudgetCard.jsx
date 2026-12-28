import { useState } from 'react';
import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import ConfirmModal from '@/components/ConfirmModal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { EntityIcon } from '@/components/ui/entity-icon';
import { Toast } from '@/lib/toast';
import { formatCurrency } from '@/lib/currency';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

export default function BudgetCard({ budget, onEdit, onDelete }) {
  const [showConfirm, setShowConfirm] = useState(false);

  const spent = Number(budget.spent || 0);
  const limit = Number(budget.amount_limit || 0);
  const percentage = Math.min(200, Math.round(budget.percentage || 0));
  const isOverBudget = spent > limit;
  const isNearLimit = !isOverBudget && percentage >= 80;

  async function handleDeleteConfirm() {
    const result = await onDelete(budget.id);
    if (result?.error) {
      Toast.show(getFriendlyErrorMessage(result.error, 'No se pudo eliminar el presupuesto.'), {
        status: 'error',
      });
    } else {
      Toast.show('Presupuesto eliminado', { status: 'success' });
    }
  }

  const catName = budget.categories?.name || 'Categoría';
  const catIcon = budget.categories?.icon || 'tag';

  return (
    <>
      <article className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 transition-all hover:border-app-accent-border hover:shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground shrink-0">
              <EntityIcon name={catIcon} fallback="tag" className="size-4" />
            </div>
            <div className="min-w-0">
              <h4 className="truncate text-sm font-semibold text-foreground">{catName}</h4>
              <span className="text-[11px] text-muted-foreground">{budget.currency}</span>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => onEdit(budget)}
              aria-label={`Editar presupuesto de ${catName}`}
            >
              <Pencil className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setShowConfirm(true)}
              aria-label={`Eliminar presupuesto de ${catName}`}
              className="hover:text-rose-600 hover:bg-rose-500/10"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Gastado
            </span>
            <span
              className={cn(
                'text-base font-bold tabular-nums',
                isOverBudget ? 'text-expense' : 'text-foreground'
              )}
            >
              {formatCurrency(spent, budget.currency, { showCode: true })}
            </span>
          </div>
          <div className="text-right">
            <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Límite Mensual
            </span>
            <span className="text-sm font-semibold tabular-nums text-muted-foreground">
              {formatCurrency(limit, budget.currency, { showCode: true })}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <Progress
            value={Math.min(100, percentage)}
            indicatorClassName={cn(
              isOverBudget ? 'bg-expense' : isNearLimit ? 'bg-warning' : 'bg-foreground'
            )}
          />
          <div className="flex items-center justify-between text-xs">
            <span
              className={cn(
                'font-semibold tabular-nums',
                isOverBudget ? 'text-expense' : isNearLimit ? 'text-warning' : 'text-foreground'
              )}
            >
              {percentage}%
            </span>
            {isOverBudget && (
              <Badge variant="expense">
                <AlertTriangle className="size-3" />
                <span>Excedido</span>
              </Badge>
            )}
            {isNearLimit && (
              <Badge variant="warning">
                <AlertTriangle className="size-3" />
                <span>Alerta (&gt;80%)</span>
              </Badge>
            )}
          </div>
        </div>
      </article>

      <ConfirmModal
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar presupuesto?"
        message={`¿Estás seguro de eliminar el techo de gasto de "${catName}"? Esto no afectará las transacciones ya registradas.`}
        confirmText="Eliminar"
      />
    </>
  );
}
