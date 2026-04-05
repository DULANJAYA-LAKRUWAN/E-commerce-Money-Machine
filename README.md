# ProductShot AI - High Performance SaaS

Welcome to the **Lead Architect's Master Blueprint** for ProductShot AI. This codebase is built for scalability, high aesthetics, and robust AI orchestration, representing a fully production-grade e-commerce marketing asset generator.

## 🚀 One-Click Start

1.  **Dependencies**: `npm install --legacy-peer-deps`
2.  **Configuration**: Create `.env.local` using `.env.example` as a template.
3.  **Supabase**: Execute `migrations/schema.sql` in your Supabase SQL Editor.
4.  **Redis**: Ensure you have a Redis instance (via Upstash or local) for BullMQ queues.
5.  **Launch**: `npm run dev`

---

## 🏗️ Core Architecture (The "E-commerce Engine")

### 1. Unified Frontend/Backend (Next.js 15)
The entire application resides within the `src/app` directory, utilizing the modern App Router. 
- **Route Guarding**: Handled via `middleware.ts`. Includes strict PKCE and session authentication.
- **Server Components**: Used for high-performance data fetching of products & galleries.

### 2. High-Performance AI Pipeline
The system utilizes a loosely coupled, event-driven architecture with a background worker for AI orchestration.
We implement a **Multi-Provider Fallback Chain**. If the primary provider (Replicate/Flux 1.1) fails or times out, the system automatically redirects the request to FAL AI.
1. **GPT-4o Vision Pre-Processing**: Before generating, the worker queries `gpt-4o` Vision to analyze the base item (identifying its lighting, object context, style, and structure).
2. **Fallback Sequence**: 
   - Replicate (`lucataco/flux-dev-product:latest`)
   - FAL AI (`fal.run/fal-ai/flux/dev/image-to-image`)
   - Replicate (`stability-ai/sdxl`)
3. **Validator Layer**: Ensures image integrity before updating the UI and caching to Supabase Storage.

### 3. Background Processing (BullMQ + Redis)
To bypass serverless timeout limits and handle heavy image processing:
1. **Creation**: User requests generation via `StudioWorkspace`.
2. **Queueing**: A job is pushed to BullMQ with a specific deterministic `generationHash` for de-duplication.
3. **Processing**: The **Singleton Worker** picks up the task and runs idempotently.
4. **Real-time Feedback**: Client subscribes to Supabase Realtime WebSockets (`postgres_changes`) down to the client immediately upon completion, bypassing React polling.

### 4. Immutable Billing System & Credits
- **Ledger-Based Accounting**: The architecture operates on an immutable credit ledger via `apply_ledger_transaction` RPC.
- **Atomicity**: Credits are safely deducted prior to running jobs using idempotency keys. 
- **Auto-Refund**: If the worker exhausts retries or the chain completely fails, a dead-letter failsafe uses a deterministic SQL RPC to redund credits smoothly.
- **Payments**: Handled securely via Stripe Webhooks and sessions.

---

## 🔒 Security Model & Authentication

- **Supabase SSR**: Fully migrated Next.js `@supabase/ssr` route handlers ensuring `force-dynamic` execution to prevent Next.js from caching verifier codes (fixes persistent PKCE auth bugs).
- **Identity Sync**: One UUID = One Concept. Supabase OAuth seamlessly merges into an initial Email matching constraint without crashes.
- **Row Level Security (RLS)**: Enforced universally. `auth.uid() = user_id`.
- **Worker Safety**: Singleton pattern prevents double job spending and rate limit abuses.

---

## 🛠️ Management & Maintenance

### Adding New Templates
To add a new scene style, edit `src/lib/ai/prompts/templates.ts`. 
- Define a new `key` and write a high-fidelity prompt.
- The UI will automatically detect the new template and render a card for it.

### Database Monitoring (Supabase)
- `users`: Track user profiles.
- `generations`: Full audit trail of AI attempts, fallback providers, execution times, and costs.
- `credit_ledger`: Immutable ledger of ALL purchases and spends.
- `images`: Dedicated gallery storage mapping.

---

## 🛑 Common Troubleshooting

1. **"Your project's URL and Key are required"**
   - *Fix*: Create `.env.local` and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

2. **BullMQ/Redis Connection Errors**
   - *Fix*: Ensure your `REDIS_URL` connection string includes valid credentials.

3. **AI Generation "Stuck" (No UI update)**
   - *Fix*: Ensure the background BullMQ worker is running, and API keys for Replicate/FAL are valid. The system gracefully fails if tokens are invalid, automatically refunding the credit. Wait for Realtime websocket sync.

---
*Status: PRODUCTION READY. FINANCIALLY SECURE.*
