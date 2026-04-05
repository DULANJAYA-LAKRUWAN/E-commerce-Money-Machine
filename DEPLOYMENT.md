# 🚀 PRODUCTSHOT AI: ENTERPRISE DEPLOYMENT GUIDE

This guide walks you through deploying the hardened, FAANG-level ProductShot AI SaaS to production.

## 1. Prerequisites

- **Host Environment**: Vercel (Frontend/API) + Fly.io / Render (Worker Node) OR a single generic VPS via Docker.
- **Database**: Supabase (PostgreSQL 15+)
- **Queue System**: Upstash Redis or a Managed Redis Cluster.
- **Node.js**: Version 20.x+

## 2. Infrastructure Setup (Supabase)

1. Create a new Supabase project.
2. Navigate to **SQL Editor**.
3. Copy the contents of `migrations/schema.sql`.
4. Execute the script. This strictly builds:
   - Core Application Tables + ACID Ledger (`credit_transactions`).
   - RLS Policies.
   - Idempotency Indices & Row Level locks.
5. Create your Storage Buckets: Execute the `scripts/setup_storage.ts` or manually create `products` & `generations` buckets.

## 3. Worker Node Deployment (BullMQ)

The AI architecture requires a dedicated, long-running Node process for the BullMQ worker to prevent Vercel Serverless timeouts.

1. **Host**: Deploy a separate instance on Render or Fly.io running `npm run start:worker` (ensure you create a small entry point script mapping to `src/lib/queue/worker.ts` initialized).
2. **Concurrency**: Set `WORKER_CONCURRENCY=5` (or based on your vCPU core count).
3. Ensure the Worker Environment exactly mirrors your core `.env` (it requires access to Supabase Admin Keys and Redis).

## 4. Environment Variables (.env)

Make sure all variables inside `.env.example` are securely placed in your PaaS (Vercel) Environment configuration. 

**Critical Keys**:
- `REDIS_URL`: Must be an Upstash / Managed string.
- `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`: Your backend keys. DO NOT leak the service role key to the frontend.
- `OPENAI_API_KEY`: Used strictly for the GPT-4o Vision analysis layer.
- `REPLICATE_API_TOKEN` & `FAL_KEY`: For the Multi-fallback AI orchestration pipeline.

## 5. Security & Observability Validations

- **Webhooks**: Configure Stripe Webhooks pointing to `https://your-domain.com/api/webhooks/stripe` inside your Stripe Dash.
- **Rate Limits**: The API routes enforce global rate limits per IP using Upstash. Monitor your Upstash redis usage.
- **Ledger Monitoring**: Periodically check `credit_transactions` and ensure no orphaned processing jobs by inspecting the `idempotency_key` overlaps.

## 6. Launch

Use standard Vercel CLI standard deployment:
```bash
vercel --prod
```
The application will automatically boot in strict production mode.
