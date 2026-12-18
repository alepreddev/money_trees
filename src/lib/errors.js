/**
 * errors.js — Traducción centralizada de errores PostgreSQL / Supabase a mensajes claros en español.
 */

/**
 * Convierte un error de Supabase/PostgreSQL o de red en un mensaje entendible para el usuario.
 *
 * @param {any} error - Objeto de error devuelto por Supabase o excepción JS.
 * @param {string} [fallback='Ocurrió un error inesperado. Intenta nuevamente.'] - Mensaje de respaldo.
 * @returns {string}
 */
export function getFriendlyErrorMessage(
  error,
  fallback = 'Ocurrió un error inesperado. Intenta nuevamente.'
) {
  if (!error) return fallback;

  const code = String(error.code || '').toUpperCase();
  const rawMessage = String(error.message || '').trim();
  const details = String(error.details || '').toLowerCase();
  const lowerMsg = rawMessage.toLowerCase();

  // 23503 — Violación de clave foránea (ON DELETE RESTRICT en cuentas o categorías)
  if (code === '23503') {
    if (lowerMsg.includes('transactions_account_id_fkey') || lowerMsg.includes('transactions_to_account_id_fkey') || details.includes('accounts')) {
      return 'No puedes eliminar esta cuenta porque tiene transacciones registradas. Puedes archivarla para conservar tu historial.';
    }
    if (lowerMsg.includes('transactions_category_id_fkey') || details.includes('categories')) {
      return 'No puedes eliminar esta categoría porque tiene transacciones asociadas.';
    }
    return 'No se puede eliminar este registro porque está siendo utilizado por otros movimientos.';
  }

  // 23505 — Violación de restricción UNIQUE
  if (code === '23505') {
    if (lowerMsg.includes('budgets') || lowerMsg.includes('uq_budgets')) {
      return 'Ya existe un presupuesto para esa categoría y moneda en este mes.';
    }
    return 'Ya existe un registro idéntico.';
  }

  // 23514 — Violación de CHECK constraint
  if (code === '23514') {
    if (lowerMsg.includes('chk_transactions_transfer_logic')) {
      return 'La transferencia requiere una cuenta destino distinta a la cuenta origen.';
    }
    if (lowerMsg.includes('chk_transactions_amount') || lowerMsg.includes('chk_budgets_limit')) {
      return 'El monto debe ser mayor a 0 y no superar el límite máximo permitido.';
    }
    if (lowerMsg.includes('chk_accounts_balance_limit')) {
      return 'El saldo de la cuenta supera el límite máximo permitido por el sistema.';
    }
    return 'Los datos ingresados no cumplen las reglas de validación.';
  }

  // 42501 — Violación de política RLS / permisos
  if (code === '42501') {
    if (lowerMsg.includes('transactions')) {
      return 'Operación rechazada por seguridad: verifica que las cuentas sean tuyas, tengan la misma moneda y la categoría corresponda al tipo de movimiento.';
    }
    return 'No tienes permisos para realizar esta operación.';
  }

  // Errores de red / sin conexión
  if (
    lowerMsg.includes('failed to fetch') ||
    lowerMsg.includes('networkerror') ||
    lowerMsg.includes('load failed')
  ) {
    return 'Sin conexión con el servidor. Verifica tu internet e intenta nuevamente.';
  }

  // Mensajes explícitos lanzados por nuestros triggers/RPCs (ya vienen en español)
  if (rawMessage) {
    return rawMessage;
  }

  return fallback;
}
