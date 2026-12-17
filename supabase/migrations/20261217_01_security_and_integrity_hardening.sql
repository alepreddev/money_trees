-- ==============================================================================
-- MIGRACIÓN 01 — Blindaje de Seguridad, RLS Relacional, Triggers e Integridad
-- Archivo: supabase/migrations/20261217_01_security_and_integrity_hardening.sql
-- ==============================================================================
-- Ejecutar en: Supabase → SQL Editor → New Query → Run
-- Seguro e idempotente para bases de datos existentes en producción.
-- Reemplaza por completo a supabase/supabase_hardening.sql.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. PROFILES: Añadir avatar_url, sincronizar usuarios OAuth existentes y trigger
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

UPDATE public.profiles p
SET avatar_url = COALESCE(
  NULLIF(BTRIM(u.raw_user_meta_data ->> 'avatar_url'), ''),
  NULLIF(BTRIM(u.raw_user_meta_data ->> 'picture'), '')
)
FROM auth.users u
WHERE p.id = u.id
  AND p.avatar_url IS NULL
  AND COALESCE(
    NULLIF(BTRIM(u.raw_user_meta_data ->> 'avatar_url'), ''),
    NULLIF(BTRIM(u.raw_user_meta_data ->> 'picture'), '')
  ) IS NOT NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'name'), ''),
      ''
    ),
    COALESCE(
      NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'avatar_url'), ''),
      NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'picture'), '')
    )
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 2. NORMALIZACIÓN PREVIA DE DATOS Y DEDUPLICACIÓN DE CATEGORÍAS DEL SISTEMA
-- ------------------------------------------------------------------------------
UPDATE public.profiles
SET preferred_currency = 'USD'
WHERE preferred_currency IS NULL;

ALTER TABLE public.profiles
  ALTER COLUMN preferred_currency SET NOT NULL;

UPDATE public.accounts
SET balance = 0.00
WHERE balance IS NULL;

UPDATE public.accounts
SET currency = 'USD'
WHERE currency IS NULL;

UPDATE public.accounts
SET is_active = TRUE
WHERE is_active IS NULL;

UPDATE public.categories
SET is_system = FALSE
WHERE is_system IS NULL;

UPDATE public.saving_goals
SET current_amount = 0.00
WHERE current_amount IS NULL;

UPDATE public.saving_goals
SET is_emergency_fund = FALSE
WHERE is_emergency_fund IS NULL;

UPDATE public.categories
SET user_id = NULL
WHERE is_system = TRUE AND user_id IS NOT NULL;

-- Si schema.sql se ejecutó más de una vez en el pasado, consolidar duplicados de sistema
DO $$
DECLARE
  v_dup RECORD;
BEGIN
  FOR v_dup IN
    WITH ranked AS (
      SELECT
        id,
        FIRST_VALUE(id) OVER (
          PARTITION BY LOWER(name), type
          ORDER BY created_at ASC, id ASC
        ) AS canonical_id,
        ROW_NUMBER() OVER (
          PARTITION BY LOWER(name), type
          ORDER BY created_at ASC, id ASC
        ) AS rn
      FROM public.categories
      WHERE is_system = TRUE
    )
    SELECT id AS dup_id, canonical_id
    FROM ranked
    WHERE rn > 1
  LOOP
    -- Reapuntar transacciones hacia la categoría canónica
    UPDATE public.transactions
    SET category_id = v_dup.canonical_id
    WHERE category_id = v_dup.dup_id;

    -- Eliminar presupuestos duplicados si ya existe uno para la canónica en el mismo periodo
    DELETE FROM public.budgets b_dup
    WHERE b_dup.category_id = v_dup.dup_id
      AND EXISTS (
        SELECT 1
        FROM public.budgets b_can
        WHERE b_can.user_id = b_dup.user_id
          AND b_can.category_id = v_dup.canonical_id
          AND b_can.month = b_dup.month
          AND b_can.year = b_dup.year
      );

    -- Reapuntar los presupuestos restantes hacia la categoría canónica
    UPDATE public.budgets
    SET category_id = v_dup.canonical_id
    WHERE category_id = v_dup.dup_id;

    -- Eliminar categoría de sistema duplicada
    DELETE FROM public.categories
    WHERE id = v_dup.dup_id;
  END LOOP;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_system_name_type
  ON public.categories (LOWER(name), type)
  WHERE is_system = TRUE;

-- ------------------------------------------------------------------------------
-- 3. CONSOLIDACIÓN DE CHECK CONSTRAINTS (Elimina duplicadas y aplica canónicas)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT conname, conrelid::regclass AS table_name
    FROM pg_constraint
    WHERE contype = 'c'
      AND connamespace = 'public'::regnamespace
      AND conrelid IN (
        'public.accounts'::regclass,
        'public.categories'::regclass,
        'public.transactions'::regclass,
        'public.budgets'::regclass,
        'public.saving_goals'::regclass
      )
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT IF EXISTS %I', v_con.table_name, v_con.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.accounts
  ALTER COLUMN balance SET NOT NULL,
  ALTER COLUMN currency SET NOT NULL,
  ALTER COLUMN is_active SET NOT NULL,
  ADD CONSTRAINT chk_accounts_type
    CHECK (type IN ('cash', 'checking', 'savings', 'credit_card')),
  ADD CONSTRAINT chk_accounts_balance_limit
    CHECK (balance BETWEEN -999999999.99 AND 999999999.99);

ALTER TABLE public.categories
  ALTER COLUMN is_system SET NOT NULL,
  ADD CONSTRAINT chk_categories_type
    CHECK (type IN ('income', 'expense')),
  ADD CONSTRAINT chk_categories_system_owner
    CHECK (
      (is_system = TRUE AND user_id IS NULL)
      OR
      (is_system = FALSE AND user_id IS NOT NULL)
    );

ALTER TABLE public.transactions
  ADD CONSTRAINT chk_transactions_type
    CHECK (type IN ('income', 'expense', 'transfer')),
  ADD CONSTRAINT chk_transactions_amount
    CHECK (amount > 0 AND amount <= 999999999.99),
  ADD CONSTRAINT chk_transactions_transfer_logic
    CHECK (
      (type = 'transfer' AND to_account_id IS NOT NULL AND account_id <> to_account_id AND category_id IS NULL)
      OR
      (type IN ('income', 'expense') AND to_account_id IS NULL AND category_id IS NOT NULL)
    );

ALTER TABLE public.budgets
  ADD CONSTRAINT chk_budgets_limit
    CHECK (amount_limit > 0 AND amount_limit <= 999999999.99),
  ADD CONSTRAINT chk_budgets_period
    CHECK (month BETWEEN 1 AND 12 AND year BETWEEN 2000 AND 2100);

ALTER TABLE public.saving_goals
  ALTER COLUMN current_amount SET NOT NULL,
  ALTER COLUMN is_emergency_fund SET NOT NULL,
  ADD CONSTRAINT chk_saving_goals_amounts
    CHECK (
      target_amount > 0
      AND target_amount <= 999999999.99
      AND current_amount >= 0
      AND current_amount <= 999999999.99
    );

-- ------------------------------------------------------------------------------
-- 4. FOREIGN KEYS DE TRANSACTIONS → ON DELETE RESTRICT
-- Previene corrupción de balances en transferencias y conflictos con CHECKs
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  v_fk RECORD;
BEGIN
  FOR v_fk IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_attribute a
      ON a.attrelid = c.conrelid
     AND a.attnum = ANY(c.conkey)
    WHERE c.contype = 'f'
      AND c.conrelid = 'public.transactions'::regclass
      AND a.attname IN ('account_id', 'to_account_id', 'category_id')
  LOOP
    EXECUTE format('ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS %I', v_fk.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_account_id_fkey
    FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT,
  ADD CONSTRAINT transactions_to_account_id_fkey
    FOREIGN KEY (to_account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT,
  ADD CONSTRAINT transactions_category_id_fkey
    FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE RESTRICT;

-- ------------------------------------------------------------------------------
-- 5. RLS BLINDADO (Limpia TODAS las políticas previas y crea conjunto canónico)
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saving_goals ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  v_pol RECORD;
BEGIN
  FOR v_pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('profiles', 'accounts', 'categories', 'transactions', 'budgets', 'saving_goals')
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      v_pol.policyname,
      v_pol.schemaname,
      v_pol.tablename
    );
  END LOOP;
END;
$$;

-- PROFILES
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ACCOUNTS
CREATE POLICY "accounts_select_own"
  ON public.accounts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "accounts_insert_own"
  ON public.accounts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "accounts_update_own"
  ON public.accounts FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "accounts_delete_own"
  ON public.accounts FOR DELETE
  USING (auth.uid() = user_id);

-- CATEGORIES
CREATE POLICY "categories_select_own_or_system"
  ON public.categories FOR SELECT
  USING (is_system = TRUE OR auth.uid() = user_id);

CREATE POLICY "categories_insert_own"
  ON public.categories FOR INSERT
  WITH CHECK (is_system = FALSE AND auth.uid() = user_id);

CREATE POLICY "categories_update_own"
  ON public.categories FOR UPDATE
  USING (is_system = FALSE AND auth.uid() = user_id)
  WITH CHECK (is_system = FALSE AND auth.uid() = user_id);

CREATE POLICY "categories_delete_own"
  ON public.categories FOR DELETE
  USING (is_system = FALSE AND auth.uid() = user_id);

-- TRANSACTIONS (Con validación relacional de propiedad y tipo de categoría)
CREATE POLICY "transactions_select_own"
  ON public.transactions FOR SELECT
  USING (auth.uid() = user_id);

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
          SELECT 1 FROM public.accounts a
          WHERE a.id = to_account_id AND a.user_id = auth.uid()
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
          SELECT 1 FROM public.accounts a
          WHERE a.id = to_account_id AND a.user_id = auth.uid()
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

CREATE POLICY "transactions_delete_own"
  ON public.transactions FOR DELETE
  USING (auth.uid() = user_id);

-- BUDGETS (Con validación de categoría visible y estrictamente de tipo 'expense')
CREATE POLICY "budgets_select_own"
  ON public.budgets FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "budgets_insert_own"
  ON public.budgets FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.categories c
      WHERE c.id = category_id
        AND c.type = 'expense'
        AND (c.is_system = TRUE OR c.user_id = auth.uid())
    )
  );

CREATE POLICY "budgets_update_own"
  ON public.budgets FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.categories c
      WHERE c.id = category_id
        AND c.type = 'expense'
        AND (c.is_system = TRUE OR c.user_id = auth.uid())
    )
  );

CREATE POLICY "budgets_delete_own"
  ON public.budgets FOR DELETE
  USING (auth.uid() = user_id);

-- SAVING GOALS
CREATE POLICY "saving_goals_select_own"
  ON public.saving_goals FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "saving_goals_insert_own"
  ON public.saving_goals FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "saving_goals_update_own"
  ON public.saving_goals FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "saving_goals_delete_own"
  ON public.saving_goals FOR DELETE
  USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 6. TRIGGERS DE BALANCE (INSERT / UPDATE / DELETE) CON DEFENSA EN PROFUNDIDAD
-- ------------------------------------------------------------------------------

-- 6.1 AFTER INSERT
CREATE OR REPLACE FUNCTION public.update_account_balance_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated_count INTEGER;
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

    UPDATE public.accounts
    SET balance = balance - NEW.amount, updated_at = NOW()
    WHERE id = NEW.account_id AND user_id = NEW.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen inválida o no pertenece al usuario (%)', NEW.account_id;
    END IF;

    UPDATE public.accounts
    SET balance = balance + NEW.amount, updated_at = NOW()
    WHERE id = NEW.to_account_id AND user_id = NEW.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta destino inválida o no pertenece al usuario (%)', NEW.to_account_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_transaction_insert ON public.transactions;

CREATE TRIGGER on_transaction_insert
  AFTER INSERT ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_account_balance_on_insert();

-- 6.2 AFTER UPDATE
CREATE OR REPLACE FUNCTION public.update_account_balance_on_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated_count INTEGER;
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

DROP TRIGGER IF EXISTS on_transaction_update ON public.transactions;

CREATE TRIGGER on_transaction_update
  AFTER UPDATE ON public.transactions
  FOR EACH ROW
  WHEN (
    OLD.amount IS DISTINCT FROM NEW.amount
    OR OLD.type IS DISTINCT FROM NEW.type
    OR OLD.account_id IS DISTINCT FROM NEW.account_id
    OR OLD.to_account_id IS DISTINCT FROM NEW.to_account_id
    OR OLD.user_id IS DISTINCT FROM NEW.user_id
  )
  EXECUTE FUNCTION public.update_account_balance_on_update();

-- 6.3 AFTER DELETE
CREATE OR REPLACE FUNCTION public.revert_account_balance_on_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated_count INTEGER;
BEGIN
  IF OLD.type = 'income' THEN
    UPDATE public.accounts
    SET balance = balance - OLD.amount, updated_at = NOW()
    WHERE id = OLD.account_id AND user_id = OLD.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen inválida o no pertenece al usuario (%)', OLD.account_id;
    END IF;

  ELSIF OLD.type = 'expense' THEN
    UPDATE public.accounts
    SET balance = balance + OLD.amount, updated_at = NOW()
    WHERE id = OLD.account_id AND user_id = OLD.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen inválida o no pertenece al usuario (%)', OLD.account_id;
    END IF;

  ELSIF OLD.type = 'transfer' THEN
    PERFORM id
    FROM public.accounts
    WHERE id = ANY(ARRAY[OLD.account_id, OLD.to_account_id])
      AND user_id = OLD.user_id
    ORDER BY id
    FOR UPDATE;

    UPDATE public.accounts
    SET balance = balance + OLD.amount, updated_at = NOW()
    WHERE id = OLD.account_id AND user_id = OLD.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta origen inválida o no pertenece al usuario (%)', OLD.account_id;
    END IF;

    UPDATE public.accounts
    SET balance = balance - OLD.amount, updated_at = NOW()
    WHERE id = OLD.to_account_id AND user_id = OLD.user_id;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    IF v_updated_count <> 1 THEN
      RAISE EXCEPTION 'Cuenta destino inválida o no pertenece al usuario (%)', OLD.to_account_id;
    END IF;
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS on_transaction_delete ON public.transactions;

CREATE TRIGGER on_transaction_delete
  AFTER DELETE ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.revert_account_balance_on_delete();

-- ------------------------------------------------------------------------------
-- 7. ÍNDICES DE ALTO RENDIMIENTO
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_transactions_user_date
  ON public.transactions (user_id, transaction_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_account
  ON public.transactions (account_id);

CREATE INDEX IF NOT EXISTS idx_transactions_to_account
  ON public.transactions (to_account_id)
  WHERE to_account_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_user_category
  ON public.transactions (user_id, category_id)
  WHERE category_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_budgets_user_period
  ON public.budgets (user_id, year, month);

CREATE INDEX IF NOT EXISTS idx_accounts_user
  ON public.accounts (user_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_categories_user_type
  ON public.categories (user_id, type)
  WHERE is_system = FALSE;

CREATE INDEX IF NOT EXISTS idx_saving_goals_user
  ON public.saving_goals (user_id, is_emergency_fund DESC, created_at DESC);

COMMIT;

-- ==============================================================================
-- CONSULTAS DE VERIFICACIÓN (Solo lectura — ejecutar aparte tras la migración)
-- ==============================================================================
/*
-- 1. Confirmar RLS activo en las 6 tablas
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('profiles', 'accounts', 'categories', 'transactions', 'budgets', 'saving_goals')
ORDER BY tablename;

-- 2. Confirmar que NO hay políticas duplicadas (debe haber 22 políticas en total)
SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd, policyname;

-- 3. Confirmar que los 3 triggers de balance están activos en transactions
SELECT tgname, tgenabled
FROM pg_trigger
WHERE tgrelid = 'public.transactions'::regclass
  AND NOT tgisinternal
ORDER BY tgname;

-- 4. Confirmar FKs de transactions ('r' = RESTRICT en cuentas/categorías, 'c' = CASCADE en user_id)
SELECT conname, confdeltype
FROM pg_constraint
WHERE conrelid = 'public.transactions'::regclass
  AND contype = 'f'
ORDER BY conname;
*/
