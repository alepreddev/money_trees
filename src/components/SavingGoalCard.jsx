import { useState } from 'react';
import { CheckCircle2, Pencil, Plus, Shield, Trash2 } from 'lucide-react';
import ConfirmModal from '@/components/ConfirmModal';
import Modal from '@/components/Modal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Input, Label } from '@/components/ui/input';
import { EntityIcon } from '@/components/ui/entity-icon';
import { Toast } from '@/lib/toast';
import { DEFAULT_CURRENCY, formatCurrency, normalizeCurrency } from '@/lib/currency';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { validateAmount } from '@/lib/validators';
import { cn } from '@/lib/utils';

export default function SavingGoalCard({ goal, onEdit, onDelete, onContribute }) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [showContributeModal, setShowContributeModal] = useState(false);
  const [contribAmount, setContribAmount] = useState('');
  const [contribLoading, setContribLoading] = useState(false);

  const current = Number(goal.current_amount || 0);
  const target = Number(goal.target_amount || 0);
  const goalCurrency = normalizeCurrency(goal.currency, DEFAULT_CURRENCY);
  const percentage = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const isCompleted = current >= target;

  async function handleDeleteConfirm() {
    const result = await onDelete(goal.id);
    if (result?.error) {
      Toast.show(getFriendlyErrorMessage(result.error, 'No se pudo eliminar la meta de ahorro.'), {
        status: 'error',
      });
    } else {
      Toast.show('Meta de ahorro eliminada', { status: 'success' });
    }
  }

  async function handleContributeSubmit(e) {
    e.preventDefault();
    const amountVal = validateAmount(contribAmount, { fieldName: 'El aporte' });
    if (!amountVal.isValid) {
      Toast.show(amountVal.error, { status: 'warning' });
      return;
    }

    setContribLoading(true);
    const { error } = await onContribute(goal.id, amountVal.value);
    setContribLoading(false);

    if (error) {
      Toast.show(getFriendlyErrorMessage(error, 'No se pudo registrar el aporte.'), {
        status: 'error',
      });
    } else {
      Toast.show(
        `¡Aporte de ${formatCurrency(amountVal.value, goalCurrency, { showCode: true })} registrado!`,
        { status: 'success' }
      );
      setShowContributeModal(false);
      setContribAmount('');
    }
  }

  return (
    <>
      <article
        className={cn(
          'flex flex-col justify-between gap-4 rounded-xl border bg-card p-5 transition-all hover:border-app-accent-border hover:shadow-sm',
          goal.is_emergency_fund ? 'border-foreground/40' : 'border-border'
        )}
      >
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground shrink-0">
                <EntityIcon name={goal.icon} fallback="target" className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h4 className="truncate text-sm font-semibold text-foreground">{goal.name}</h4>
                  {goal.is_emergency_fund && (
                    <Badge variant="default" className="gap-1">
                      <Shield className="size-2.5" />
                      <span>Emergencia</span>
                    </Badge>
                  )}
                </div>
                {goal.target_date && (
                  <span className="text-[11px] text-muted-foreground">
                    Fecha límite: {goal.target_date}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => onEdit(goal)}
                aria-label={`Editar ${goal.name}`}
              >
                <Pencil className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setShowConfirm(true)}
                aria-label={`Eliminar ${goal.name}`}
                className="hover:text-rose-600 hover:bg-rose-500/10"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Acumulado
              </span>
              <span className="text-base font-bold tabular-nums text-foreground">
                {formatCurrency(current, goalCurrency, { showCode: true })}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Objetivo
              </span>
              <span className="text-sm font-semibold tabular-nums text-muted-foreground">
                {formatCurrency(target, goalCurrency, { showCode: true })}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <Progress
              value={percentage}
              indicatorClassName={isCompleted ? 'bg-income' : 'bg-foreground'}
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium tabular-nums text-foreground">{percentage}% completado</span>
              {isCompleted ? (
                <span className="inline-flex items-center gap-1 font-semibold text-income">
                  <CheckCircle2 className="size-3.5" />
                  <span>Meta alcanzada</span>
                </span>
              ) : (
                <span className="tabular-nums">
                  Faltan {formatCurrency(Math.max(0, target - current), goalCurrency, { showCode: true })}
                </span>
              )}
            </div>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowContributeModal(true)}
          className="w-full"
        >
          <Plus className="size-3.5" />
          <span>Aportar a la meta</span>
        </Button>
      </article>

      <Modal
        isOpen={showContributeModal}
        onClose={() => setShowContributeModal(false)}
        title={`Aportar a "${goal.name}"`}
        sizeClass="w-sm"
      >
        <form onSubmit={handleContributeSubmit} className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Registra un aporte hacia esta hucha virtual de ahorro.
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="contrib-val">Monto a Aportar ({goalCurrency})</Label>
            <Input
              id="contrib-val"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="Ej: 100.00"
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
              className="tabular-nums"
              required
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowContributeModal(false)}
              disabled={contribLoading}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={contribLoading}>
              {contribLoading ? 'Guardando...' : 'Confirmar aporte'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar meta?"
        message={`¿Estás seguro de eliminar la meta "${goal.name}"?`}
        confirmText="Eliminar"
      />
    </>
  );
}
