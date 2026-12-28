import { useState, useEffect, useMemo } from 'react';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { SUPPORTED_CURRENCIES } from '@/lib/currency';
import { validateAmount } from '@/lib/validators';
import { Toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EntityIcon } from '@/components/ui/entity-icon';

export default function BudgetForm({
  categories = [],
  initialData,
  defaultCurrency,
  onSubmit,
  loading,
  onCancel,
}) {
  const { preferredCurrency } = useAuth();
  const resolvedDefaultCurrency = defaultCurrency || preferredCurrency || 'USD';

  const [categoryId, setCategoryId] = useState('');
  const [amountLimit, setAmountLimit] = useState('');
  const [currency, setCurrency] = useState(initialData?.currency || resolvedDefaultCurrency);
  const [error, setError] = useState(null);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  useEffect(() => {
    if (initialData) {
      setCategoryId(initialData.category_id || '');
      setAmountLimit(initialData.amount_limit?.toString() || '');
      setCurrency(initialData.currency || resolvedDefaultCurrency);
    } else {
      setAmountLimit('');
      setCurrency(resolvedDefaultCurrency);
      if (expenseCategories.length > 0) {
        setCategoryId((prev) => prev || expenseCategories[0].id);
      }
    }
  }, [initialData, expenseCategories, resolvedDefaultCurrency]);

  function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!categoryId) {
      const msg = 'Debes seleccionar una categoría de gasto.';
      setError(msg);
      Toast.show(msg, { status: 'error' });
      return;
    }

    const amountVal = validateAmount(amountLimit, { fieldName: 'El límite de presupuesto' });
    if (!amountVal.isValid) {
      setError(amountVal.error);
      Toast.show(amountVal.error, { status: 'error' });
      return;
    }

    onSubmit({
      category_id: categoryId,
      amount_limit: amountVal.value,
      currency,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-expense-subtle px-3 py-2 text-xs text-expense"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="budget-category">Categoría de Gasto</Label>
        <Select
          value={categoryId || undefined}
          onValueChange={setCategoryId}
          disabled={!!initialData || loading}
        >
          <SelectTrigger id="budget-category">
            <SelectValue placeholder="Seleccionar categoría..." />
          </SelectTrigger>
          <SelectContent>
            {expenseCategories.map((cat) => (
              <SelectItem key={cat.id} value={cat.id}>
                <span className="inline-flex items-center gap-2">
                  <EntityIcon name={cat.icon} fallback="tag" className="size-3.5" />
                  <span>{cat.name}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {initialData && (
          <p className="text-[11px] text-muted-foreground">
            Para cambiar de categoría o moneda, elimina este presupuesto y crea uno nuevo.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="budget-limit">Límite o Techo de Gasto Mensual ({currency})</Label>
        <div className="flex gap-2">
          <Select
            value={currency}
            onValueChange={setCurrency}
            disabled={!!initialData || loading}
          >
            <SelectTrigger className="w-28 shrink-0" aria-label="Moneda del presupuesto">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SUPPORTED_CURRENCIES.map((cur) => (
                <SelectItem key={cur.code} value={cur.code}>
                  {cur.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            id="budget-limit"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Ej: 350.00"
            value={amountLimit}
            onChange={(e) => setAmountLimit(e.target.value)}
            disabled={loading}
            className="tabular-nums"
            required
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={loading || !amountLimit}>
          {loading ? 'Guardando...' : initialData ? 'Actualizar techo' : 'Crear presupuesto'}
        </Button>
      </div>
    </form>
  );
}
