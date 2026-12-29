/**
 * icons.js — Registro puro de claves de iconos monocromáticos Lucide y mapa de compatibilidad
 * para emojis heredados almacenados en Supabase (`accounts.icon`, `categories.icon`, `saving_goals.icon`).
 */

export const LEGACY_EMOJI_TO_ICON = {
  // Cuentas
  '💵': 'banknote',
  '🏦': 'landmark',
  '🐷': 'piggy-bank',
  '💳': 'credit-card',
  '💰': 'wallet',
  '🪙': 'coins',
  '💎': 'gem',
  '📦': 'package',
  // Categorías de ingreso
  '💼': 'briefcase',
  '💻': 'laptop',
  '📈': 'trending-up',
  '🎁': 'gift',
  '🏆': 'trophy',
  '📊': 'bar-chart',
  '🤝': 'handshake',
  // Categorías de gasto
  '🍔': 'utensils',
  '🚗': 'car',
  '🏠': 'home',
  '🏡': 'home',
  '💡': 'zap',
  '🏥': 'heart-pulse',
  '📚': 'book-open',
  '🎬': 'film',
  '👕': 'shirt',
  '📱': 'smartphone',
  '📋': 'tag',
  '✈️': 'plane',
  '🎮': 'gamepad',
  '🛒': 'shopping-bag',
  '☕': 'coffee',
  // Metas y utilidades
  '🎯': 'target',
  '🛡️': 'shield',
  '🏖️': 'palmtree',
  '🚀': 'rocket',
  '🔀': 'arrow-left-right',
  '⇄': 'arrow-left-right',
  '💸': 'banknote',
};

export const ACCOUNT_ICON_KEYS = [
  'landmark',
  'banknote',
  'piggy-bank',
  'credit-card',
  'wallet',
  'coins',
  'gem',
  'package',
  'home',
  'car',
];

export const INCOME_ICON_KEYS = [
  'briefcase',
  'laptop',
  'trending-up',
  'gift',
  'banknote',
  'trophy',
  'bar-chart',
  'handshake',
];

export const EXPENSE_ICON_KEYS = [
  'utensils',
  'car',
  'home',
  'zap',
  'heart-pulse',
  'book-open',
  'film',
  'shirt',
  'smartphone',
  'tag',
  'plane',
  'gamepad',
  'shopping-bag',
  'coffee',
];

export const GOAL_ICON_KEYS = [
  'target',
  'shield',
  'palmtree',
  'car',
  'home',
  'laptop',
  'book-open',
  'trending-up',
  'rocket',
  'plane',
];

export const VALID_ICON_KEYS = new Set([
  ...ACCOUNT_ICON_KEYS,
  ...INCOME_ICON_KEYS,
  ...EXPENSE_ICON_KEYS,
  ...GOAL_ICON_KEYS,
  'arrow-left-right',
]);

export const ICON_LABELS = {
  'arrow-left-right': 'Transferencia',
  banknote: 'Efectivo',
  'bar-chart': 'Finanzas y negocios',
  'book-open': 'Educación',
  briefcase: 'Salario y trabajo',
  car: 'Transporte y vehículo',
  coffee: 'Café y salidas',
  coins: 'Monedas y cambio',
  'credit-card': 'Tarjeta de crédito',
  film: 'Entretenimiento',
  gamepad: 'Videojuegos y ocio',
  gem: 'Joyas y ahorros de valor',
  gift: 'Regalos',
  handshake: 'Comisiones y acuerdos',
  'heart-pulse': 'Salud',
  home: 'Vivienda y hogar',
  landmark: 'Banco',
  laptop: 'Freelance y tecnología',
  package: 'Paquetes y otros',
  palmtree: 'Vacaciones',
  'piggy-bank': 'Ahorro',
  plane: 'Viajes',
  rocket: 'Emprendimiento y proyectos',
  shield: 'Fondo de emergencia',
  shirt: 'Ropa y calzado',
  'shopping-bag': 'Compras',
  smartphone: 'Suscripciones y telefonía',
  tag: 'Etiqueta y otros',
  target: 'Meta de ahorro',
  'trending-up': 'Inversiones',
  trophy: 'Premios y bonos',
  utensils: 'Alimentación',
  wallet: 'Billetera',
  zap: 'Servicios y energía',
};

/**
 * Devuelve la etiqueta descriptiva en español para un icono (usada en title y aria-label).
 */
export function getIconLabel(key) {
  const resolved = resolveIconKey(key, 'tag');
  return ICON_LABELS[resolved] || 'Icono';
}

/**
 * Resuelve cualquier valor guardado en DB (clave Lucide o emoji legacy) a una clave Lucide válida.
 */
export function resolveIconKey(raw, fallback = 'tag') {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (VALID_ICON_KEYS.has(trimmed)) return trimmed;
  if (LEGACY_EMOJI_TO_ICON[trimmed]) return LEGACY_EMOJI_TO_ICON[trimmed];
  return fallback;
}
