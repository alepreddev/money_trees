import { useState } from 'react';
import { AlertCircle, ArrowDownLeft, ArrowUpRight, Loader2, Plus, Tags } from 'lucide-react';
import { useCategories } from '@/hooks/useCategories';
import CategoryCard from '@/components/CategoryCard';
import CategoryForm from '@/components/CategoryForm';
import Modal from '@/components/Modal';
import { Button } from '@/components/ui/button';
import { Toast } from '@/lib/toast';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

export default function CategoriesPage() {
  const {
    categories,
    incomeCategories,
    expenseCategories,
    loading,
    error,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useCategories();

  const [activeFilter, setActiveFilter] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  const filteredCategories =
    activeFilter === 'income'
      ? incomeCategories
      : activeFilter === 'expense'
        ? expenseCategories
        : categories;

  const systemCategories = filteredCategories.filter((c) => c.is_system);
  const customCategories = filteredCategories.filter((c) => !c.is_system);

  async function handleCreate(data) {
    setFormLoading(true);
    setFormError(null);

    const { error: createError } = await createCategory(data);

    if (createError) {
      const msg = getFriendlyErrorMessage(createError, 'No se pudo crear la categoría.');
      setFormError(msg);
      Toast.show(msg, { status: 'error' });
      setFormLoading(false);
      return;
    }

    setFormLoading(false);
    setShowCreateModal(false);
    Toast.show('Categoría creada exitosamente', { status: 'success' });
  }

  async function handleUpdate(data) {
    if (!editingCategory) return;

    setFormLoading(true);
    setFormError(null);

    const { error: updateError } = await updateCategory(editingCategory.id, data);

    if (updateError) {
      const msg = getFriendlyErrorMessage(updateError, 'No se pudo actualizar la categoría.');
      setFormError(msg);
      Toast.show(msg, { status: 'error' });
      setFormLoading(false);
      return;
    }

    setFormLoading(false);
    setEditingCategory(null);
    Toast.show('Categoría actualizada', { status: 'success' });
  }

  async function handleDelete(id) {
    return deleteCategory(id);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Categorías</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Organiza tus ingresos y gastos con categorías personalizadas
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setFormError(null);
            setShowCreateModal(true);
          }}
        >
          <Plus className="size-4" />
          <span>Nueva categoría</span>
        </Button>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-expense-subtle px-3.5 py-2.5 text-xs text-expense"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
              activeFilter === 'all'
                ? 'bg-background text-foreground shadow-xs font-semibold dark:bg-zinc-900'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Todas ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('income')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
              activeFilter === 'income'
                ? 'bg-background text-income shadow-xs font-semibold dark:bg-zinc-900'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <ArrowUpRight className="size-3.5" />
            <span>Ingresos ({incomeCategories.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('expense')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
              activeFilter === 'expense'
                ? 'bg-background text-expense shadow-xs font-semibold dark:bg-zinc-900'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <ArrowDownLeft className="size-3.5" />
            <span>Gastos ({expenseCategories.length})</span>
          </button>
        </div>

        <span className="text-xs text-muted-foreground">
          {systemCategories.length} del sistema · {customCategories.length} personalizadas
        </span>
      </div>

      {/* Listado */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>Cargando categorías...</span>
        </div>
      ) : (
        <div className="space-y-6">
          {customCategories.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Mis categorías
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {customCategories.map((cat) => (
                  <CategoryCard
                    key={cat.id}
                    category={cat}
                    onEdit={(c) => {
                      setFormError(null);
                      setEditingCategory(c);
                    }}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </section>
          )}

          {systemCategories.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Categorías del sistema
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {systemCategories.map((cat) => (
                  <CategoryCard key={cat.id} category={cat} />
                ))}
              </div>
            </section>
          )}

          {filteredCategories.length === 0 && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center space-y-2">
              <div className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
                <Tags className="size-5" strokeWidth={1.75} />
              </div>
              <h3 className="text-sm font-semibold text-foreground">No hay categorías</h3>
              <p className="text-xs text-muted-foreground">
                No se encontraron categorías con este filtro.
              </p>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Nueva Categoría"
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-expense-subtle px-3 py-2 text-xs text-expense"
          >
            <AlertCircle className="size-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}
        <CategoryForm
          onSubmit={handleCreate}
          loading={formLoading}
          onCancel={() => setShowCreateModal(false)}
        />
      </Modal>

      <Modal
        isOpen={!!editingCategory}
        onClose={() => setEditingCategory(null)}
        title="Editar Categoría"
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-expense-subtle px-3 py-2 text-xs text-expense"
          >
            <AlertCircle className="size-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}
        {editingCategory && (
          <CategoryForm
            onSubmit={handleUpdate}
            initialData={editingCategory}
            fixedType={editingCategory.type}
            loading={formLoading}
            onCancel={() => setEditingCategory(null)}
          />
        )}
      </Modal>
    </div>
  );
}
