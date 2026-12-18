/**
 * date.js — Utilidades de fecha en hora LOCAL (evita bugs de desfase UTC).
 */

export const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export const MONTH_SHORT_NAMES = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

/**
 * Devuelve una fecha en formato ISO YYYY-MM-DD usando la zona horaria LOCAL del dispositivo.
 * Evita que `new Date().toISOString().split('T')[0]` avance al día siguiente por la noche en América.
 */
export function getLocalDateISO(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calcula el rango [startDate, endDate] (YYYY-MM-DD) de un mes/año dado (month 1-12).
 */
export function getMonthDateRange(year, month) {
  const paddedMonth = String(month).padStart(2, '0');
  const startDate = `${year}-${paddedMonth}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${paddedMonth}-${String(lastDay).padStart(2, '0')}`;
  return { startDate, endDate };
}

/**
 * Devuelve el nombre del mes en español (monthNumber: 1-12).
 */
export function getMonthName(monthNumber) {
  return MONTH_NAMES[monthNumber - 1] || '';
}

/**
 * Formatea una fecha ISO YYYY-MM-DD como día y mes corto en español (ej. "18 dic").
 */
export function formatShortDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}
