import { useState } from 'react';
import ConfirmModal from '@/components/ConfirmModal';
import Modal from '@/components/Modal';
import { Toast } from '@/lib/alerts/alerts';
import { DEFAULT_CURRENCY, formatCurrency, normalizeCurrency } from '@/lib/currency';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { validateAmount } from '@/lib/validators';

/**
 * SavingGoalCard — Tarjeta visual de una meta de ahorro o hucha virtual.
 */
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
        type: 'ios',
        status: 'error',
      });
    } else {
      Toast.show('Meta de ahorro eliminada', { type: 'ios', status: 'success' });
    }
  }

  async function handleContributeSubmit(e) {
    e.preventDefault();
    const amountVal = validateAmount(contribAmount, { fieldName: 'El aporte' });
    if (!amountVal.isValid) {
      Toast.show(amountVal.error, { type: 'ios', status: 'warning' });
      return;
    }

    setContribLoading(true);
    const { error } = await onContribute(goal.id, amountVal.value);
    setContribLoading(false);

    if (error) {
      Toast.show(getFriendlyErrorMessage(error, 'No se pudo registrar el aporte.'), { type: 'ios', status: 'error' });
    } else {
      Toast.show(
        `¡Aporte de ${formatCurrency(amountVal.value, goalCurrency, { showCode: true })} registrado exitosamente!`,
        { type: 'ios', status: 'success' }
      );
      setShowContributeModal(false);
      setContribAmount('');
    }
  }

  return (
    <>
      <article className={`goal-card ${goal.is_emergency_fund ? 'goal-card--emergency' : ''}`} style={{ '--goal-color': goal.color }}>
        <div className="goal-card__header">
          <div className="goal-card__title-group">
            <span className="goal-card__icon" style={{ backgroundColor: `${goal.color}20` }}>
              {goal.icon}
            </span>
            <div>
              <h4 className="goal-card__name">
                {goal.name}
                {goal.is_emergency_fund && (
                  <span className="emergency-badge">🛡️ Fondo de Emergencia</span>
                )}
              </h4>
              {goal.target_date && (
                <span className="goal-card__date">Meta: {goal.target_date}</span>
              )}
            </div>
          </div>

          <div className="goal-card__actions">
            <button
              onClick={() => onEdit(goal)}
              className="account-card__btn"
              aria-label={`Editar ${goal.name}`}
            >
              ✏️
            </button>
            <button
              onClick={() => setShowConfirm(true)}
              className="account-card__btn account-card__btn--danger"
              aria-label={`Eliminar ${goal.name}`}
            >
              🗑️
            </button>
          </div>
        </div>

        <div className="goal-card__numbers">
          <div>
            <span className="goal-card__label">Acumulado</span>
            <span className="goal-card__current">{formatCurrency(current, goalCurrency, { showCode: true })}</span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span className="goal-card__label">Objetivo</span>
            <span className="goal-card__target">{formatCurrency(target, goalCurrency, { showCode: true })}</span>
          </div>
        </div>

        <div className="goal-card__progress">
          <div className="budget-card__progress-bar">
            <div
              className="budget-card__progress-fill"
              style={{
                width: `${percentage}%`,
                backgroundColor: isCompleted ? '#10b981' : goal.color,
              }}
            />
          </div>
          <div className="goal-card__meta">
            <span>{percentage}% Completado</span>
            {isCompleted ? (
              <span style={{ color: '#10b981', fontWeight: 700 }}>🎉 ¡Meta Alcanzada!</span>
            ) : (
              <span>Faltan {formatCurrency(Math.max(0, target - current), goalCurrency, { showCode: true })}</span>
            )}
          </div>
        </div>

        <div className="goal-card__footer">
          <button
            type="button"
            onClick={() => setShowContributeModal(true)}
            className="entity-form__btn entity-form__btn--primary"
            style={{ width: '100%' }}
          >
            ＋ Aportar a la Meta
          </button>
        </div>
      </article>

      {/* Modal para aportar (clases estandarizadas .entity-form — UI_STANDARDS.md) */}
      <Modal
        isOpen={showContributeModal}
        onClose={() => setShowContributeModal(false)}
        title={`Aportar a "${goal.name}"`}
        sizeClass="w-sm"
        animation="top"
      >
        <form onSubmit={handleContributeSubmit} className="entity-form">
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', margin: 0 }}>
            Registra un aporte hacia esta hucha virtual de ahorro.
          </p>

          <div className="entity-form__field">
            <label htmlFor="contrib-val" className="entity-form__label">
              Monto a Aportar ({goalCurrency})
            </label>
            <input
              id="contrib-val"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="Ej: 100.00"
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
              className="entity-form__input"
              required
              autoFocus
            />
          </div>

          <div className="entity-form__actions">
            <button
              type="button"
              onClick={() => setShowContributeModal(false)}
              disabled={contribLoading}
              className="entity-form__btn entity-form__btn--secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={contribLoading}
              className="entity-form__btn entity-form__btn--primary"
            >
              {contribLoading ? 'Guardando...' : 'Confirmar Aporte'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar Meta?"
        message={`¿Estás seguro de eliminar la meta "${goal.name}"?`}
        confirmText="Eliminar"
      />
    </>
  );
}
