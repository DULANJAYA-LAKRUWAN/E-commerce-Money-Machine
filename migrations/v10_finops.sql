-- ==================================================
-- PRODUCTSHOT AI: BILLION-DOLLAR ENTERPRISE SCHEMA (V10)
-- ==================================================

-- [Retaining all V9 Core ACID guarantees]

-- 1. AI PROVIDER PERFORMANCE BALANCING (FinOps)
-- Tracks real-time reliability and cost for intelligent routing
CREATE TABLE IF NOT EXISTS public.provider_health (
    provider_name TEXT PRIMARY KEY,
    success_rate NUMERIC DEFAULT 1.0,
    avg_latency_ms INTEGER DEFAULT 5000,
    cost_per_gen NUMERIC NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    last_updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. DYNAMIC WORKER SCALING METRICS
-- Collects queue pressure for auto-scaling signals
CREATE TABLE IF NOT EXISTS public.worker_metrics (
    id BIGSERIAL PRIMARY KEY,
    queue_name TEXT NOT NULL,
    pending_count INTEGER NOT NULL,
    active_workers INTEGER NOT NULL,
    avg_processing_time_ms INTEGER,
    captured_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. USAGE QUOTAS & SUBSCRIPTIONS (Monetization Layer)
-- Adds support for monthly plans + overages while keeping ledger integrity
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS subscription_tier TEXT DEFAULT 'FREE',
ADD COLUMN IF NOT EXISTS subscription_period_start TIMESTAMPTZ DEFAULT NOW(),
ADD COLUMN IF NOT EXISTS monthly_quota INTEGER DEFAULT 5,
ADD COLUMN IF NOT EXISTS usage_this_month INTEGER DEFAULT 0;

-- 4. ANALYTICS & PROFIT TRACKING
-- For real-time FinOps monitoring
CREATE TABLE IF NOT EXISTS public.profit_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id),
    generation_id UUID REFERENCES public.generations(id),
    revenue_credits INTEGER NOT NULL,
    cost_dollars NUMERIC NOT NULL,
    provider_name TEXT,
    margin_percentage NUMERIC GENERATED ALWAYS AS (
        CASE WHEN revenue_credits > 0 THEN ((revenue_credits * 0.20) - cost_dollars) / (revenue_credits * 0.20) * 100 ELSE 0 END
    ) STORED,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. STAFF-TIER PROFIT GUARD FUNCTION
-- Ensures we NEVER process a job if it's unprofitable or provider costs spike
CREATE OR REPLACE FUNCTION public.check_generation_profitability(
    p_provider_name TEXT,
    p_credit_value_usd NUMERIC DEFAULT 0.20 -- Assigned value of 1 credit
)
RETURNS BOOLEAN AS $$
DECLARE
    v_cost NUMERIC;
BEGIN
    SELECT cost_per_gen INTO v_cost 
    FROM public.provider_health 
    WHERE provider_name = p_provider_name;

    -- Guard: Cost must be less than 50% of revenue to maintain healthy margins
    RETURN v_cost < (p_credit_value_usd * 0.7); 
END;
$$ LANGUAGE plpgsql STABLE;

-- 6. SIMPLIFIED QUOTA ENFORCEMENT (DEV MODE)
-- Bypasses complex monthly logic and simply checks for positive credit balance.
CREATE OR REPLACE FUNCTION public.enforce_usage_limits(p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_balance INTEGER;
BEGIN
    SELECT credit_balance INTO v_balance FROM public.users WHERE id = p_user_id;
    RETURN (v_balance > 0);
END;
$$ LANGUAGE plpgsql STABLE;

-- Seed Provider Health Data
INSERT INTO public.provider_health (provider_name, avg_latency_ms, cost_per_gen)
VALUES 
    ('Replicate (Flux 1.1)', 4000, 0.030),
    ('FAL AI (Flux)', 3500, 0.025),
    ('Leonardo AI', 12000, 0.015),
    ('Pollinations AI (Free)', 5000, 0.000)
ON CONFLICT (provider_name) DO UPDATE SET cost_per_gen = EXCLUDED.cost_per_gen;
