/**
 * finance.js — Reglas contables puras y agregaciones multimoneda.
 *
 * Convención contable única:
 * - Cualquier cuenta con balance >= 0 aporta a `assets` (incluyendo tarjetas con saldo a favor).
 * - Cualquier cuenta con balance < 0 aporta `Math.abs(balance)` a `debts` (tarjetas con deuda o cuentas sobregiradas).
 * - Siempre se cumple: netWorth === roundMoney(assets - debts) === sum(balance) dentro de cada moneda.
 */

import { DEFAULT_CURRENCY, normalizeCurrency, roundMoney } from '@/lib/currency';

/**
 * Calcula activos, deudas y patrimonio neto agrupados estrictamente por moneda.
 * Nunca suma monedas distintas 1:1.
 *
 * @param {Array<{ balance: number|string, currency?: string }>} accounts
 * @returns {Record<string, { currency: string, assets: number, debts: number, netWorth: number }>}
 */
export function calculateTotalsByCurrency(accounts = []) {
  const byCurrency = {};

  for (const account of accounts) {
    const currency = normalizeCurrency(account?.currency, DEFAULT_CURRENCY);
    if (!byCurrency[currency]) {
      byCurrency[currency] = { currency, assets: 0, debts: 0, netWorth: 0 };
    }

    const bal = roundMoney(account?.balance);
    if (bal < 0) {
      byCurrency[currency].debts = roundMoney(byCurrency[currency].debts + Math.abs(bal));
    } else {
      byCurrency[currency].assets = roundMoney(byCurrency[currency].assets + bal);
    }
    byCurrency[currency].netWorth = roundMoney(
      byCurrency[currency].assets - byCurrency[currency].debts
    );
  }

  return byCurrency;
}

/**
 * Devuelve una lista deduplicada y ordenada de monedas activas,
 * priorizando la moneda preferida del usuario si está presente.
 *
 * @param {string[]} currencies
 * @param {string} [preferredCurrency='USD']
 * @returns {string[]}
 */
export function getOrderedCurrencies(currencies = [], preferredCurrency = DEFAULT_CURRENCY) {
  const pref = normalizeCurrency(preferredCurrency, DEFAULT_CURRENCY);
  const unique = new Set(
    currencies
      .filter(Boolean)
      .map((c) => normalizeCurrency(c, pref))
  );

  if (unique.size === 0) {
    return [pref];
  }

  const list = Array.from(unique).sort();
  if (unique.has(pref)) {
    return [pref, ...list.filter((c) => c !== pref)];
  }
  return list;
}

/**
 * Devuelve un objeto vacío de totales para una moneda dada.
 */
export function emptyAccountTotals(currency = DEFAULT_CURRENCY) {
  return {
    currency: normalizeCurrency(currency),
    assets: 0,
    debts: 0,
    netWorth: 0,
  };
}
