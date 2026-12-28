import { describe, it, expect } from 'vitest';
import {
  calculateTotalsByCurrency,
  emptyAccountTotals,
  getOrderedCurrencies,
} from '@/lib/finance';

describe('finance accounting rules', () => {
  it('handles credit card debts, positive credit balances, overdrawn accounts and isolates currencies', () => {
    const totals = calculateTotalsByCurrency([
      { type: 'checking', balance: 1000, currency: 'USD' },
      { type: 'credit_card', balance: -250.5, currency: 'USD' }, // deuda
      { type: 'credit_card', balance: 50, currency: 'USD' },     // saldo a favor = activo
      { type: 'checking', balance: -20, currency: 'USD' },       // sobregiro = deuda
      { type: 'savings', balance: 500000, currency: 'COP' },
      { type: 'credit_card', balance: -100000, currency: 'COP' },
    ]);

    expect(totals.USD).toEqual({
      currency: 'USD',
      assets: 1050,
      debts: 270.5,
      netWorth: 779.5,
    });

    expect(totals.COP).toEqual({
      currency: 'COP',
      assets: 500000,
      debts: 100000,
      netWorth: 400000,
    });
  });

  it('avoids floating point drift across many small balances', () => {
    const totals = calculateTotalsByCurrency([
      { type: 'cash', balance: 0.1, currency: 'USD' },
      { type: 'cash', balance: 0.2, currency: 'USD' },
      { type: 'credit_card', balance: -0.05, currency: 'USD' },
    ]);

    expect(totals.USD).toEqual({
      currency: 'USD',
      assets: 0.3,
      debts: 0.05,
      netWorth: 0.25,
    });
  });

  it('orders currencies putting preferredCurrency first and falling back cleanly', () => {
    expect(getOrderedCurrencies(['COP', 'EUR', 'USD', 'COP'], 'COP')).toEqual(['COP', 'EUR', 'USD']);
    expect(getOrderedCurrencies(['COP', 'EUR', 'USD'], 'USD')).toEqual(['USD', 'COP', 'EUR']);
    expect(getOrderedCurrencies([], 'EUR')).toEqual(['EUR']);
    expect(emptyAccountTotals('cop')).toEqual({
      currency: 'COP',
      assets: 0,
      debts: 0,
      netWorth: 0,
    });
  });
});
