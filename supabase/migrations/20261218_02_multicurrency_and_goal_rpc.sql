-- ==============================================================================
-- MIGRACIÓN 02 — Arquitectura Multimoneda, Guard de Transferencias y RPCs Atómicas
-- Archivo: supabase/migrations/20261218_02_multicurrency_and_goal_rpc.sql
-- ==============================================================================
-- Ejecutar en: Supabase → SQL Editor → New Query → Run
-- Seguro e idempotente para bases de datos existentes.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. NORMALIZACIÓN Y CONSTRAINTS DE MONEDA ISO-4217 (3 LETRAS MAYÚSCULAS)
-- ------------------------------------------------------------------------------
UPDATE public.profiles
SET preferred_currency = UPPER(BTRIM(preferred_currency))
WHERE preferred_currency IS NOT NULL;

UPDATE public.accounts
SET currency = UPPER(BTRIM(currency))
WHERE currency IS NOT NULL;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS chk_profiles_preferred_currency,
  ADD CONSTRAINT chk_profiles_preferred_currency
    CHECK (char_length(preferred_currency) = 3 AND preferred_currency = UPPER(preferred_currency));

ALTER TABLE public.accounts
  DROP CONSTRAINT IF EXISTS chk_accounts_currency,
  ADD CONSTRAINT chk_accounts_currency
    CHECK (char_length(currency) = 3 AND currency = UPPER(currency));

-- ------------------------------------------------------------------------------
-- 2. MULTIMONEDA EN BUDGETS Y SAVING_GOALS
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'budgets'
      AND column_name = 'currency'
  ) THEN
    ALTER TABLE public.budgets ADD COLUMN currency TEXT;

    UPDATE public.budgets b
    SET currency = COALESCE(p.preferred_currency, 'USD')
    FROM public.profiles p
    WHERE p.id = b.user_id
      AND b.currency IS NULL;

    UPDATE public.budgets
    SET currency = 'USD'
    WHERE currency IS NULL;

    ALTER TABLE public.budgets
      ALTER COLUMN currency SET DEFAULT 'USD',
      ALTER COLUMN currency SET NOT NULL;
  END IF;
END;
$$;

ALTER TABLE public.budgets
  DROP CONSTRAINT IF EXISTS chk_budgets_currency,
  ADD CONSTRAINT chk_budgets_currency
    CHECK (char_length(currency) = 3 AND currency = UPPER(currency));

-- Actualizar restricción UNIQUE en budgets para incluir currency
DO $$
DECLARE
  v_uq RECORD;
BEGIN
  FOR v_uq IN
    SELECT conname
    FROM pg_constraint
    WHERE contype = 'u'
      AND conrelid = 'public.budgets'::regclass
  LOOP
    EXECUTE format('ALTER TABLE public.budgets DROP CONSTRAINT IF EXISTS %I', v_uq.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.budgets
  ADD CONSTRAINT uq_budgets_user_category_period_currency
    UNIQUE (user_id, category_id, month, year, currency);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'saving_goals'
      AND column_name = 'currency'
  ) THEN
    ALTER TABLE public.saving_goals ADD COLUMN currency TEXT;

    UPDATE public.saving_goals g
    SET currency = COALESCE(p.preferred_currency, 'USD')
    FROM public.profiles p
    WHERE p.id = g.user_id
      AND g.currency IS NULL;

    UPDATE public.saving_goals
    SET currency = 'USD'
    WHERE currency IS NULL;

    ALTER TABLE public.saving_goals
      ALTER COLUMN currency SET DEFAULT 'USD',
      ALTER COLUMN currency SET NOT NULL;
  END IF;
END;
$$;

ALTER TABLE public.saving_goals
  DROP CONSTRAINT IF EXISTS chk_saving_goals_currency,
  ADD CONSTRAINT chk_saving_goals_currency
    CHECK (char_length(currency) = 3 AND currency = UPPER(currency));

-- ------------------------------------------------------------------------------
-- 3. GUARD DE MISMA MONEDA EN TRANSFERENCIAS (RLS + TRIGGERS)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "transactions_insert_own" ON public.transactions;
CREATE POLICY "transactions_insert_own"
  ON public.transactions FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
    AND (
      (
        type = 'transfer'
        AND to_account_id IS NOT NULL
        AND account_id <> to_account_id
        AND category_id IS NULL
        AND EXISTS (
          SELECT 1
          FROM public.accounts a_from
          JOIN public.accounts a_to ON a_to.id = to_account_id
          WHERE a_from.id = account_id
            AND a_from.user_id = auth.uid()
            AND a_to.user_id = auth.uid()
            AND a_from.currency = a_to.currency
        )
      )
      OR
      (
        type IN ('income', 'expense')
        AND to_account_id IS NULL
        AND category_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.categories c
          WHERE c.id = category_id
            AND c.type = transactions.type
            AND (c.is_system = TRUE OR c.user_id = auth.uid())
        )
      )
    )
  );

DROP POLICY IF EXISTS "transactions_update_own" ON public.transactions;
CREATE POLICY "transactions_update_own"
  ON public.transactions FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
    AND (
      (
        type = 'transfer'
        AND to_account_id IS NOT NULL
        AND account_id <> to_account_id
        AND category_id IS NULL
        AND EXISTS (
          SELECT 1
          FROM public.accounts a_from
          JOIN public.accounts a_to ON a_to.id = to_account_id
          WHERE a_from.id = account_id
            AND a_from.user_id = auth.uid()
            AND a_to.user_id = auth.uid()
            AND a_from.currency = a_to.currency
        )
      )
      OR
      (
        type IN ('income', 'expense')
        AND to_account_id IS NULL
        AND category_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.categories c
          WHERE c.id = category_id
            AND c.type = transactions.type
            AND (c.is_system = TRUE OR c.user_id = auth.uid())
        )
      )
    )
  );

CREATE OR REPLACE FUNCTION public.update_account_balance_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated_count INTEGER;
  v_from_currency TEXT;
  v_to_currency TEXT;
BEGIN
  IF NEW.type = 'income' THEN
    UPDATE public.accounts
    SET balance = balance + NEW.amount, updated_at = NOW()
    WHERE id = NEW.account_id AND user_id = NEW.user_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen inválida o no pertenece al usuario (%)', NEW.account_id;
    END IF;

  ELSIF NEW.type = 'expense' THEN
    UPDATE public.accounts
    SET balance = balance - NEW.amount, updated_at = NOW()
    WHERE id = NEW.account_id AND user_id = NEW.user_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen inválida o no pertenece al usuario (%)', NEW.account_id;
    END IF;

  ELSIF NEW.type = 'transfer' THEN
    PERFORM id
    FROM public.accounts
    WHERE id = ANY(ARRAY[NEW.account_id, NEW.to_account_id])
      AND user_id = NEW.user_id
    ORDER BY id
    FOR UPDATE;

    SELECT currency INTO v_from_currency
    FROM public.accounts
    WHERE id = NEW.account_id AND user_id = NEW.user_id;

    SELECT currency INTO v_to_currency
    FROM public.accounts
    WHERE id = NEW.to_account_id AND user_id = NEW.user_id;

    IF v_from_currency IS NULL THEN
      RAISE EXCEPTION 'Cuenta origen inválida o no pertenece al usuario (%)', NEW.account_id;
    END IF;

    IF v_to_currency IS NULL THEN
      RAISE EXCEPTION 'Cuenta destino inválida o no pertenece al usuario (%)', NEW.to_account_id;
    END IF;

    IF v_from_currency <> v_to_currency THEN
      RAISE EXCEPTION 'No se permiten transferencias entre cuentas de distinta moneda (% vs %)', v_from_currency, v_to_currency;
    END IF;

    UPDATE public.accounts
    SET balance = balance - NEW.amount, updated_at = NOW()
    WHERE id = NEW.account_id AND user_id = NEW.user_id;

    UPDATE public.accounts
    SET balance = balance + NEW.amount, updated_at = NOW()
    WHERE id = NEW.to_account_id AND user_id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_account_balance_on_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated_count INTEGER;
  v_from_currency TEXT;
  v_to_currency TEXT;
BEGIN
  IF OLD.user_id IS DISTINCT FROM NEW.user_id THEN
    RAISE EXCEPTION 'No se permite cambiar el propietario (user_id) de una transacción';
  END IF;

  PERFORM id
  FROM public.accounts
  WHERE id = ANY(ARRAY[OLD.account_id, OLD.to_account_id, NEW.account_id, NEW.to_account_id])
    AND user_id = NEW.user_id
  ORDER BY id
  FOR UPDATE;

  IF NEW.type = 'transfer' THEN
    SELECT currency INTO v_from_currency
    FROM public.accounts
    WHERE id = NEW.account_id AND user_id = NEW.user_id;

    SELECT currency INTO v_to_currency
    FROM public.accounts
    WHERE id = NEW.to_account_id AND user_id = NEW.user_id;

    IF v_from_currency IS NULL THEN
      RAISE EXCEPTION 'Cuenta origen nueva inválida o no pertenece al usuario (%)', NEW.account_id;
    END IF;

    IF v_to_currency IS NULL THEN
      RAISE EXCEPTION 'Cuenta destino nueva inválida o no pertenece al usuario (%)', NEW.to_account_id;
    END IF;

    IF v_from_currency <> v_to_currency THEN
      RAISE EXCEPTION 'No se permiten transferencias entre cuentas de distinta moneda (% vs %)', v_from_currency, v_to_currency;
    END IF;
  END IF;

  -- 1. Revertir efecto anterior (OLD)
  IF OLD.type = 'income' THEN
    UPDATE public.accounts
    SET balance = balance - OLD.amount, updated_at = NOW()
    WHERE id = OLD.account_id AND user_id = OLD.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen anterior inválida o no pertenece al usuario (%)', OLD.account_id;
    END IF;

  ELSIF OLD.type = 'expense' THEN
    UPDATE public.accounts
    SET balance = balance + OLD.amount, updated_at = NOW()
    WHERE id = OLD.account_id AND user_id = OLD.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen anterior inválida o no pertenece al usuario (%)', OLD.account_id;
    END IF;

  ELSIF OLD.type = 'transfer' THEN
    UPDATE public.accounts
    SET balance = balance + OLD.amount, updated_at = NOW()
    WHERE id = OLD.account_id AND user_id = OLD.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen anterior inválida o no pertenece al usuario (%)', OLD.account_id;
    END IF;

    UPDATE public.accounts
    SET balance = balance - OLD.amount, updated_at = NOW()
    WHERE id = OLD.to_account_id AND user_id = OLD.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta destino anterior inválida o no pertenece al usuario (%)', OLD.to_account_id;
    END IF;
  END IF;

  -- 2. Aplicar nuevo efecto (NEW)
  IF NEW.type = 'income' THEN
    UPDATE public.accounts
    SET balance = balance + NEW.amount, updated_at = NOW()
    WHERE id = NEW.account_id AND user_id = NEW.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen nueva inválida o no pertenece al usuario (%)', NEW.account_id;
    END IF;

  ELSIF NEW.type = 'expense' THEN
    UPDATE public.accounts
    SET balance = balance - NEW.amount, updated_at = NOW()
    WHERE id = NEW.account_id AND user_id = NEW.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen nueva inválida o no pertenece al usuario (%)', NEW.account_id;
    END IF;

  ELSIF NEW.type = 'transfer' THEN
    UPDATE public.accounts
    SET balance = balance - NEW.amount, updated_at = NOW()
    WHERE id = NEW.account_id AND user_id = NEW.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen nueva inválida o no pertenece al usuario (%)', NEW.account_id;
    END IF;

    UPDATE public.accounts
    SET balance = balance + NEW.amount, updated_at = NOW()
    WHERE id = NEW.to_account_id AND user_id = NEW.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta destino nueva inválida o no pertenece al usuario (%)', NEW.to_account_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 4. RPCs ATÓMICAS Y DE AGREGACIÓN MULTIMONEDA
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.contribute_to_saving_goal(
  p_goal_id UUID,
  p_delta NUMERIC
)
RETURNS public.saving_goals
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_delta NUMERIC(15, 2);
  v_goal public.saving_goals;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Usuario no autenticado';
  END IF;

  IF p_delta IS NULL OR p_delta = 0 THEN
    RAISE EXCEPTION 'El monto del aporte debe ser distinto de cero';
  END IF;

  v_delta := ROUND(p_delta, 2);

  UPDATE public.saving_goals
  SET
    current_amount = GREATEST(0.00, ROUND(current_amount + v_delta, 2)),
    updated_at = NOW()
  WHERE id = p_goal_id
    AND user_id = auth.uid()
  RETURNING * INTO v_goal;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Meta de ahorro no encontrada o sin permisos (%)', p_goal_id;
  END IF;

  RETURN v_goal;
END;
$$;

REVOKE ALL ON FUNCTION public.contribute_to_saving_goal(UUID, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contribute_to_saving_goal(UUID, NUMERIC) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_transactions_summary(
  p_start_date DATE,
  p_end_date DATE,
  p_account_id UUID DEFAULT NULL,
  p_type TEXT DEFAULT NULL
)
RETURNS TABLE (
  currency TEXT,
  total_income NUMERIC(15, 2),
  total_expense NUMERIC(15, 2),
  net_cash_flow NUMERIC(15, 2),
  tx_count BIGINT
)
LANGUAGE sql
SECURITY INVOKER
STABLE
SET search_path = public
AS $$
  SELECT
    a.currency,
    COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)::NUMERIC(15, 2) AS total_income,
    COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)::NUMERIC(15, 2) AS total_expense,
    COALESCE(SUM(
      CASE
        WHEN t.type = 'income' THEN t.amount
        WHEN t.type = 'expense' THEN -t.amount
        ELSE 0
      END
    ), 0)::NUMERIC(15, 2) AS net_cash_flow,
    COUNT(*)::BIGINT AS tx_count
  FROM public.transactions t
  JOIN public.accounts a ON a.id = t.account_id
  WHERE t.user_id = auth.uid()
    AND t.transaction_date >= p_start_date
    AND t.transaction_date <= p_end_date
    AND (p_account_id IS NULL OR t.account_id = p_account_id OR t.to_account_id = p_account_id)
    AND (p_type IS NULL OR t.type = p_type)
  GROUP BY a.currency
  ORDER BY a.currency ASC;
$$;

REVOKE ALL ON FUNCTION public.get_transactions_summary(DATE, DATE, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_transactions_summary(DATE, DATE, UUID, TEXT) TO authenticated;

COMMIT;

-- ==============================================================================
-- CONSULTAS DE VERIFICACIÓN (Solo lectura — ejecutar aparte tras la migración)
-- ==============================================================================
/*
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('budgets', 'saving_goals')
  AND column_name = 'currency';

SELECT proname
FROM pg_proc
WHERE pronamespace = 'public'::regnamespace
  AND proname IN ('contribute_to_saving_goal', 'get_transactions_summary')
ORDER BY proname;
*/
