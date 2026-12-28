import { describe, it, expect } from 'vitest';
import {
  DEFAULT_CURRENCY,
  SUPPORTED_CURRENCIES,
  formatCurrency,
  getCurrencyConfig,
  getCurrencySymbol,
  normalizeCurrency,
  roundMoney,
} from '@/lib/currency';

describe('currency utils', () => {
  it('exposes supported currencies with valid ISO codes', () => {
    const codes = SUPPORTED_CURRENCIES.map((c) => c.code);
    expect(codes).toEqual(expect.arrayContaining(['USD', 'EUR', 'COP', 'MXN', 'ARS']));
    for (const c of SUPPORTED_CURRENCIES) {
      expect(c.code).toMatch(/^[A-Z]{3}$/);
    }
  });

  it('normalizes currency codes and falls back safely', () => {
    expect(normalizeCurrency(' cop ')).toBe('COP');
    expect(normalizeCurrency('eur')).toBe('EUR');
    expect(normalizeCurrency('', 'MXN')).toBe('MXN');
    expect(normalizeCurrency(null)).toBe(DEFAULT_CURRENCY);
    expect(normalizeCurrency('TOOLONG', 'USD')).toBe('USD');
  });

  it('rounds floating-point arithmetic accurately without -0', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(19.999)).toBe(20);
    expect(roundMoney(-0)).toBe(0);
    expect(Object.is(roundMoney(-0), -0)).toBe(false);
    expect(roundMoney('not-a-number')).toBe(0);
  });

  it('returns symbols and fallback configs for unknown ISO codes', () => {
    expect(getCurrencySymbol('EUR')).toBe('€');
    expect(getCurrencySymbol('USD')).toBe('$');
    expect(getCurrencyConfig('GBP').code).toBe('GBP');
  });

  it('formats currencies cleanly and appends ISO code when showCode is enabled', () => {
    const usd = formatCurrency(1250.5, 'USD', { showCode: true });
    const cop = formatCurrency(50000, 'COP', { showCode: true });
    const eur = formatCurrency(99.9, 'EUR');

    expect(usd).toContain('USD');
    expect(usd).toContain('1,250.50');
    expect(cop).toContain('COP');
    expect(eur).toContain('€');
  });
});
