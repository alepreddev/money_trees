import { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  Home,
  Scale,
  Target,
  Zap,
} from 'lucide-react';
import { DEFAULT_CURRENCY, formatCurrency, getCurrencySymbol, normalizeCurrency } from '@/lib/currency';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export default function Assistant503020({
  actualIncome = 0,
  totalBudgetLimit = 0,
  currency = DEFAULT_CURRENCY,
}) {
  const activeCurrency = normalizeCurrency(currency, DEFAULT_CURRENCY);
  const [income, setIncome] = useState(actualIncome > 0 ? actualIncome : 2500);
  const userEditedRef = useRef(false);
  const prevCurrencyRef = useRef(activeCurrency);

  useEffect(() => {
    if (prevCurrencyRef.current !== activeCurrency) {
      prevCurrencyRef.current = activeCurrency;
      userEditedRef.current = false;
      setIncome(actualIncome > 0 ? actualIncome : 2500);
    }
  }, [activeCurrency, actualIncome]);

  useEffect(() => {
    if (!userEditedRef.current && actualIncome > 0) {
      setIncome(actualIncome);
    }
  }, [actualIncome]);

  const parsedIncome = Math.max(0, Number(income) || 0);
  const needsLimit = parsedIncome * 0.50;
  const wantsLimit = parsedIncome * 0.30;
  const savingsLimit = parsedIncome * 0.20;
  const recommendedSpendingCap = needsLimit + wantsLimit;
  const hasBudgetComparison = totalBudgetLimit > 0 && parsedIncome > 0;
  const isOverSuggestedCap = hasBudgetComparison && totalBudgetLimit > recommendedSpendingCap;

  const buckets = [
    {
      title: 'Necesidades Básicas',
      tag: '50% Máximo',
      amount: needsLimit,
      desc: 'Gastos indispensables para vivir: Vivienda, Alimentación, Salud, Servicios básicos y Transporte.',
      Icon: Home,
    },
    {
      title: 'Estilo de Vida y Deseos',
      tag: '30% Flexible',
      amount: wantsLimit,
      desc: 'Gastos discrecionales para disfrutar: Entretenimiento, Restaurantes, Ropa, Suscripciones y Ocio.',
      Icon: Film,
    },
    {
      title: 'Ahorro e Inversión',
      tag: '20% Mínimo',
      amount: savingsLimit,
      desc: 'Construcción patrimonial: Fondo de Emergencia, Inversiones, Jubilación y Metas a largo plazo.',
      Icon: Target,
    },
  ];

  return (
    <Card className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-5 border-b border-border">
        <div className="space-y-1.5">
          <Badge variant="outline" className="gap-1">
            <Scale className="size-3" />
            <span>Metodología 50 / 30 / 20</span>
          </Badge>
          <h3 className="text-lg font-bold tracking-tight text-foreground">
            Asistente Financiero 50 / 30 / 20
          </h3>
          <p className="text-xs text-muted-foreground max-w-lg">
            Calcula la distribución saludable de tu dinero basada en tus ingresos mensuales esperados.
          </p>
        </div>

        <div className="space-y-1.5 min-w-[240px]">
          <Label htmlFor="expected-income">Ingreso Mensual Esperado ({activeCurrency})</Label>
          <div className="relative flex items-center">
            <span className="absolute left-3 text-xs font-semibold text-muted-foreground">
              {getCurrencySymbol(activeCurrency)}
            </span>
            <Input
              id="expected-income"
              type="number"
              step="50"
              min="0"
              value={income}
              onChange={(e) => {
                userEditedRef.current = true;
                setIncome(e.target.value);
              }}
              className="pl-7 tabular-nums"
            />
          </div>
          {actualIncome > 0 && (
            <button
              type="button"
              onClick={() => {
                userEditedRef.current = false;
                setIncome(actualIncome);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <Zap className="size-3" />
              <span>
                Usar ingresos reales ({formatCurrency(actualIncome, activeCurrency, { showCode: true })})
              </span>
            </button>
          )}
        </div>
      </div>

      {hasBudgetComparison && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-xs',
            isOverSuggestedCap
              ? 'border-rose-500/30 bg-expense-subtle text-foreground'
              : 'border-emerald-500/30 bg-income-subtle text-foreground'
          )}
        >
          <span className="inline-flex items-center gap-2">
            {isOverSuggestedCap ? (
              <AlertTriangle className="size-4 text-expense shrink-0" />
            ) : (
              <CheckCircle2 className="size-4 text-income shrink-0" />
            )}
            <span>
              <strong>Presupuestos asignados este mes:</strong>{' '}
              <span className="tabular-nums">
                {formatCurrency(totalBudgetLimit, activeCurrency, { showCode: true })}
              </span>
            </span>
          </span>
          <span className="text-muted-foreground tabular-nums">
            Techo sugerido de gasto (80%):{' '}
            <strong className="text-foreground">
              {formatCurrency(recommendedSpendingCap, activeCurrency, { showCode: true })}
            </strong>
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {buckets.map((bucket) => {
          const Icon = bucket.Icon;
          return (
            <div
              key={bucket.title}
              className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground">
                  <Icon className="size-4" strokeWidth={1.75} />
                </div>
                <Badge variant="default">{bucket.tag}</Badge>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-foreground">{bucket.title}</h4>
                <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-foreground">
                  {formatCurrency(bucket.amount, activeCurrency, { showCode: true })}
                </p>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{bucket.desc}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
