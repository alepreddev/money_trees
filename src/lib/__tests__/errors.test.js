import { describe, it, expect } from 'vitest';
import { getFriendlyErrorMessage } from '@/lib/errors';

describe('getFriendlyErrorMessage', () => {
  it('translates FK 23503 violations for accounts and categories', () => {
    const accMsg = getFriendlyErrorMessage({
      code: '23503',
      message: 'update or delete on table "accounts" violates foreign key constraint "transactions_account_id_fkey"',
    });
    expect(accMsg.toLowerCase()).toContain('archivarla');

    const catMsg = getFriendlyErrorMessage({
      code: '23503',
      message: 'update or delete on table "categories" violates foreign key constraint "transactions_category_id_fkey"',
    });
    expect(catMsg.toLowerCase()).toContain('categoría');
  });

  it('translates unique 23505, check 23514 and RLS 42501 violations', () => {
    expect(
      getFriendlyErrorMessage({
        code: '23505',
        message: 'duplicate key value violates unique constraint "uq_budgets_user_category_period_currency"',
      }).toLowerCase()
    ).toContain('presupuesto');

    expect(
      getFriendlyErrorMessage({
        code: '23514',
        message: 'new row violates check constraint "chk_transactions_amount"',
      }).toLowerCase()
    ).toContain('monto');

    expect(
      getFriendlyErrorMessage({
        code: '42501',
        message: 'new row violates row-level security policy for table "transactions"',
      }).toLowerCase()
    ).toContain('seguridad');
  });

  it('translates network errors and preserves custom trigger messages', () => {
    expect(
      getFriendlyErrorMessage({ message: 'TypeError: Failed to fetch' }).toLowerCase()
    ).toContain('conexión');

    expect(
      getFriendlyErrorMessage({
        message: 'No se permiten transferencias entre cuentas de distinta moneda (USD vs COP)',
      })
    ).toBe('No se permiten transferencias entre cuentas de distinta moneda (USD vs COP)');
  });
});
