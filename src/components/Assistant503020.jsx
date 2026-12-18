import { useState, useEffect, useRef } from 'react';
import { DEFAULT_CURRENCY, formatCurrency, getCurrencySymbol, normalizeCurrency } from '@/lib/currency';

/**
 * Assistant503020 — Asistente Inteligente de Distribución Financiera (Regla 50/30/20).
 * Se sincroniza automáticamente con los ingresos reales del mes y compara lo presupuestado
 * frente al techo saludable del 80% (Necesidades + Deseos).
 */
export default function Assistant503020({
  actualIncome = 0,
  totalBudgetLimit = 0,
  currency = DEFAULT_CURRENCY,
}) {
  const activeCurrency = normalizeCurrency(currency, DEFAULT_CURRENCY);
  const [income, setIncome] = useState(actualIncome > 0 ? actualIncome : 2500);
  const userEditedRef = useRef(false);
  const prevCurrencyRef = useRef(activeCurrency);

  // Al cambiar de moneda, volver a sincronizar automáticamente
  useEffect(() => {
    if (prevCurrencyRef.current !== activeCurrency) {
      prevCurrencyRef.current = activeCurrency;
      userEditedRef.current = false;
      setIncome(actualIncome > 0 ? actualIncome : 2500);
    }
  }, [activeCurrency, actualIncome]);

  // Sincronizar con ingresos reales cuando terminen de cargar (si el usuario no ha editado)
  useEffect(() => {
    if (!userEditedRef.current && actualIncome > 0) {
      setIncome(actualIncome);
    }
  }, [actualIncome]);

  const parsedIncome = Math.max(0, Number(income) || 0);
  const needsLimit = parsedIncome * 0.50;
  const wantsLimit = parsedIncome * 0.30;
  const savingsLimit = parsedIncome * 0.20;
  const recommendedSpendingCap = needsLimit + wantsLimit; // 80%
  const hasBudgetComparison = totalBudgetLimit > 0 && parsedIncome > 0;
  const isOverSuggestedCap = hasBudgetComparison && totalBudgetLimit > recommendedSpendingCap;

  return (
    <div className="assistant-503020">
      <div className="assistant-503020__header">
        <div className="assistant-503020__title-group">
          <span className="assistant-503020__badge">🧠 Metodología Harvard</span>
          <h3>Asistente Financiero 50 / 30 / 20</h3>
          <p>
            Calcula la distribución saludable de tu dinero basada en tus ingresos mensuales esperados.
          </p>
        </div>

        <div className="assistant-503020__input-box">
          <label htmlFor="expected-income">Ingreso Mensual Esperado ({activeCurrency})</label>
          <div className="input-with-symbol">
            <span>{getCurrencySymbol(activeCurrency)}</span>
            <input
              id="expected-income"
              type="number"
              step="50"
              min="0"
              value={income}
              onChange={(e) => {
                userEditedRef.current = true;
                setIncome(e.target.value);
              }}
              className="entity-form__input"
              style={{ paddingLeft: '2rem' }}
            />
          </div>
          {actualIncome > 0 && (
            <button
              type="button"
              onClick={() => {
                userEditedRef.current = false;
                setIncome(actualIncome);
              }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-primary)',
                fontSize: '0.8125rem',
                cursor: 'pointer',
                textAlign: 'left',
                padding: '4px 0',
                fontWeight: 600,
              }}
            >
              ⚡ Usar ingresos reales ({formatCurrency(actualIncome, activeCurrency, { showCode: true })})
            </button>
          )}
        </div>
      </div>

      {hasBudgetComparison && (
        <div
          style={{
            marginBottom: '1.5rem',
            padding: '0.875rem 1.25rem',
            borderRadius: 'var(--radius-md)',
            border: `1px solid ${isOverSuggestedCap ? 'var(--color-expense)' : 'var(--color-income)'}`,
            background: isOverSuggestedCap ? 'var(--color-expense-bg)' : 'var(--color-income-bg)',
            color: 'var(--color-text)',
            fontSize: '0.875rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <span>
            {isOverSuggestedCap ? '⚠️ ' : '✅ '}
            <strong>Presupuestos asignados este mes:</strong>{' '}
            {formatCurrency(totalBudgetLimit, activeCurrency, { showCode: true })}
          </span>
          <span style={{ color: 'var(--color-text-secondary)' }}>
            Techo sugerido de gasto (80%):{' '}
            <strong>{formatCurrency(recommendedSpendingCap, activeCurrency, { showCode: true })}</strong>
          </span>
        </div>
      )}

      <div className="assistant-503020__grid">
        {/* 50% Necesidades */}
        <div className="rule-bucket rule-bucket--needs">
          <div className="rule-bucket__top">
            <div className="rule-bucket__icon">🏠</div>
            <div className="rule-bucket__tag">50% Máximo</div>
          </div>
          <h4>Necesidades Básicas</h4>
          <p className="rule-bucket__amount">{formatCurrency(needsLimit, activeCurrency, { showCode: true })}</p>
          <p className="rule-bucket__desc">
            Gastos indispensables para vivir: Vivienda, Alimentación, Salud, Servicios básicos y Transporte.
          </p>
        </div>

        {/* 30% Deseos */}
        <div className="rule-bucket rule-bucket--wants">
          <div className="rule-bucket__top">
            <div className="rule-bucket__icon">🎬</div>
            <div className="rule-bucket__tag">30% Flexible</div>
          </div>
          <h4>Estilo de Vida y Deseos</h4>
          <p className="rule-bucket__amount">{formatCurrency(wantsLimit, activeCurrency, { showCode: true })}</p>
          <p className="rule-bucket__desc">
            Gastos discrecionales para disfrutar: Entretenimiento, Restaurantes, Ropa, Suscripciones y Ocio.
          </p>
        </div>

        {/* 20% Ahorro */}
        <div className="rule-bucket rule-bucket--savings">
          <div className="rule-bucket__top">
            <div className="rule-bucket__icon">🎯</div>
            <div className="rule-bucket__tag">20% Mínimo</div>
          </div>
          <h4>Ahorro e Inversión</h4>
          <p className="rule-bucket__amount">{formatCurrency(savingsLimit, activeCurrency, { showCode: true })}</p>
          <p className="rule-bucket__desc">
            Construcción patrimonial: Fondo de Emergencia, Inversiones, Jubilación y Metas a largo plazo.
          </p>
        </div>
      </div>
    </div>
  );
}
