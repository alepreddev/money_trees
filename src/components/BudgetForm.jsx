import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { SUPPORTED_CURRENCIES } from '@/lib/currency';
import { validateAmount } from '@/lib/validators';
import { Toast } from '@/lib/alerts/alerts';

/**
 * BudgetForm — Formulario para configurar el techo de gasto de una categoría en un mes y moneda.
 */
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

  // Filtrar solo categorías de gasto ('expense') con referencia estable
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
      Toast.show(msg, { type: 'ios', status: 'error' });
      return;
    }

    const amountVal = validateAmount(amountLimit, { fieldName: 'El límite de presupuesto' });
    if (!amountVal.isValid) {
      setError(amountVal.error);
      Toast.show(amountVal.error, { type: 'ios', status: 'error' });
      return;
    }

    onSubmit({
      category_id: categoryId,
      amount_limit: amountVal.value,
      currency,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="entity-form">
      {error && (
        <div className="page-error" role="alert">
          {error}
        </div>
      )}

      <div className="entity-form__field">
        <label htmlFor="budget-category" className="entity-form__label">
          Categoría de Gasto
        </label>
        <select
          id="budget-category"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          disabled={!!initialData || loading}
          className="entity-form__select"
          required
        >
          <option value="" disabled>Seleccionar categoría...</option>
          {expenseCategories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.icon} {cat.name}
            </option>
          ))}
        </select>
        {initialData && (
          <span className="entity-form__hint">
            Para cambiar de categoría, elimina este presupuesto y crea uno nuevo.
          </span>
        )}
      </div>

      <div className="entity-form__field">
        <label htmlFor="budget-limit" className="entity-form__label">
          Límite o Techo de Gasto Mensual ({currency})
        </label>
        <div className="entity-form__input-group">
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            disabled={!!initialData || loading}
            className="entity-form__select entity-form__select--small"
            aria-label="Moneda del presupuesto"
          >
            {SUPPORTED_CURRENCIES.map((cur) => (
              <option key={cur.code} value={cur.code}>
                {cur.code}
              </option>
            ))}
          </select>
          <input
            id="budget-limit"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Ej: 350.00"
            value={amountLimit}
            onChange={(e) => setAmountLimit(e.target.value)}
            disabled={loading}
            className="entity-form__input"
            required
          />
        </div>
      </div>

      <div className="entity-form__actions">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="entity-form__btn entity-form__btn--secondary"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !amountLimit}
          className="entity-form__btn entity-form__btn--primary"
        >
          {loading ? 'Guardando...' : initialData ? 'Actualizar Techo' : 'Crear Presupuesto'}
        </button>
      </div>
    </form>
  );
}
