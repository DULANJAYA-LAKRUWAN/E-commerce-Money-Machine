-- ==========================================
-- PRODUCTSHOT AI: ENTERPRISE FINANCIAL SCHEMA (V9 - HARDENED)
-- ==========================================

-- 🛠️ EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 🛡️ ENUM TYPES
DO $$ BEGIN
    CREATE TYPE generation_status AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'RECLAIMED');
    CREATE TYPE transaction_type AS ENUM ('PURCHASE', 'CONSUMPTION', 'REFUND', 'RECLAMATION');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ==========================================
-- 1. CORE DATA TABLES
-- ==========================================

-- USERS (Extends Auth.Users)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  stripe_customer_id TEXT,
  credit_balance INTEGER DEFAULT 0 CHECK (credit_balance >= 0), -- CRITICAL: Database-level negative balance guard
  metadata JSONB DEFAULT '{}'::jsonb
);

-- PRODUCTS
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  original_image_url TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- GENERATIONS
CREATE TABLE IF NOT EXISTS public.generations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
  prompt_template TEXT NOT NULL,
  status generation_status DEFAULT 'PENDING' NOT NULL,
  result_image_url TEXT,
  provider_used TEXT,
  credit_cost INTEGER NOT NULL,
  error_message TEXT,
  generation_hash TEXT,
  is_priority BOOLEAN DEFAULT FALSE,
  generation_cost NUMERIC,
  generation_time_ms INTEGER,
  input_analysis JSONB,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  is_refunded BOOLEAN DEFAULT FALSE
);

-- STRIPE EVENTS (Idempotency)
CREATE TABLE IF NOT EXISTS public.stripe_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  processed_at TIMESTAMPTZ DEFAULT NOW(),
  payload JSONB
);

-- AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- IMAGES 
CREATE TABLE IF NOT EXISTS public.images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  generation_id UUID REFERENCES public.generations(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  image_uploaded BOOLEAN DEFAULT FALSE,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- CREDIT TRANSACTIONS (Immutable Ledger)
CREATE TABLE IF NOT EXISTS public.credit_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  amount INTEGER NOT NULL,
  type transaction_type NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  generation_id UUID REFERENCES public.generations(id) ON DELETE SET NULL,
  stripe_session_id TEXT,
  sequence_id BIGSERIAL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 2. HARDENED INDICES
-- ==========================================

-- CRITICAL: Prevent duplicate non-failed jobs for a given hash
DROP INDEX IF EXISTS idx_generations_idempotent_hash;
CREATE UNIQUE INDEX idx_generations_idempotent_hash 
ON public.generations(generation_hash) 
WHERE (status != 'FAILED');

-- Indices for performance at scale (100K+)
CREATE INDEX IF NOT EXISTS idx_products_user_id ON public.products(user_id);
CREATE INDEX IF NOT EXISTS idx_generations_user_id_created ON public.generations(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_generations_status ON public.generations(status) WHERE status IN ('PENDING', 'PROCESSING');
CREATE INDEX IF NOT EXISTS idx_credit_transactions_idempotency ON public.credit_transactions(idempotency_key);

-- ==========================================
-- 3. STAFF-TIER ATOMIC FUNCTIONS
-- ==========================================

-- ⚡ BANK-GRADE TRANSACTION RPC
CREATE OR REPLACE FUNCTION public.apply_ledger_transaction(
  p_user_id UUID,
  p_amount INTEGER,
  p_type transaction_type,
  p_idempotency_key TEXT,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_generation_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_current_balance INTEGER;
  v_new_balance INTEGER;
  v_tx_id UUID;
BEGIN
  -- 🛡️ 1. LOCK AND VALIDATE USER (Strict Row Locking)
  SELECT credit_balance INTO v_current_balance
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;

  -- 🛡️ 2. CHECK IDEMPOTENCY (Exact Match)
  SELECT id INTO v_tx_id 
  FROM public.credit_transactions 
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    -- Return existing record state rather than re-applying
    RETURN json_build_object('success', true, 'transaction_id', v_tx_id, 'is_duplicate', true, 'current_balance', v_current_balance);
  END IF;

  -- 🛡️ 3. COMPUTE NEW STATE
  -- Consumption: amount is normally positive but we subtract it. 
  -- Purchase/Refund: amount is positive and we add it.
  -- Reclamation: amount can be negative coming from Stripe logic.
  IF p_type = 'CONSUMPTION' THEN
    IF v_current_balance < p_amount THEN
      RAISE EXCEPTION 'INSUFFICIENT_CREDITS';
    END IF;
    v_new_balance := v_current_balance - p_amount;
  ELSE
    v_new_balance := v_current_balance + p_amount;
  END IF;

  -- 🛡️ 4. COMMIT AUDITABLE LEDGER ENTRY
  INSERT INTO public.credit_transactions (
    user_id, amount, type, idempotency_key, generation_id, metadata
  ) VALUES (
    p_user_id, p_amount, p_type, p_idempotency_key, p_generation_id, p_metadata
  )
  RETURNING id INTO v_tx_id;

  -- 🛡️ 5. UPDATE CACHED BALANCE
  UPDATE public.users SET credit_balance = v_new_balance WHERE id = p_user_id;

  -- 🛡️ 6. GLOBAL AUDIT LOG
  INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, metadata)
  VALUES (p_user_id, 'LEDGER_' || p_type, 'TRANSACTION', v_tx_id::text, p_metadata);

  RETURN json_build_object(
    'success', true,
    'transaction_id', v_tx_id,
    'previous_balance', v_current_balance,
    'new_balance', v_new_balance
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 🛠️ JOB STATUS ATOMIC LOCK (FIXED: operator precedence bug corrected)
CREATE OR REPLACE FUNCTION public.acquire_job_lock(
    p_generation_hash TEXT,
    p_timeout_minutes INTEGER DEFAULT 30
)
RETURNS public.generations AS $$
DECLARE
    v_job public.generations;
BEGIN
    UPDATE public.generations
    SET 
        status = 'PROCESSING',
        updated_at = NOW()
    WHERE 
        generation_hash = p_generation_hash
        AND (
            status = 'PENDING'
            OR (status = 'PROCESSING' AND updated_at < NOW() - (p_timeout_minutes || ' minutes')::interval)
        )
    RETURNING * INTO v_job;
    
    RETURN v_job;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 4. RLS POLICIES
-- ==========================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own profile" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users manage own products" ON public.products FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own generations" ON public.generations FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own images" ON public.images FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users view own transactions" ON public.credit_transactions FOR SELECT USING (auth.uid() = user_id);
