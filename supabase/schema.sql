-- ============================================================
-- MONEY TREES — Script SQL Maestro (Fuente Única de Verdad)
-- ============================================================
-- Ejecutar en: Supabase → SQL Editor → New Query → Run
-- Uso: Instalaciones desde cero (idempotente).
-- Para actualizar una base de datos existente, ejecuta los scripts
-- en supabase/migrations/ en orden cronológico.
-- ============================================================

-- ============================================================
-- 1. TABLA: profiles
-- Perfil del usuario, sincronizado con auth.users vía trigger
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  avatar_url TEXT,
  preferred_currency TEXT NOT NULL DEFAULT 'USD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_profiles_preferred_currency
    CHECK (char_length(preferred_currency) = 3 AND preferred_currency = UPPER(preferred_currency))
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ============================================================
-- 2. FUNCIÓN + TRIGGER: Auto-crear perfil al registrarse
-- Soporta registro por email/contraseña y OAuth (Google)
-- ============================================================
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

-- ============================================================
-- 3. TABLA: accounts (Cuentas / Billeteras)
-- Tipos: cash, checking, savings, credit_card
-- ============================================================
CREATE TABLE IF NOT EXISTS public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  balance NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  currency TEXT NOT NULL DEFAULT 'USD',
  icon TEXT DEFAULT '💰',
  color TEXT DEFAULT '#6366f1',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_accounts_type
    CHECK (type IN ('cash', 'checking', 'savings', 'credit_card')),
  CONSTRAINT chk_accounts_currency
    CHECK (char_length(currency) = 3 AND currency = UPPER(currency)),
  CONSTRAINT chk_accounts_balance_limit
    CHECK (balance BETWEEN -999999999.99 AND 999999999.99)
);

ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "accounts_select_own" ON public.accounts;
CREATE POLICY "accounts_select_own"
  ON public.accounts FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "accounts_insert_own" ON public.accounts;
CREATE POLICY "accounts_insert_own"
  ON public.accounts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "accounts_update_own" ON public.accounts;
CREATE POLICY "accounts_update_own"
  ON public.accounts FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "accounts_delete_own" ON public.accounts;
CREATE POLICY "accounts_delete_own"
  ON public.accounts FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 4. TABLA: categories (Categorías de transacciones)
-- type: 'income' o 'expense' — estrictamente separados
-- is_system = TRUE implica user_id IS NULL (categoría global)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  icon TEXT DEFAULT '📋',
  color TEXT DEFAULT '#8b5cf6',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_categories_type
    CHECK (type IN ('income', 'expense')),
  CONSTRAINT chk_categories_system_owner
    CHECK (
      (is_system = TRUE AND user_id IS NULL)
      OR
      (is_system = FALSE AND user_id IS NOT NULL)
    )
);

-- Evita duplicación de categorías globales del sistema si el seed se ejecuta más de una vez
CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_system_name_type
  ON public.categories (LOWER(name), type)
  WHERE is_system = TRUE;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "categories_select_own_or_system" ON public.categories;
CREATE POLICY "categories_select_own_or_system"
  ON public.categories FOR SELECT
  USING (is_system = TRUE OR auth.uid() = user_id);

DROP POLICY IF EXISTS "categories_insert_own" ON public.categories;
CREATE POLICY "categories_insert_own"
  ON public.categories FOR INSERT
  WITH CHECK (is_system = FALSE AND auth.uid() = user_id);

DROP POLICY IF EXISTS "categories_update_own" ON public.categories;
CREATE POLICY "categories_update_own"
  ON public.categories FOR UPDATE
  USING (is_system = FALSE AND auth.uid() = user_id)
  WITH CHECK (is_system = FALSE AND auth.uid() = user_id);

DROP POLICY IF EXISTS "categories_delete_own" ON public.categories;
CREATE POLICY "categories_delete_own"
  ON public.categories FOR DELETE
  USING (is_system = FALSE AND auth.uid() = user_id);

-- ============================================================
-- 5. TABLA: transactions (Motor de flujo de caja)
-- Tipos: income, expense, transfer
-- ON DELETE RESTRICT protege integridad contable de cuentas y categorías
-- ============================================================
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL,
  to_account_id UUID,
  category_id UUID,
  type TEXT NOT NULL,
  amount NUMERIC(15, 2) NOT NULL,
  description TEXT,
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT transactions_account_id_fkey
    FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT,
  CONSTRAINT transactions_to_account_id_fkey
    FOREIGN KEY (to_account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT,
  CONSTRAINT transactions_category_id_fkey
    FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE RESTRICT,

  CONSTRAINT chk_transactions_type
    CHECK (type IN ('income', 'expense', 'transfer')),
  CONSTRAINT chk_transactions_amount
    CHECK (amount > 0 AND amount <= 999999999.99),
  CONSTRAINT chk_transactions_transfer_logic
    CHECK (
      (type = 'transfer' AND to_account_id IS NOT NULL AND account_id <> to_account_id AND category_id IS NULL)
      OR
      (type IN ('income', 'expense') AND to_account_id IS NULL AND category_id IS NOT NULL)
    )
);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transactions_select_own" ON public.transactions;
CREATE POLICY "transactions_select_own"
  ON public.transactions FOR SELECT
  USING (auth.uid() = user_id);

-- Valida propiedad de cuentas origen/destino, visibilidad de categoría y coincidencia de tipo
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

DROP POLICY IF EXISTS "transactions_delete_own" ON public.transactions;
CREATE POLICY "transactions_delete_own"
  ON public.transactions FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 6. TRIGGERS DE BALANCE EN TRANSACCIONES (INSERT / UPDATE / DELETE)
-- Defensa en profundidad:
-- - Verifica pertenencia (user_id) dentro de SECURITY DEFINER
-- - Bloquea cuentas en orden determinístico (ORDER BY id FOR UPDATE)
--   para prevenir deadlocks y race conditions
-- ============================================================

-- 6.1 AFTER INSERT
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

DROP TRIGGER IF EXISTS on_transaction_insert ON public.transactions;

CREATE TRIGGER on_transaction_insert
  AFTER INSERT ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_account_balance_on_insert();

-- 6.2 AFTER UPDATE (solo cuando cambian campos que afectan balances)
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

  -- Bloqueo ordenado de todas las cuentas involucradas (OLD y NEW)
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

-- ============================================================
-- 7. TABLA: budgets (Presupuestos mensuales por categoría de gasto)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  amount_limit NUMERIC(15, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  month INTEGER NOT NULL,
  year INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_budgets_limit
    CHECK (amount_limit > 0 AND amount_limit <= 999999999.99),
  CONSTRAINT chk_budgets_currency
    CHECK (char_length(currency) = 3 AND currency = UPPER(currency)),
  CONSTRAINT chk_budgets_period
    CHECK (month BETWEEN 1 AND 12 AND year BETWEEN 2000 AND 2100),

  -- Un presupuesto por categoría, mes/año y moneda
  CONSTRAINT uq_budgets_user_category_period_currency
    UNIQUE (user_id, category_id, month, year, currency)
);

ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "budgets_select_own" ON public.budgets;
CREATE POLICY "budgets_select_own"
  ON public.budgets FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "budgets_insert_own" ON public.budgets;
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

DROP POLICY IF EXISTS "budgets_update_own" ON public.budgets;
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

DROP POLICY IF EXISTS "budgets_delete_own" ON public.budgets;
CREATE POLICY "budgets_delete_own"
  ON public.budgets FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 8. TABLA: saving_goals (Metas de ahorro / Fondo de emergencia)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.saving_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_amount NUMERIC(15, 2) NOT NULL,
  current_amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  currency TEXT NOT NULL DEFAULT 'USD',
  target_date DATE,
  icon TEXT DEFAULT '🎯',
  color TEXT DEFAULT '#10b981',
  is_emergency_fund BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_saving_goals_currency
    CHECK (char_length(currency) = 3 AND currency = UPPER(currency)),
  CONSTRAINT chk_saving_goals_amounts
    CHECK (
      target_amount > 0
      AND target_amount <= 999999999.99
      AND current_amount >= 0
      AND current_amount <= 999999999.99
    )
);

ALTER TABLE public.saving_goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "saving_goals_select_own" ON public.saving_goals;
CREATE POLICY "saving_goals_select_own"
  ON public.saving_goals FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "saving_goals_insert_own" ON public.saving_goals;
CREATE POLICY "saving_goals_insert_own"
  ON public.saving_goals FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "saving_goals_update_own" ON public.saving_goals;
CREATE POLICY "saving_goals_update_own"
  ON public.saving_goals FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "saving_goals_delete_own" ON public.saving_goals;
CREATE POLICY "saving_goals_delete_own"
  ON public.saving_goals FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 8.1 RPCs ATÓMICAS Y DE AGREGACIÓN MULTIMONEDA
-- ============================================================

-- Aporte atómico a meta de ahorro (sin race condition y sin alterar target_date)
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

-- Resumen exacto de transacciones por moneda (desacoplado de la paginación)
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

-- ============================================================
-- 9. ÍNDICES DE ALTO RENDIMIENTO
-- ============================================================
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

-- ============================================================
-- 10. CATEGORÍAS GLOBALES DEL SISTEMA (Seed Idempotente)
-- ============================================================
INSERT INTO public.categories (name, type, icon, color, is_system) VALUES
  -- Ingresos
  ('Salario', 'income', '💼', '#10b981', TRUE),
  ('Freelance', 'income', '💻', '#06b6d4', TRUE),
  ('Inversiones', 'income', '📈', '#8b5cf6', TRUE),
  ('Regalos', 'income', '🎁', '#f59e0b', TRUE),
  ('Otros Ingresos', 'income', '💵', '#6366f1', TRUE),
  -- Gastos
  ('Alimentación', 'expense', '🍔', '#ef4444', TRUE),
  ('Transporte', 'expense', '🚗', '#f97316', TRUE),
  ('Vivienda', 'expense', '🏠', '#8b5cf6', TRUE),
  ('Servicios', 'expense', '💡', '#eab308', TRUE),
  ('Salud', 'expense', '🏥', '#ec4899', TRUE),
  ('Educación', 'expense', '📚', '#6366f1', TRUE),
  ('Entretenimiento', 'expense', '🎬', '#a855f7', TRUE),
  ('Ropa', 'expense', '👕', '#14b8a6', TRUE),
  ('Suscripciones', 'expense', '📱', '#f43f5e', TRUE),
  ('Otros Gastos', 'expense', '📋', '#64748b', TRUE)
ON CONFLICT (LOWER(name), type) WHERE is_system = TRUE DO NOTHING;

-- ============================================================
-- ✅ Script Maestro completado
-- ============================================================
