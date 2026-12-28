import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useAccounts } from '@/hooks/useAccounts';
import AccountCard from '@/components/AccountCard';
import AccountForm from '@/components/AccountForm';
import Modal from '@/components/Modal';
import { Toast } from '@/lib/alerts/alerts';
import { DEFAULT_CURRENCY, formatCurrency } from '@/lib/currency';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { emptyAccountTotals } from '@/lib/finance';
import '@/styles/accounts.css';

/**
 * AccountsPage — Página de gestión de cuentas / billeteras (multimoneda y archivado).
 */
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

  // --- Handlers ---
  async function handleCreate(data) {
    setFormLoading(true);
    setFormError(null);

    const { error: createError } = await createAccount(data);

    if (createError) {
      const msg = getFriendlyErrorMessage(createError, 'No se pudo crear la cuenta.');
      setFormError(msg);
      Toast.show(msg, { type: 'ios', status: 'error' });
      setFormLoading(false);
      return;
    }

    setFormLoading(false);
    setShowCreateModal(false);
    Toast.show('¡Cuenta creada exitosamente!', { type: 'ios', status: 'success' });
  }

  async function handleUpdate(data) {
    if (!editingAccount) return;

    setFormLoading(true);
    setFormError(null);

    const { error: updateError } = await updateAccount(editingAccount.id, data);

    if (updateError) {
      const msg = getFriendlyErrorMessage(updateError, 'No se pudo actualizar la cuenta.');
      setFormError(msg);
      Toast.show(msg, { type: 'ios', status: 'error' });
      setFormLoading(false);
      return;
    }

    setFormLoading(false);
    setEditingAccount(null);
    Toast.show('Cuenta actualizada', { type: 'ios', status: 'success' });
  }

  async function handleDelete(id) {
    return deleteAccount(id);
  }

  async function handleToggleArchive(id, nextIsActive) {
    return toggleArchiveAccount(id, nextIsActive);
  }

  // --- Render (sin desmontar header durante carga — UI_STANDARDS.md) ---
  return (
    <div className="accounts-page">
      {/* Header */}
      <header className="page-header">
        <div className="page-header__row">
          <div>
            <h2 className="page-header__title">Mis Cuentas</h2>
            <p className="page-header__subtitle">Gestiona tus billeteras y balances</p>
          </div>
          <button
            onClick={() => {
              setFormError(null);
              setShowCreateModal(true);
            }}
            className="page-header__action"
          >
            + Nueva cuenta
          </button>
        </div>
      </header>

      {/* Error global */}
      {error && (
        <div className="page-error" role="alert">{error}</div>
      )}

      {/* Selector de moneda para el resumen si el usuario tiene cuentas en múltiples divisas */}
      {currencies.length > 1 && (
        <div className="categories-filters" style={{ marginBottom: '1rem' }}>
          {currencies.map((cur) => (
            <button
              key={cur}
              type="button"
              onClick={() => setSelectedCurrency(cur)}
              className={`filter-btn ${activeCurrency === cur ? 'filter-btn--active' : ''}`}
            >
              💱 {cur}
            </button>
          ))}
        </div>
      )}

      {/* Tarjetas de resumen financiero */}
      <section className="accounts-summary">
        <article className="metric-card">
          <span className="metric-card__label">Activos ({activeCurrency})</span>
          <span className="metric-card__value metric-card__value--income">
            {formatCurrency(activeTotals.assets, activeCurrency, { showCode: true })}
          </span>
        </article>
        <article className="metric-card">
          <span className="metric-card__label">Deudas ({activeCurrency})</span>
          <span className="metric-card__value metric-card__value--expense">
            {formatCurrency(activeTotals.debts, activeCurrency, { showCode: true })}
          </span>
        </article>
        <article className="metric-card">
          <span className="metric-card__label">Patrimonio Neto ({activeCurrency})</span>
          <span className={`metric-card__value ${activeTotals.netWorth >= 0 ? 'metric-card__value--income' : 'metric-card__value--expense'}`}>
            {formatCurrency(activeTotals.netWorth, activeCurrency, { showCode: true })}
          </span>
        </article>
      </section>

      {/* Lista de cuentas activas */}
      {loading ? (
        <div className="loading-state" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
          Cargando cuentas...
        </div>
      ) : activeAccounts.length === 0 && archivedAccounts.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon">🏦</span>
          <h3 className="empty-state__title">No tienes cuentas aún</h3>
          <p className="empty-state__text">
            Crea tu primera cuenta para empezar a registrar tus finanzas.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="empty-state__action"
          >
            + Crear mi primera cuenta
          </button>
        </div>
      ) : (
        <>
          {activeAccounts.length > 0 && (
            <section className="accounts-grid">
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
            <div style={{ marginTop: '2rem' }}>
              <button
                type="button"
                onClick={() => setShowArchived((prev) => !prev)}
                className={`filter-btn ${showArchived ? 'filter-btn--active' : ''}`}
                style={{ marginBottom: '1rem' }}
              >
                📦 {showArchived ? 'Ocultar' : 'Mostrar'} cuentas archivadas ({archivedAccounts.length})
              </button>

              {showArchived && (
                <section className="accounts-grid">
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
        </>
      )}

      {/* Modal: Crear cuenta */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Nueva Cuenta"
        animation="top"
      >
        {formError && (
          <div className="page-error" role="alert">{formError}</div>
        )}
        <AccountForm
          onSubmit={handleCreate}
          loading={formLoading}
          onCancel={() => setShowCreateModal(false)}
        />
      </Modal>

      {/* Modal: Editar cuenta */}
      <Modal
        isOpen={!!editingAccount}
        onClose={() => setEditingAccount(null)}
        title="Editar Cuenta"
        animation="right"
      >
        {formError && (
          <div className="page-error" role="alert">{formError}</div>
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
