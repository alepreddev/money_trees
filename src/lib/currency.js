/**
 * currency.js — Catálogo multimoneda, redondeo seguro y formateo centralizado.
 *
 * Única fuente de verdad para formatear y operar montos en Money Trees.
 */

export const SUPPORTED_CURRENCIES = [
  { code: 'USD', name: 'Dólar Estadounidense', symbol: '$', locale: 'en-US', minDecimals: 2, maxDecimals: 2 },
  { code: 'EUR', name: 'Euro', symbol: '€', locale: 'es-ES', minDecimals: 2, maxDecimals: 2 },
  { code: 'COP', name: 'Peso Colombiano', symbol: '$', locale: 'es-CO', minDecimals: 0, maxDecimals: 2 },
  { code: 'MXN', name: 'Peso Mexicano', symbol: '$', locale: 'es-MX', minDecimals: 2, maxDecimals: 2 },
  { code: 'ARS', name: 'Peso Argentino', symbol: '$', locale: 'es-AR', minDecimals: 2, maxDecimals: 2 },
];

const CURRENCY_MAP = Object.fromEntries(
  SUPPORTED_CURRENCIES.map((c) => [c.code, c])
);

export const DEFAULT_CURRENCY = 'USD';

/**
 * Normaliza un código de moneda a 3 letras mayúsculas con fallback seguro.
 */
export function normalizeCurrency(code, fallback = DEFAULT_CURRENCY) {
  if (typeof code === 'string' && code.trim().length === 3) {
    return code.trim().toUpperCase();
  }
  return fallback;
}

/**
 * Devuelve la configuración de una moneda soportada o un fallback genérico.
 */
export function getCurrencyConfig(code) {
  const normalized = normalizeCurrency(code);
  return (
    CURRENCY_MAP[normalized] || {
      code: normalized,
      name: normalized,
      symbol: normalized,
      locale: 'es-ES',
      minDecimals: 2,
      maxDecimals: 2,
    }
  );
}

/**
 * Devuelve el símbolo corto de la moneda (ej. '$', '€').
 */
export function getCurrencySymbol(code) {
  return getCurrencyConfig(code).symbol;
}

/**
 * Redondea un valor monetario a 2 decimales evitando derivas de coma flotante IEEE-754.
 */
export function roundMoney(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return 0;
  const rounded = Math.round((num + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Formatea un monto en su moneda correspondiente.
 * @param {number|string} amount - Valor numérico.
 * @param {string} [currency='USD'] - Código ISO-4217 (USD, COP, EUR, MXN, ARS...).
 * @param {Object} [options] - Opciones adicionales.
 * @param {boolean} [options.showCode=false] - Añadir código ISO explícito si el símbolo puede ser ambiguo.
 * @returns {string}
 */
export function formatCurrency(amount, currency = DEFAULT_CURRENCY, { showCode = false } = {}) {
  const cfg = getCurrencyConfig(currency);
  const numeric = roundMoney(amount);

  try {
    const formatted = new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency: cfg.code,
      minimumFractionDigits: cfg.minDecimals,
      maximumFractionDigits: cfg.maxDecimals,
    }).format(numeric);

    if (showCode && !formatted.includes(cfg.code)) {
      return `${formatted} ${cfg.code}`;
    }
    return formatted;
  } catch {
    return `${cfg.code} ${numeric.toFixed(2)}`;
  }
}
