import { useState } from 'react';
import ConfirmModal from '@/components/ConfirmModal';
import { Toast } from '@/lib/alerts/alerts';
import { formatCurrency } from '@/lib/currency';
import { getFriendlyErrorMessage } from '@/lib/errors';

/**
 * AccountCard — Tarjeta visual de una cuenta individual.
 * Soporta edición, archivado/reactivación (`is_active`) y eliminación con manejo real de errores.
 */

const TYPE_LABELS = {
  cash: 'Efectivo',
  checking: 'Cuenta Corriente',
  savings: 'Ahorro',
  credit_card: 'Tarjeta de Crédito',
};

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
        type: 'ios',
        status: 'error',
        duration: 4500,
      });
    } else {
      Toast.show(`Cuenta "${account.name}" eliminada`, { type: 'ios', status: 'success' });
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
        type: 'ios',
        status: 'error',
      });
    } else {
      Toast.show(
        nextIsActive
          ? `Cuenta "${account.name}" reactivada`
          : `Cuenta "${account.name}" archivada`,
        { type: 'ios', status: 'success' }
      );
    }
  }

  return (
    <>
      <article
        className="account-card"
        style={{
          '--account-color': account.color,
          opacity: isArchived ? 0.7 : 1,
        }}
      >
        <div className="account-card__header">
          <span className="account-card__icon">{account.icon}</span>
          <span className="account-card__type">
            {TYPE_LABELS[account.type] || account.type}
            {isArchived ? ' • Archivada' : ''}
          </span>
        </div>

        <h3 className="account-card__name">{account.name}</h3>

        <p className={`account-card__balance ${isNegative ? 'account-card__balance--negative' : ''}`}>
          {formatCurrency(balance, account.currency, { showCode: true })}
        </p>

        <div className="account-card__actions">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(account)}
              className="account-card__btn"
              aria-label={`Editar ${account.name}`}
              title="Editar cuenta"
            >
              ✏️
            </button>
          )}
          {onToggleArchive && (
            <button
              type="button"
              onClick={handleToggleArchiveClick}
              disabled={archiving}
              className="account-card__btn"
              aria-label={isArchived ? `Reactivar ${account.name}` : `Archivar ${account.name}`}
              title={isArchived ? 'Reactivar cuenta' : 'Archivar cuenta (conserva historial)'}
            >
              {isArchived ? '♻️' : '📦'}
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              className="account-card__btn account-card__btn--danger"
              aria-label={`Eliminar ${account.name}`}
              title="Eliminar cuenta"
            >
              🗑️
            </button>
          )}
        </div>
      </article>

      <ConfirmModal
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar Cuenta?"
        message={`¿Deseas eliminar "${account.name}"? Solo se pueden eliminar cuentas sin transacciones; si tiene historial, te recomendamos archivarla (📦).`}
        confirmText="Eliminar cuenta"
      />
    </>
  );
}
