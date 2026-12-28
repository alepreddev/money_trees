/**
 * validators.js — Motor centralizado de validación y sanitización para Money Trees.
 *
 * Previene inyección de datos maliciosos, errores de coma flotante, desbordamientos numéricos,
 * fechas inexistentes en calendario y condiciones lógicas inválidas antes de enviar peticiones a Supabase.
 */

import { roundMoney } from '@/lib/currency';

/**
 * Sanitiza y valida cadenas de texto (nombres, descripciones, títulos).
 */
export function sanitizeText(value, { maxLen = 150, minLen = 1, fieldName = 'El campo' } = {}) {
  if (value === null || value === undefined) {
    return { isValid: false, value: '', error: `${fieldName} es requerido.` };
  }

  // Convertir a texto, eliminar caracteres de control no imprimibles y espacios en extremos
  const cleaned = String(value)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();

  if (cleaned.length < minLen) {
    return {
      isValid: false,
      value: cleaned,
      error: `${fieldName} debe tener al menos ${minLen} carácter(es).`,
    };
  }

  if (cleaned.length > maxLen) {
    return {
      isValid: false,
      value: cleaned.slice(0, maxLen),
      error: `${fieldName} no puede exceder los ${maxLen} caracteres.`,
    };
  }

  return { isValid: true, value: cleaned, error: null };
}

/**
 * Parsea de forma estricta un string numérico soportando convenciones de punto/coma
 * (ej: "10.50", "10,50", "1,250.50", "1.250,50", "-500") y rechazando basura como "123abc".
 * Devuelve NaN si el formato no es válido.
 */
function parseStrictAmount(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : NaN;
  }

  if (typeof raw !== 'string') {
    return NaN;
  }

  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed || !/^[+-]?[\d.,]+$/.test(trimmed)) {
    return NaN;
  }

  const sign = trimmed.startsWith('-') ? -1 : 1;
  const unsigned = trimmed.replace(/^[+-]/, '');
  if (!unsigned || !/^\d/.test(unsigned) || !/\d$/.test(unsigned)) {
    return NaN;
  }

  const hasDot = unsigned.includes('.');
  const hasComma = unsigned.includes(',');

  let normalizedStr = unsigned;

  if (hasDot && hasComma) {
    const lastDot = unsigned.lastIndexOf('.');
    const lastComma = unsigned.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Formato europeo/latino: 1.250,50
      if (!/^\d{1,3}(\.\d{3})*,\d+$/.test(unsigned)) return NaN;
      normalizedStr = unsigned.replace(/\./g, '').replace(',', '.');
    } else {
      // Formato anglosajón: 1,250.50
      if (!/^\d{1,3}(,\d{3})*\.\d+$/.test(unsigned)) return NaN;
      normalizedStr = unsigned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const commaCount = (unsigned.match(/,/g) || []).length;
    if (commaCount === 1) {
      const [intPart, fracPart] = unsigned.split(',');
      if (fracPart.length === 1 || fracPart.length === 2) {
        // Coma decimal: "10,5" o "10,50"
        normalizedStr = `${intPart}.${fracPart}`;
      } else if (/^\d{1,3}$/.test(intPart) && fracPart.length === 3) {
        // Separador de miles: "1,000"
        normalizedStr = `${intPart}${fracPart}`;
      } else {
        return NaN;
      }
    } else {
      // Múltiples comas solo válidas como miles: "1,000,000"
      if (!/^\d{1,3}(,\d{3})+$/.test(unsigned)) return NaN;
      normalizedStr = unsigned.replace(/,/g, '');
    }
  } else if (hasDot) {
    const dotCount = (unsigned.match(/\./g) || []).length;
    if (dotCount === 1) {
      // Punto decimal estándar: "10.50", "10.5", "10.500"
      normalizedStr = unsigned;
    } else {
      // Múltiples puntos solo válidos como miles: "1.000.000"
      if (!/^\d{1,3}(\.\d{3})+$/.test(unsigned)) return NaN;
      normalizedStr = unsigned.replace(/\./g, '');
    }
  }

  const parsed = Number(normalizedStr);
  return Number.isFinite(parsed) ? sign * parsed : NaN;
}

/**
 * Valida y normaliza montos numéricos (ingresos, gastos, saldos, metas).
 */
export function validateAmount(
  value,
  { min = 0.01, max = 999999999.99, allowZero = false, allowNegative = false, fieldName = 'El monto' } = {}
) {
  if (value === null || value === undefined || value === '') {
    return { isValid: false, value: 0, error: `${fieldName} es requerido.` };
  }

  const num = parseStrictAmount(value);

  if (Number.isNaN(num) || !Number.isFinite(num)) {
    return { isValid: false, value: 0, error: `${fieldName} debe ser un número válido.` };
  }

  // Redondear a máximo 2 decimales de forma segura
  const normalized = roundMoney(num);

  if (!allowNegative && normalized < 0) {
    return { isValid: false, value: normalized, error: `${fieldName} no puede ser un valor negativo.` };
  }

  if (!allowZero && normalized === 0) {
    return { isValid: false, value: 0, error: `${fieldName} debe ser mayor a 0.` };
  }

  if (!allowNegative && !allowZero && normalized < min) {
    return {
      isValid: false,
      value: normalized,
      error: `${fieldName} debe ser de al menos ${min.toLocaleString('es-ES')}.`,
    };
  }

  if (Math.abs(normalized) > max) {
    return {
      isValid: false,
      value: normalized,
      error: `${fieldName} supera el límite máximo permitido (${max.toLocaleString('es-ES')}).`,
    };
  }

  return { isValid: true, value: normalized, error: null };
}

/**
 * Valida fechas en formato ISO YYYY-MM-DD verificando existencia real en calendario
 * (rechaza fechas imposibles como 2026-02-31 en lugar de hacer rollover silencioso).
 */
export function validateDate(dateStr, { minYear = 1970, maxYear = 2035, fieldName = 'La fecha' } = {}) {
  if (!dateStr || typeof dateStr !== 'string') {
    return { isValid: false, value: '', error: `${fieldName} es requerida.` };
  }

  const cleaned = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleaned);
  if (!match) {
    return { isValid: false, value: cleaned, error: `${fieldName} no tiene un formato válido (YYYY-MM-DD).` };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return { isValid: false, value: cleaned, error: `${fieldName} es una fecha inválida en el calendario.` };
  }

  const dateObj = new Date(year, month - 1, day);
  if (
    Number.isNaN(dateObj.getTime()) ||
    dateObj.getFullYear() !== year ||
    dateObj.getMonth() + 1 !== month ||
    dateObj.getDate() !== day
  ) {
    return { isValid: false, value: cleaned, error: `${fieldName} es una fecha inválida en el calendario.` };
  }

  if (year < minYear || year > maxYear) {
    return { isValid: false, value: cleaned, error: `${fieldName} debe estar entre el año ${minYear} y ${maxYear}.` };
  }

  return { isValid: true, value: cleaned, error: null };
}

/**
 * Valida lógica relacional de transferencias entre cuentas (incluyendo coincidencia de moneda).
 */
export function validateTransfer(fromAccountId, toAccountId, fromCurrency = null, toCurrency = null) {
  if (!fromAccountId || !toAccountId) {
    return { isValid: false, error: 'Debes seleccionar tanto la cuenta de origen como la de destino.' };
  }

  if (fromAccountId === toAccountId) {
    return { isValid: false, error: 'La cuenta de origen y la cuenta de destino no pueden ser la misma.' };
  }

  if (fromCurrency && toCurrency && fromCurrency.toUpperCase() !== toCurrency.toUpperCase()) {
    return {
      isValid: false,
      error: `No se permiten transferencias entre cuentas de distinta moneda (${fromCurrency} → ${toCurrency}).`,
    };
  }

  return { isValid: true, error: null };
}

/**
 * Valida formato básico de correo electrónico.
 */
export function validateEmail(email) {
  if (!email || typeof email !== 'string') {
    return { isValid: false, value: '', error: 'El correo electrónico es requerido.' };
  }

  const cleaned = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(cleaned)) {
    return { isValid: false, value: cleaned, error: 'Por favor, ingresa un correo electrónico válido.' };
  }

  return { isValid: true, value: cleaned, error: null };
}
