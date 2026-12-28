import { useState } from 'react';
import { Banknote, CreditCard, Landmark, PiggyBank } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { SUPPORTED_CURRENCIES } from '@/lib/currency';
import { ACCOUNT_ICON_KEYS, resolveIconKey } from '@/lib/icons';
import { sanitizeText, validateAmount } from '@/lib/validators';
import { Toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { IconPicker } from '@/components/ui/entity-icon';
import { cn } from '@/lib/utils';

const ACCOUNT_TYPES = [
  { value: 'cash', label: 'Efectivo', iconKey: 'banknote', Icon: Banknote, description: 'Dinero en mano' },
  { value: 'checking', label: 'Cuenta Corriente', iconKey: 'landmark', Icon: Landmark, description: 'Cuenta bancaria principal' },
  { value: 'savings', label: 'Ahorro', iconKey: 'piggy-bank', Icon: PiggyBank, description: 'Cuenta de ahorros' },
  { value: 'credit_card', label: 'Tarjeta de Crédito', iconKey: 'credit-card', Icon: CreditCard, description: 'Línea de crédito (permite deuda)' },
];

export default function AccountForm({ onSubmit, initialData = null, loading = false, onCancel }) {
  const { preferredCurrency } = useAuth();
  const [name, setName] = useState(initialData?.name || '');
  const [type, setType] = useState(initialData?.type || 'checking');
  const [balance, setBalance] = useState(initialData?.balance?.toString() || '0');
  const [currency, setCurrency] = useState(initialData?.currency || preferredCurrency || 'USD');
  const [icon, setIcon] = useState(() => resolveIconKey(initialData?.icon, 'landmark'));

  function handleSubmit(e) {
    e.preventDefault();

    const nameVal = sanitizeText(name, { maxLen: 50, fieldName: 'El nombre de la cuenta' });
    if (!nameVal.isValid) {
      Toast.show(nameVal.error, { status: 'error' });
      return;
    }

    const balanceVal = validateAmount(balance, {
      allowZero: true,
      allowNegative: true,
      fieldName: 'El saldo inicial',
    });
    if (!balanceVal.isValid) {
      Toast.show(balanceVal.error, { status: 'error' });
      return;
    }

    onSubmit({
      name: nameVal.value,
      type,
      balance: balanceVal.value,
      currency,
      icon,
      color: initialData?.color || '#18181b',
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Nombre */}
      <div className="space-y-1.5">
        <Label htmlFor="account-name">Nombre de la cuenta</Label>
        <Input
          id="account-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej: Banco Principal"
          required
        />
      </div>

      {/* Tipo de cuenta */}
      <div className="space-y-1.5">
        <Label>Tipo de cuenta</Label>
        <div className="grid grid-cols-2 gap-2">
          {ACCOUNT_TYPES.map((item) => {
            const Icon = item.Icon;
            const isSelected = type === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setType(item.value);
                  setIcon(item.iconKey);
                }}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-all cursor-pointer',
                  isSelected
                    ? 'border-app-accent-border bg-app-accent-subtle text-foreground'
                    : 'border-border bg-background hover:bg-muted/50 text-foreground dark:bg-zinc-950/60'
                )}
              >
                <div className="flex items-center gap-2">
                  <Icon
                    className={cn('size-4', isSelected ? 'text-app-accent-text' : 'text-muted-foreground')}
                    strokeWidth={1.75}
                  />
                  <span className="text-xs font-semibold">{item.label}</span>
                </div>
                <span className="text-[11px] text-muted-foreground">{item.description}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Moneda y Balance */}
      <div className="space-y-1.5">
        <Label htmlFor="account-balance">
          {initialData ? 'Balance actual' : 'Balance inicial'}
        </Label>
        <div className="flex gap-2">
          <Select value={currency} onValueChange={setCurrency}>
            <SelectTrigger className="w-28 shrink-0" aria-label="Moneda">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SUPPORTED_CURRENCIES.map((cur) => (
                <SelectItem key={cur.code} value={cur.code}>
                  {cur.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            id="account-balance"
            type="number"
            step="0.01"
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            placeholder="0.00"
            className="tabular-nums"
          />
        </div>
        {type === 'credit_card' && (
          <p className="text-[11px] text-muted-foreground">
            Para tarjetas de crédito: ingresa 0 si no tienes deuda, o un número negativo si debes.
          </p>
        )}
      </div>

      {/* Icono monocromático */}
      <div className="space-y-1.5">
        <Label>Icono</Label>
        <IconPicker
          options={ACCOUNT_ICON_KEYS}
          value={icon}
          onChange={setIcon}
          fallback="landmark"
        />
      </div>

      {/* Acciones */}
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={loading || !name.trim()}>
          {loading ? 'Guardando...' : initialData ? 'Actualizar' : 'Crear cuenta'}
        </Button>
      </div>
    </form>
  );
}
