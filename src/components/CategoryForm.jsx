import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { EXPENSE_ICON_KEYS, INCOME_ICON_KEYS, resolveIconKey } from '@/lib/icons';
import { sanitizeText } from '@/lib/validators';
import { Toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { IconPicker } from '@/components/ui/entity-icon';
import { cn } from '@/lib/utils';

export default function CategoryForm({
  onSubmit,
  initialData = null,
  loading = false,
  onCancel,
  fixedType = null,
}) {
  const [name, setName] = useState(initialData?.name || '');
  const [type, setType] = useState(fixedType || initialData?.type || 'expense');
  const [icon, setIcon] = useState(() =>
    resolveIconKey(initialData?.icon, (fixedType || initialData?.type) === 'income' ? 'briefcase' : 'tag')
  );

  const currentType = fixedType || type;
  const availableIcons = currentType === 'income' ? INCOME_ICON_KEYS : EXPENSE_ICON_KEYS;

  function handleSubmit(e) {
    e.preventDefault();

    const nameVal = sanitizeText(name, { maxLen: 50, fieldName: 'El nombre de la categoría' });
    if (!nameVal.isValid) {
      Toast.show(nameVal.error, { status: 'error' });
      return;
    }

    onSubmit({
      name: nameVal.value,
      type: currentType,
      icon,
      color: initialData?.color || (currentType === 'income' ? '#059669' : '#52525b'),
    });
  }

  function handleTypeChange(newType) {
    if (fixedType) return;
    setType(newType);
    setIcon(newType === 'income' ? 'briefcase' : 'tag');
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!fixedType && (
        <div className="space-y-1.5">
          <Label>Tipo de categoría</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition-all cursor-pointer',
                currentType === 'income'
                  ? 'border-emerald-500/40 bg-income-subtle text-income'
                  : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
              )}
            >
              <ArrowUpRight className="size-4" />
              <span>Ingreso</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition-all cursor-pointer',
                currentType === 'expense'
                  ? 'border-rose-500/40 bg-expense-subtle text-expense'
                  : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
              )}
            >
              <ArrowDownLeft className="size-4" />
              <span>Gasto</span>
            </button>
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="category-name">Nombre</Label>
        <Input
          id="category-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={currentType === 'income' ? 'Ej: Bonus anual' : 'Ej: Comida rápida'}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label>Icono</Label>
        <IconPicker
          options={availableIcons}
          value={icon}
          onChange={setIcon}
          fallback={currentType === 'income' ? 'briefcase' : 'tag'}
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={loading || !name.trim()}>
          {loading ? 'Guardando...' : initialData ? 'Actualizar' : 'Crear categoría'}
        </Button>
      </div>
    </form>
  );
}
