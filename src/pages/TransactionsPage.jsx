import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTransactions } from '@/hooks/useTransactions';
import { useAccounts } from '@/hooks/useAccounts';
import TransactionCard from '@/components/TransactionCard';
import TransactionForm from '@/components/TransactionForm';
import Modal from '@/components/Modal';
import { Toast } from '@/lib/alerts/alerts';
import { DEFAULT_CURRENCY, formatCurrency } from '@/lib/currency';
import { getMonthName } from '@/lib/date';
import { getFriendlyErrorMessage } from '@/lib/errors';
import '@/styles/transactions.css';

/**
 * TransactionsPage — Página de historial y gestión de flujo de caja (multimoneda).
 */
export default function TransactionsPage() {
  const { preferredCurrency } = useAuth();
  const {
    transactions,
    loading,
    error,
    filters,
    setFilters,
    summaryByCurrency,
    summaryCurrencies,
    hasMore,
    loadMore,
    createTransaction,
    deleteTransaction,
    goToPreviousMonth,
    goToNextMonth,
    goToCurrentMonth,
  } = useTransactions();

  const { accounts } = useAccounts();
  const [selectedCurrency, setSelectedCurrency] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  const activeCurrency =
    selectedCurrency && summaryCurrencies.includes(selectedCurrency)
      ? selectedCurrency
      : summaryCurrencies[0] || preferredCurrency || DEFAULT_CURRENCY;

  const activeSummary = summaryByCurrency[activeCurrency] || {
    currency: activeCurrency,
    totalIncome: 0,
    totalExpense: 0,
    netCashFlow: 0,
    txCount: 0,
  };

  // Handler para crear desde el modal
  async function handleCreate(data) {
    setFormLoading(true);
    setFormError(null);

    const { error: insertError } = await createTransaction(data);

    if (insertError) {
      const msg = getFriendlyErrorMessage(insertError, 'No se pudo registrar el movimiento.');
      setFormError(msg);
      Toast.show(msg, { type: 'ios', status: 'error' });
      setFormLoading(false);
      return { error: insertError };
    }

    setFormLoading(false);
    setShowModal(false);
    Toast.show('Movimiento registrado con éxito', { type: 'ios', status: 'success' });
    return { error: null };
  }

  return (
    <div className="transactions-page">
      {/* Header */}
      <header className="page-header">
        <div className="page-header__row">
          <div>
            <h2 className="page-header__title">Flujo de Caja</h2>
            <p className="page-header__subtitle">
              Historial detallado de ingresos, gastos y transferencias
            </p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="page-header__action"
          >
            + Nueva transacción
          </button>
        </div>
      </header>

      {error && <div className="page-error" role="alert">{error}</div>}

      {/* Navegador de mes y año */}
      <div className="tx-month-nav">
        <button onClick={goToPreviousMonth} className="tx-month-nav__btn" aria-label="Mes anterior">
          ←
        </button>
        <div className="tx-month-nav__current" onClick={goToCurrentMonth} title="Volver al mes actual">
          <span className="tx-month-nav__month">{getMonthName(filters.month)}</span>
          <span className="tx-month-nav__year">{filters.year}</span>
        </div>
        <button onClick={goToNextMonth} className="tx-month-nav__btn" aria-label="Mes siguiente">
          →
        </button>
      </div>

      {/* Selector de moneda para el resumen si el periodo tiene movimientos en varias divisas */}
      {summaryCurrencies.length > 1 && (
        <div className="categories-filters" style={{ marginBottom: '1rem' }}>
          {summaryCurrencies.map((cur) => (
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

      {/* Resumen financiero exacto del periodo (calculado por RPC en DB) */}
      <section className="dashboard-metrics">
        <article className="metric-card">
          <span className="metric-card__label">Ingresos ({activeCurrency})</span>
          <span className="metric-card__value metric-card__value--income">
            +{formatCurrency(activeSummary.totalIncome, activeCurrency, { showCode: true })}
          </span>
        </article>
        <article className="metric-card">
          <span className="metric-card__label">Gastos ({activeCurrency})</span>
          <span className="metric-card__value metric-card__value--expense">
            -{formatCurrency(activeSummary.totalExpense, activeCurrency, { showCode: true })}
          </span>
        </article>
        <article className="metric-card">
          <span className="metric-card__label">Flujo Neto ({activeCurrency})</span>
          <span className={`metric-card__value ${activeSummary.netCashFlow >= 0 ? 'metric-card__value--income' : 'metric-card__value--expense'}`}>
            {activeSummary.netCashFlow >= 0 ? '+' : ''}{formatCurrency(activeSummary.netCashFlow, activeCurrency, { showCode: true })}
          </span>
        </article>
      </section>

      {/* Barra de filtros */}
      <div className="tx-filters">
        {/* Filtro por tipo */}
        <div className="categories-filters" style={{ margin: 0 }}>
          <button
            onClick={() => setFilters((prev) => ({ ...prev, type: null }))}
            className={`filter-btn ${!filters.type ? 'filter-btn--active' : ''}`}
          >
            Todos
          </button>
          <button
            onClick={() => setFilters((prev) => ({ ...prev, type: 'income' }))}
            className={`filter-btn ${filters.type === 'income' ? 'filter-btn--active filter-btn--income' : ''}`}
          >
            ↑ Ingresos
          </button>
          <button
            onClick={() => setFilters((prev) => ({ ...prev, type: 'expense' }))}
            className={`filter-btn ${filters.type === 'expense' ? 'filter-btn--active filter-btn--expense' : ''}`}
          >
            ↓ Gastos
          </button>
          <button
            onClick={() => setFilters((prev) => ({ ...prev, type: 'transfer' }))}
            className={`filter-btn ${filters.type === 'transfer' ? 'filter-btn--active' : ''}`}
          >
            ⇄ Transferencias
          </button>
        </div>

        {/* Filtro por cuenta */}
        <select
          value={filters.accountId || ''}
          onChange={(e) => setFilters((prev) => ({ ...prev, accountId: e.target.value || null }))}
          className="entity-form__select tx-account-filter"
        >
          <option value="">Todas las cuentas</option>
          {accounts.map((acc) => (
            <option key={acc.id} value={acc.id}>
              {acc.icon} {acc.name}
            </option>
          ))}
        </select>
      </div>

      {/* Lista de transacciones */}
      {loading ? (
        <div className="loading-state" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
          Cargando movimientos de {getMonthName(filters.month)}...
        </div>
      ) : transactions.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon">📝</span>
          <h3 className="empty-state__title">Sin movimientos este mes</h3>
          <p className="empty-state__text">
            No hay transacciones registradas en {getMonthName(filters.month)} de {filters.year} con los filtros seleccionados.
          </p>
          <button
            onClick={() => setShowModal(true)}
            className="empty-state__action"
          >
            + Registrar movimiento
          </button>
        </div>
      ) : (
        <div className="tx-list">
          {transactions.map((tx) => (
            <TransactionCard
              key={tx.id}
              transaction={tx}
              onDelete={deleteTransaction}
            />
          ))}
          {hasMore && (
            <div style={{ textAlign: 'center', marginTop: '1.5rem', marginBottom: '2rem' }}>
              <button
                onClick={loadMore}
                style={{
                  padding: '0.75rem 2rem',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: '600',
                  background: 'var(--color-surface-raised)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text)',
                  cursor: 'pointer',
                  boxShadow: 'var(--shadow-sm)',
                  transition: 'var(--transition-base)',
                }}
              >
                ↓ Cargar más movimientos
              </button>
            </div>
          )}
        </div>
      )}

      {/* Modal para nueva transacción */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Nuevo Movimiento"
        animation="bottom"
      >
        {formError && <div className="page-error" role="alert">{formError}</div>}
        <TransactionForm
          onSubmit={handleCreate}
          loading={formLoading}
          onCancel={() => setShowModal(false)}
        />
      </Modal>
    </div>
  );
}
