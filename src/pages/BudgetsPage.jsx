import { useState, useMemo } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  PieChart,
  Plus,
  Scale,
  Target,
} from 'lucide-react';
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
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toast } from '@/lib/toast';
import { DEFAULT_CURRENCY, formatCurrency } from '@/lib/currency';
import { MONTH_NAMES } from '@/lib/date';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

export default function BudgetsPage() {
  const { preferredCurrency } = useAuth();
  const [activeTab, setActiveTab] = useState('budgets');
  const [selectedCurrency, setSelectedCurrency] = useState(null);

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

  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  async function handleBudgetSubmit(data) {
    setFormLoading(true);
    const { error } = await upsertBudget(data);
    setFormLoading(false);

    if (error) {
      Toast.show(getFriendlyErrorMessage(error, 'Error al guardar presupuesto'), { status: 'error' });
    } else {
      Toast.show('¡Presupuesto actualizado con éxito!', { status: 'success' });
      setShowBudgetModal(false);
      setEditingBudget(null);
    }
  }

  async function handleGoalSubmit(data) {
    setFormLoading(true);
    const result = editingGoal
      ? await updateGoal(editingGoal.id, data)
      : await createGoal(data);
    setFormLoading(false);

    if (result.error) {
      Toast.show(getFriendlyErrorMessage(result.error, 'Error al guardar meta'), { status: 'error' });
    } else {
      Toast.show(editingGoal ? 'Meta actualizada con éxito' : '¡Meta creada con éxito!', {
        status: 'success',
      });
      setShowGoalModal(false);
      setEditingGoal(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Estabilidad & Presupuestos
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Controla tus techos de gasto, planifica metas de ahorro y evita sobrecostos
          </p>
        </div>

        {activeTab === 'budgets' && (
          <Button
            size="sm"
            onClick={() => {
              setEditingBudget(null);
              setShowBudgetModal(true);
            }}
          >
            <Plus className="size-4" />
            <span>Nuevo presupuesto</span>
          </Button>
        )}

        {activeTab === 'goals' && (
          <Button
            size="sm"
            onClick={() => {
              setEditingGoal(null);
              setShowGoalModal(true);
            }}
          >
            <Plus className="size-4" />
            <span>Nueva meta</span>
          </Button>
        )}
      </header>

      {/* Radix Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full sm:w-fit overflow-x-auto">
          <TabsTrigger value="budgets">
            <PieChart className="size-3.5" />
            <span>Presupuestos</span>
          </TabsTrigger>
          <TabsTrigger value="rule">
            <Scale className="size-3.5" />
            <span>Asistente 50/30/20</span>
          </TabsTrigger>
          <TabsTrigger value="goals">
            <Target className="size-3.5" />
            <span>Metas & Emergencia</span>
          </TabsTrigger>
        </TabsList>

        {/* PESTAÑA 1: PRESUPUESTOS */}
        <TabsContent value="budgets" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={goToPreviousMonth}
                aria-label="Mes anterior"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <button
                type="button"
                onClick={goToCurrentMonth}
                title="Volver al mes actual"
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <Calendar className="size-3.5 text-muted-foreground" />
                <span>{MONTH_NAMES[month - 1]}</span>
                <span className="text-muted-foreground font-normal">{year}</span>
              </button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={goToNextMonth}
                aria-label="Mes siguiente"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>

            {budgetCurrencies.length > 1 && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1">
                {budgetCurrencies.map((cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setSelectedCurrency(cur)}
                    className={cn(
                      'rounded-md px-3 py-1 text-xs font-medium transition-all cursor-pointer',
                      activeCurrency === cur
                        ? 'bg-background text-foreground shadow-xs font-semibold dark:bg-zinc-900'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {cur}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Resumen Global del Mes */}
          <Card className="p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Consumo Total del Período ({activeCurrency})
              </span>
              <span className="text-lg font-bold tabular-nums text-foreground">
                {formatCurrency(activeTotals.totalSpentInBudgets, activeCurrency, { showCode: true })}{' '}
                <span className="text-muted-foreground font-normal text-sm">
                  / {formatCurrency(activeTotals.totalLimit, activeCurrency, { showCode: true })}
                </span>
              </span>
            </div>
            <Progress
              value={Math.min(100, activeTotals.percentage)}
              className="h-2.5"
              indicatorClassName={cn(
                activeTotals.percentage > 100
                  ? 'bg-expense'
                  : activeTotals.percentage > 80
                    ? 'bg-warning'
                    : 'bg-foreground'
              )}
            />
          </Card>

          {budgetsLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              <span>Cargando presupuestos del mes...</span>
            </div>
          ) : filteredBudgets.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center space-y-3">
              <div className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
                <PieChart className="size-5" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">Sin presupuestos definidos</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  No tienes techos de gasto para {MONTH_NAMES[month - 1]} {year}.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setEditingBudget(null);
                  setShowBudgetModal(true);
                }}
              >
                <Plus className="size-4" />
                <span>Crear primer presupuesto</span>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredBudgets.map((b) => (
                <BudgetCard
                  key={b.id}
                  budget={b}
                  onEdit={(item) => setEditingBudget(item)}
                  onDelete={deleteBudget}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* PESTAÑA 2: ASISTENTE 50/30/20 */}
        <TabsContent value="rule" className="space-y-4">
          {budgetCurrencies.length > 1 && (
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1">
              {budgetCurrencies.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setSelectedCurrency(cur)}
                  className={cn(
                    'rounded-md px-3 py-1 text-xs font-medium transition-all cursor-pointer',
                    activeCurrency === cur
                      ? 'bg-background text-foreground shadow-xs font-semibold dark:bg-zinc-900'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {cur}
                </button>
              ))}
            </div>
          )}
          <Assistant503020
            actualIncome={incomeByCurrency[activeCurrency] || 0}
            totalBudgetLimit={activeTotals.totalLimit}
            currency={activeCurrency}
          />
        </TabsContent>

        {/* PESTAÑA 3: METAS DE AHORRO */}
        <TabsContent value="goals">
          {goalsLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              <span>Cargando metas de ahorro...</span>
            </div>
          ) : goals.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center space-y-3">
              <div className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
                <Target className="size-5" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">Sin metas de ahorro</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Crea tu fondo de emergencia o planifica tus ahorros a futuro.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setEditingGoal(null);
                  setShowGoalModal(true);
                }}
              >
                <Plus className="size-4" />
                <span>Crear mi primera meta</span>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
        </TabsContent>
      </Tabs>

      {/* Modal Presupuesto */}
      <Modal
        isOpen={showBudgetModal || !!editingBudget}
        onClose={() => {
          setShowBudgetModal(false);
          setEditingBudget(null);
        }}
        title={editingBudget ? 'Editar Techo de Gasto' : 'Nuevo Presupuesto Mensual'}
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

      {/* Modal Meta */}
      <Modal
        isOpen={showGoalModal}
        onClose={() => {
          setShowGoalModal(false);
          setEditingGoal(null);
        }}
        title={editingGoal ? 'Editar Meta de Ahorro' : 'Nueva Meta o Fondo'}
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
