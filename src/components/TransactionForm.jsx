import { useState, useEffect, useMemo } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react';
import { useAccounts } from '@/hooks/useAccounts';
import { useCategories } from '@/hooks/useCategories';
import { DEFAULT_CURRENCY, getCurrencySymbol, normalizeCurrency } from '@/lib/currency';
import { getLocalDateISO } from '@/lib/date';
import { validateAmount, sanitizeText, validateDate, validateTransfer } from '@/lib/validators';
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
import { EntityIcon } from '@/components/ui/entity-icon';
import { cn } from '@/lib/utils';

export default function TransactionForm({
  onSubmit,
  loading = false,
  onCancel,
  defaultType = 'expense',
}) {
  const { activeAccounts: accounts } = useAccounts();
  const { incomeCategories, expenseCategories } = useCategories();

  const [type, setType] = useState(defaultType);
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(() => getLocalDateISO());

  const availableCategories = type === 'income' ? incomeCategories : expenseCategories;

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === accountId) || null,
    [accounts, accountId]
  );

  const selectedCurrency = normalizeCurrency(selectedAccount?.currency, DEFAULT_CURRENCY);

  const destinationAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          a.id !== accountId &&
          normalizeCurrency(a.currency, DEFAULT_CURRENCY) === selectedCurrency
      ),
    [accounts, accountId, selectedCurrency]
  );

  useEffect(() => {
    if (accounts.length > 0 && !accountId) {
      setAccountId(accounts[0].id);
    }
  }, [accounts, accountId]);

  useEffect(() => {
    setCategoryId('');
    setToAccountId('');
  }, [type]);

  useEffect(() => {
    if (toAccountId && !destinationAccounts.some((a) => a.id === toAccountId)) {
      setToAccountId('');
    }
  }, [destinationAccounts, toAccountId]);

  async function handleSubmit(e) {
    e.preventDefault();

    const amountVal = validateAmount(amount, { fieldName: 'El monto' });
    if (!amountVal.isValid) {
      Toast.show(amountVal.error, { status: 'error' });
      return;
    }

    if (!accountId) {
      Toast.show('Debes seleccionar una cuenta de origen.', { status: 'error' });
      return;
    }

    if (type === 'transfer') {
      const toAccount = accounts.find((a) => a.id === toAccountId);
      const transferVal = validateTransfer(
        accountId,
        toAccountId,
        selectedAccount?.currency,
        toAccount?.currency
      );
      if (!transferVal.isValid) {
        Toast.show(transferVal.error, { status: 'error' });
        return;
      }
    } else if (!categoryId) {
      Toast.show('Debes seleccionar una categoría para clasificar el movimiento.', { status: 'error' });
      return;
    }

    const dateVal = validateDate(transactionDate, { fieldName: 'La fecha de transacción' });
    if (!dateVal.isValid) {
      Toast.show(dateVal.error, { status: 'error' });
      return;
    }

    let cleanDesc = '';
    if (description && description.trim()) {
      const descVal = sanitizeText(description, { maxLen: 150, fieldName: 'La descripción' });
      if (!descVal.isValid) {
        Toast.show(descVal.error, { status: 'error' });
        return;
      }
      cleanDesc = descVal.value;
    }

    const result = await onSubmit({
      type,
      amount: amountVal.value,
      account_id: accountId,
      to_account_id: type === 'transfer' ? toAccountId : null,
      category_id: type !== 'transfer' ? categoryId : null,
      description: cleanDesc,
      transaction_date: dateVal.value,
    });

    if (result !== false && !result?.error) {
      setAmount('');
      setDescription('');
      setCategoryId('');
      setToAccountId('');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Selector segmentado de tipo */}
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted/60 p-1">
        <button
          type="button"
          onClick={() => setType('expense')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-all cursor-pointer',
            type === 'expense'
              ? 'bg-background text-expense font-semibold shadow-xs dark:bg-zinc-900'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <ArrowDownLeft className="size-3.5" />
          <span>Gasto</span>
        </button>
        <button
          type="button"
          onClick={() => setType('income')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-all cursor-pointer',
            type === 'income'
              ? 'bg-background text-income font-semibold shadow-xs dark:bg-zinc-900'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <ArrowUpRight className="size-3.5" />
          <span>Ingreso</span>
        </button>
        <button
          type="button"
          onClick={() => setType('transfer')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-all cursor-pointer',
            type === 'transfer'
              ? 'bg-background text-foreground font-semibold shadow-xs dark:bg-zinc-900'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <ArrowLeftRight className="size-3.5" />
          <span>Transferencia</span>
        </button>
      </div>

      {/* Monto destacado */}
      <div className="space-y-1.5">
        <Label htmlFor="tx-amount">Monto ({selectedCurrency})</Label>
        <div className="flex items-center gap-2 rounded-xl border border-input bg-background px-3.5 py-2 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40 dark:bg-zinc-950/60">
          <span className="text-xl font-semibold text-muted-foreground select-none">
            {getCurrencySymbol(selectedCurrency)}
          </span>
          <input
            id="tx-amount"
            type="number"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            required
            autoFocus
            className="w-full bg-transparent text-2xl font-bold tracking-tight tabular-nums text-foreground outline-none placeholder:text-muted-foreground/60"
          />
          <span className="text-xs font-medium text-muted-foreground shrink-0">
            {selectedCurrency}
          </span>
        </div>
      </div>

      {/* Cuenta origen */}
      <div className="space-y-1.5">
        <Label htmlFor="tx-account">{type === 'transfer' ? 'Desde' : 'Cuenta'}</Label>
        <Select value={accountId || undefined} onValueChange={setAccountId}>
          <SelectTrigger id="tx-account">
            <SelectValue placeholder="Selecciona una cuenta" />
          </SelectTrigger>
          <SelectContent>
            {accounts.map((acc) => (
              <SelectItem key={acc.id} value={acc.id}>
                <span className="inline-flex items-center gap-2">
                  <EntityIcon name={acc.icon} fallback="landmark" className="size-3.5" />
                  <span>{acc.name}</span>
                  <span className="text-muted-foreground">({acc.currency || 'USD'})</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Cuenta destino (solo transfers) */}
      {type === 'transfer' && (
        <div className="space-y-1.5">
          <Label htmlFor="tx-to-account">Hacia</Label>
          <Select
            value={toAccountId || undefined}
            onValueChange={setToAccountId}
            disabled={destinationAccounts.length === 0}
          >
            <SelectTrigger id="tx-to-account">
              <SelectValue placeholder="Selecciona cuenta destino" />
            </SelectTrigger>
            <SelectContent>
              {destinationAccounts.map((acc) => (
                <SelectItem key={acc.id} value={acc.id}>
                  <span className="inline-flex items-center gap-2">
                    <EntityIcon name={acc.icon} fallback="landmark" className="size-3.5" />
                    <span>{acc.name}</span>
                    <span className="text-muted-foreground">({acc.currency || 'USD'})</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedAccount && destinationAccounts.length === 0 && (
            <p className="text-[11px] text-expense">
              No tienes otra cuenta en {selectedCurrency}. Las transferencias solo están permitidas entre cuentas de la misma moneda.
            </p>
          )}
        </div>
      )}

      {/* Categoría (solo income/expense) */}
      {type !== 'transfer' && (
        <div className="space-y-1.5">
          <Label htmlFor="tx-category">Categoría</Label>
          <Select value={categoryId || undefined} onValueChange={setCategoryId}>
            <SelectTrigger id="tx-category">
              <SelectValue placeholder="Selecciona categoría" />
            </SelectTrigger>
            <SelectContent>
              {availableCategories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  <span className="inline-flex items-center gap-2">
                    <EntityIcon name={cat.icon} fallback="tag" className="size-3.5" />
                    <span>{cat.name}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Descripción y Fecha */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="tx-description">
            Descripción <span className="text-muted-foreground font-normal">(opcional)</span>
          </Label>
          <Input
            id="tx-description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="¿En qué fue?"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tx-date">Fecha</Label>
          <Input
            id="tx-date"
            type="date"
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
            required
          />
        </div>
      </div>

      {/* Botones */}
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={loading || !amount || !accountId}>
          {loading ? 'Guardando...' : 'Registrar'}
        </Button>
      </div>
    </form>
  );
}
