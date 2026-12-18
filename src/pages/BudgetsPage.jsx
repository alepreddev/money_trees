import { useState, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useBudgets } from '@/hooks/useBudgets';
import { useSavingGoals } from '@/hooks/useSavingGoals';
import { useCategories } from '@/hooks/useCategories';
import BudgetCard from '@/components/BudgetCard';
import BudgetForm from '@/components/BudgetForm';
import Assistant503020 from '@/components/Assistant503020';
import SavingGoalCard from '@/components/SavingGoalCard';
import SavingGoalForm from '@/components/SavingGoalForm';
import Modal from '@/components/Modal';
import { Toast } from '@/lib/alerts/alerts';
import { DEFAULT_CURRENCY, formatCurrency } from '@/lib/currency';
import { MONTH_NAMES } from '@/lib/date';
import { getFriendlyErrorMessage } from '@/lib/errors';
import '@/styles/budgets.css';

/**
 * BudgetsPage — Vista de Presupuestos Mensuales, Asistente 50/30/20 y Metas de Ahorro (multimoneda).
 */
export default function BudgetsPage() {
  const { preferredCurrency } = useAuth();
  const [activeTab, setActiveTab] = useState('budgets'); // 'budgets' | 'rule' | 'goals'
  const [selectedCurrency, setSelectedCurrency] = useState(null);

  // Hooks de datos
  const {
    month,
    year,
    budgets,
    currencies: budgetCurrencies,
    totalsByCurrency,
    incomeByCurrency,
    loading: budgetsLoading,
    upsertBudget,
    deleteBudget,
    goToPreviousMonth,
    goToNextMonth,
    goToCurrentMonth,
  } = useBudgets();

  const {
    goals,
    loading: goalsLoading,
    createGoal,
    updateGoal,
    addContribution,
    deleteGoal,
  } = useSavingGoals();

  const { categories, loading: categoriesLoading } = useCategories();

  const activeCurrency =
    selectedCurrency && budgetCurrencies.includes(selectedCurrency)
      ? selectedCurrency
      : budgetCurrencies[0] || preferredCurrency || DEFAULT_CURRENCY;

  const filteredBudgets = useMemo(
    () =>
      budgetCurrencies.length > 1
        ? budgets.filter((b) => b.currency === activeCurrency)
        : budgets,
    [budgets, budgetCurrencies.length, activeCurrency]
  );

  const activeTotals = totalsByCurrency[activeCurrency] || {
    currency: activeCurrency,
    totalLimit: 0,
    totalSpentInBudgets: 0,
    percentage: 0,
  };

  // Estados modales
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  // --- Handlers Presupuestos ---
  async function handleBudgetSubmit(data) {
    setFormLoading(true);
    const { error } = await upsertBudget(data);
    setFormLoading(false);

    if (error) {
      Toast.show(getFriendlyErrorMessage(error, 'Error al guardar presupuesto'), { type: 'ios', status: 'error' });
    } else {
      Toast.show('¡Presupuesto actualizado con éxito!', { type: 'ios', status: 'success' });
      setShowBudgetModal(false);
      setEditingBudget(null);
    }
  }

  // --- Handlers Metas de Ahorro ---
  async function handleGoalSubmit(data) {
    setFormLoading(true);
    let result;
    if (editingGoal) {
      result = await updateGoal(editingGoal.id, data);
    } else {
      result = await createGoal(data);
    }
    setFormLoading(false);

    if (result.error) {
      Toast.show(getFriendlyErrorMessage(result.error, 'Error al guardar meta'), { type: 'ios', status: 'error' });
    } else {
      Toast.show(editingGoal ? 'Meta actualizada con éxito' : '¡Meta creada con éxito!', {
        type: 'ios',
        status: 'success',
      });
      setShowGoalModal(false);
      setEditingGoal(null);
    }
  }

  return (
    <div className="budgets-page">
      {/* Encabezado Principal estandarizado */}
      <header className="page-header">
        <div className="page-header__row">
          <div>
            <h2 className="page-header__title">Estabilidad & Presupuestos</h2>
            <p className="page-header__subtitle">
              Controla tus techos de gasto, planifica tus metas y evita sobrecostos
            </p>
          </div>

          {activeTab === 'budgets' && (
            <button
              onClick={() => {
                setEditingBudget(null);
                setShowBudgetModal(true);
              }}
              className="page-header__action"
            >
              + Nuevo Presupuesto
            </button>
          )}

          {activeTab === 'goals' && (
            <button
              onClick={() => {
                setEditingGoal(null);
                setShowGoalModal(true);
              }}
              className="page-header__action"
            >
              + Nueva Meta / Fondo
            </button>
          )}
        </div>
      </header>

      {/* Navegación por pestañas estilo cápsula */}
      <div className="categories-filters" style={{ marginBottom: '2rem' }}>
        <button
          onClick={() => setActiveTab('budgets')}
          className={`filter-btn ${activeTab === 'budgets' ? 'filter-btn--active' : ''}`}
        >
          📊 Presupuestos Mensuales
        </button>
        <button
          onClick={() => setActiveTab('rule')}
          className={`filter-btn ${activeTab === 'rule' ? 'filter-btn--active' : ''}`}
        >
          🧠 Asistente 50/30/20
        </button>
        <button
          onClick={() => setActiveTab('goals')}
          className={`filter-btn ${activeTab === 'goals' ? 'filter-btn--active' : ''}`}
        >
          🎯 Metas & Fondo de Emergencia
        </button>
      </div>

      {/* ================= PESTAÑA 1: PRESUPUESTOS ================= */}
      {activeTab === 'budgets' && (
        <section className="tab-pane">
          {/* Navegador de mes y año estándar */}
          <div className="tx-month-nav">
            <button onClick={goToPreviousMonth} className="tx-month-nav__btn" aria-label="Mes anterior">
              ←
            </button>
            <div className="tx-month-nav__current" onClick={goToCurrentMonth} title="Volver al mes actual">
              <span className="tx-month-nav__month">{MONTH_NAMES[month - 1]}</span>
              <span className="tx-month-nav__year">{year}</span>
            </div>
            <button onClick={goToNextMonth} className="tx-month-nav__btn" aria-label="Mes siguiente">
              →
            </button>
          </div>

          {/* Selector de moneda para presupuestos si existen en varias divisas */}
          {budgetCurrencies.length > 1 && (
            <div className="categories-filters" style={{ marginBottom: '1.25rem' }}>
              {budgetCurrencies.map((cur) => (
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

          {/* Tarjeta de Resumen Global del Mes */}
          <div
            className="budget-summary-banner"
            style={{
              backgroundColor: 'var(--color-surface)',
              padding: '1.5rem',
              borderRadius: 'var(--radius-lg)',
              marginBottom: '2rem',
              border: '1px solid var(--color-border)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span style={{ fontWeight: 600, color: 'var(--color-text-secondary)', fontSize: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Consumo Total del Período ({activeCurrency})
              </span>
              <span style={{ fontWeight: 800, fontSize: '1.25rem', color: 'var(--color-text)' }}>
                {formatCurrency(activeTotals.totalSpentInBudgets, activeCurrency, { showCode: true })} / {formatCurrency(activeTotals.totalLimit, activeCurrency, { showCode: true })}
              </span>
            </div>
            <div className="budget-card__progress-bar" style={{ height: '12px' }}>
              <div
                className="budget-card__progress-fill"
                style={{
                  width: `${Math.min(100, activeTotals.percentage)}%`,
                  backgroundColor: activeTotals.percentage > 100 ? '#ef4444' : activeTotals.percentage > 80 ? '#f59e0b' : '#10b981',
                }}
              />
            </div>
          </div>

          {/* Grid de Presupuestos */}
          {budgetsLoading ? (
            <div className="loading-state" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
              Cargando presupuestos del mes...
            </div>
          ) : filteredBudgets.length === 0 ? (
            <div className="empty-state" style={{ textAlign: 'center', padding: '4rem 1rem', background: 'var(--color-surface)', borderRadius: 'var(--radius-lg)', border: '1px dashed var(--color-border)' }}>
              <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>📊</span>
              <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--color-text)' }}>Sin presupuestos definidos</h3>
              <p style={{ color: 'var(--color-text-secondary)', margin: '0 0 1.5rem 0' }}>
                No tienes techos de gasto para {MONTH_NAMES[month - 1]} {year}.
              </p>
              <button
                onClick={() => {
                  setEditingBudget(null);
                  setShowBudgetModal(true);
                }}
                className="entity-form__btn entity-form__btn--primary"
              >
                + Crear Primer Presupuesto
              </button>
            </div>
          ) : (
            <div className="accounts-grid">
              {filteredBudgets.map((b) => (
                <BudgetCard
                  key={b.id}
                  budget={b}
                  onEdit={(item) => {
                    setEditingBudget(item);
                  }}
                  onDelete={deleteBudget}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================= PESTAÑA 2: ASISTENTE 50/30/20 ================= */}
      {activeTab === 'rule' && (
        <section className="tab-pane">
          {budgetCurrencies.length > 1 && (
            <div className="categories-filters" style={{ marginBottom: '1.25rem' }}>
              {budgetCurrencies.map((cur) => (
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
          <Assistant503020
            actualIncome={incomeByCurrency[activeCurrency] || 0}
            totalBudgetLimit={activeTotals.totalLimit}
            currency={activeCurrency}
          />
        </section>
      )}

      {/* ================= PESTAÑA 3: METAS Y FONDO ================= */}
      {activeTab === 'goals' && (
        <section className="tab-pane">
          {goalsLoading ? (
            <div className="loading-state" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
              Cargando metas de ahorro...
            </div>
          ) : goals.length === 0 ? (
            <div className="empty-state" style={{ textAlign: 'center', padding: '4rem 1rem', background: 'var(--color-surface)', borderRadius: 'var(--radius-lg)', border: '1px dashed var(--color-border)' }}>
              <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>🎯</span>
              <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--color-text)' }}>Sin metas de ahorro</h3>
              <p style={{ color: 'var(--color-text-secondary)', margin: '0 0 1.5rem 0' }}>
                Crea tu fondo de emergencia o planifica tus ahorros a futuro.
              </p>
              <button
                onClick={() => {
                  setEditingGoal(null);
                  setShowGoalModal(true);
                }}
                className="entity-form__btn entity-form__btn--primary"
              >
                + Crear Mi Primera Meta
              </button>
            </div>
          ) : (
            <div className="accounts-grid">
              {goals.map((g) => (
                <SavingGoalCard
                  key={g.id}
                  goal={g}
                  onEdit={(item) => {
                    setEditingGoal(item);
                    setShowGoalModal(true);
                  }}
                  onDelete={deleteGoal}
                  onContribute={addContribution}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* --- Modal: Crear / Editar Presupuesto --- */}
      <Modal
        isOpen={showBudgetModal || !!editingBudget}
        onClose={() => {
          setShowBudgetModal(false);
          setEditingBudget(null);
        }}
        title={editingBudget ? 'Editar Techo de Gasto' : 'Nuevo Presupuesto Mensual'}
        animation="top"
      >
        <BudgetForm
          categories={categories}
          initialData={editingBudget}
          defaultCurrency={activeCurrency}
          onSubmit={handleBudgetSubmit}
          loading={formLoading || categoriesLoading}
          onCancel={() => {
            setShowBudgetModal(false);
            setEditingBudget(null);
          }}
        />
      </Modal>

      {/* --- Modal: Crear / Editar Meta de Ahorro --- */}
      <Modal
        isOpen={showGoalModal}
        onClose={() => {
          setShowGoalModal(false);
          setEditingGoal(null);
        }}
        title={editingGoal ? 'Editar Meta de Ahorro' : 'Nueva Meta o Fondo'}
        animation="bottom"
      >
        <SavingGoalForm
          initialData={editingGoal}
          onSubmit={handleGoalSubmit}
          loading={formLoading}
          onCancel={() => {
            setShowGoalModal(false);
            setEditingGoal(null);
          }}
        />
      </Modal>
    </div>
  );
}
