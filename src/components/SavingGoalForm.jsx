import { useState, useEffect } from 'react';
import { AlertCircle, Shield } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { SUPPORTED_CURRENCIES } from '@/lib/currency';
import { GOAL_ICON_KEYS, resolveIconKey } from '@/lib/icons';
import { sanitizeText, validateAmount, validateDate } from '@/lib/validators';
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

export default function SavingGoalForm({ initialData, onSubmit, loading, onCancel }) {
  const { preferredCurrency } = useAuth();
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [currency, setCurrency] = useState(initialData?.currency || preferredCurrency || 'USD');
  const [targetDate, setTargetDate] = useState('');
  const [icon, setIcon] = useState(() => resolveIconKey(initialData?.icon, 'target'));
  const [isEmergencyFund, setIsEmergencyFund] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setTargetAmount(initialData.target_amount?.toString() || '');
      setCurrentAmount(initialData.current_amount !== undefined ? String(initialData.current_amount) : '0');
      setCurrency(initialData.currency || preferredCurrency || 'USD');
      setTargetDate(initialData.target_date || '');
      setIcon(resolveIconKey(initialData.icon, 'target'));
      setIsEmergencyFund(Boolean(initialData.is_emergency_fund));
    } else {
      setName('');
      setTargetAmount('');
      setCurrentAmount('0');
      setCurrency(preferredCurrency || 'USD');
      setTargetDate('');
      setIcon('target');
      setIsEmergencyFund(false);
    }
  }, [initialData, preferredCurrency]);

  function handleEmergencyToggle(checked) {
    setIsEmergencyFund(checked);
    if (checked && !name) {
      setName('Fondo de Emergencia (6 Meses)');
      setIcon('shield');
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    const nameVal = sanitizeText(name, { maxLen: 50, fieldName: 'El nombre de la meta' });
    if (!nameVal.isValid) {
      setError(nameVal.error);
      Toast.show(nameVal.error, { status: 'error' });
      return;
    }

    const tVal = validateAmount(targetAmount, { fieldName: 'El objetivo de ahorro' });
    if (!tVal.isValid) {
      setError(tVal.error);
      Toast.show(tVal.error, { status: 'error' });
      return;
    }

    const cVal = validateAmount(currentAmount, {
      allowZero: true,
      fieldName: 'El monto acumulado actual',
    });
    if (!cVal.isValid) {
      setError(cVal.error);
      Toast.show(cVal.error, { status: 'error' });
      return;
    }

    let validDate = null;
    if (targetDate && targetDate.trim()) {
      const dateVal = validateDate(targetDate, { fieldName: 'La fecha objetivo' });
      if (!dateVal.isValid) {
        setError(dateVal.error);
        Toast.show(dateVal.error, { status: 'error' });
        return;
      }
      validDate = dateVal.value;
    }

    onSubmit({
      name: nameVal.value,
      target_amount: tVal.value,
      current_amount: cVal.value,
      currency,
      target_date: validDate,
      icon,
      color: initialData?.color || '#18181b',
      is_emergency_fund: isEmergencyFund,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-expense-subtle px-3 py-2 text-xs text-expense"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3.5 space-y-1">
        <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={isEmergencyFund}
            onChange={(e) => handleEmergencyToggle(e.target.checked)}
            disabled={loading}
            className="rounded border-input accent-primary cursor-pointer"
          />
          <Shield className="size-3.5" />
          <span>¿Es un Fondo de Emergencia?</span>
        </label>
        <p className="text-[11px] text-muted-foreground pl-5">
          Prioriza tu estabilidad reservando de 3 a 6 meses de tus gastos vitales fijos.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="goal-name">Nombre de la Meta</Label>
        <Input
          id="goal-name"
          type="text"
          placeholder="Ej: Vacaciones, Auto nuevo..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={loading}
          required
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="goal-currency">Moneda</Label>
          <Select value={currency} onValueChange={setCurrency} disabled={loading}>
            <SelectTrigger id="goal-currency">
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
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="goal-target">Objetivo ({currency})</Label>
          <Input
            id="goal-target"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="3000.00"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
            disabled={loading}
            className="tabular-nums"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="goal-current">Inicial ({currency})</Label>
          <Input
            id="goal-current"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={currentAmount}
            onChange={(e) => setCurrentAmount(e.target.value)}
            disabled={loading || !!initialData}
            className="tabular-nums"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="goal-date">
          Fecha Límite <span className="text-muted-foreground font-normal">(Opcional)</span>
        </Label>
        <Input
          id="goal-date"
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
          disabled={loading}
        />
      </div>

      <div className="space-y-1.5">
        <Label>Icono</Label>
        <IconPicker
          options={GOAL_ICON_KEYS}
          value={icon}
          onChange={setIcon}
          fallback="target"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={loading || !name.trim()}>
          {loading ? 'Guardando...' : initialData ? 'Actualizar meta' : 'Crear meta'}
        </Button>
      </div>
    </form>
  );
}
