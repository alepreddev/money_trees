import { useState } from 'react';
import { Lock, Pencil, Trash2 } from 'lucide-react';
import ConfirmModal from '@/components/ConfirmModal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EntityIcon } from '@/components/ui/entity-icon';
import { Toast } from '@/lib/toast';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

export default function CategoryCard({ category, onEdit, onDelete }) {
  const [showConfirm, setShowConfirm] = useState(false);
  const isSystem = category.is_system;

  async function handleDeleteConfirm() {
    const result = await onDelete(category.id);
    if (result?.error) {
      Toast.show(getFriendlyErrorMessage(result.error, 'No se pudo eliminar la categoría.'), {
        status: 'error',
        duration: 4500,
      });
    } else {
      Toast.show(`Categoría "${category.name}" eliminada`, { status: 'success' });
    }
  }

  return (
    <>
      <article
        className={cn(
          'flex items-center justify-between gap-3 rounded-2xl bg-card px-5 py-3.5 transition-colors hover:bg-card-hover',
          isSystem && 'opacity-85'
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          <EntityIcon name={category.icon} fallback="tag" className="size-4 text-foreground" />
          <div className="min-w-0">
            <h4 className="truncate text-sm font-medium text-foreground">{category.name}</h4>
            <span
              className={cn(
                'text-[11px] font-medium',
                category.type === 'income' ? 'text-income' : 'text-expense'
              )}
            >
              {category.type === 'income' ? 'Ingreso' : 'Gasto'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isSystem && (
            <Badge variant="outline" className="gap-1">
              <Lock className="size-2.5" />
              <span>Sistema</span>
            </Badge>
          )}
          {!isSystem && onEdit && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => onEdit(category)}
              aria-label={`Editar ${category.name}`}
              title="Editar categoría"
            >
              <Pencil className="size-3.5" />
            </Button>
          )}
          {!isSystem && onDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setShowConfirm(true)}
              aria-label={`Eliminar ${category.name}`}
              title="Eliminar categoría"
              className="hover:text-rose-600 hover:bg-rose-500/10"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      </article>

      <ConfirmModal
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar categoría?"
        message={`¿Estás seguro de eliminar la categoría "${category.name}"?`}
        confirmText="Eliminar"
      />
    </>
  );
}
