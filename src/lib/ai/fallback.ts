import { generateWithReplicate } from "./providers/replicate";
import { generateWithFal } from "./providers/fal";
import { generateWithLeonardo } from "./providers/leonardo";
import { generateWithPollinations } from "./providers/pollinations";
import { logger } from "../logger";
import { createAdminClient } from "@/utils/supabase/admin";

interface ProviderConfig {
  name: string;
  fn: (imageUrl: string, prompt: string) => Promise<string>;
  cost: number;
  timeoutMs: number;
  score: number;
}

// 🛡️ HARDCODED SAFETY NET — always available even if DB is empty
const HARDCODED_PROVIDERS: ProviderConfig[] = [
  { name: 'Replicate (Flux 1.1)', fn: generateWithReplicate, cost: 0.030, timeoutMs: 45000, score: 10 },
  { name: 'FAL AI (Flux)',        fn: generateWithFal,       cost: 0.025, timeoutMs: 35000, score: 12 },
  { name: 'Leonardo AI',         fn: generateWithLeonardo,  cost: 0.015, timeoutMs: 60000, score: 8  },
  { name: 'Pollinations AI (Free)', fn: generateWithPollinations, cost: 0.000, timeoutMs: 30000, score: 6 },
];

/**
 * ⚡ HARDENED AI PIPELINE (V10)
 * - Tries DB provider health for dynamic routing
 * - Falls back to hardcoded providers so Pollinations (free) is ALWAYS available
 * - Pollinations requires NO API key — guaranteed to work in dev
 */
export async function generateWithFallback(imageUrl: string, prompt: string, isPaid: boolean = true) {
  const supabase = await createAdminClient();
  const startTime = Date.now();

  // 1️⃣ TRY DB-DRIVEN ROUTING FIRST
  let availableProviders: ProviderConfig[] = [];
  try {
    const { data: healthData } = await supabase
      .from('provider_health')
      .select('*')
      .eq('is_active', true)
      .order('cost_per_gen', { ascending: true });

    const mapping: Record<string, (url: string, p: string) => Promise<string>> = {
      'Replicate (Flux 1.1)': generateWithReplicate,
      'FAL AI (Flux)': generateWithFal,
      'Leonardo AI': generateWithLeonardo,
      'Pollinations AI (Free)': generateWithPollinations,
    };

    if (healthData && healthData.length > 0) {
      availableProviders = healthData
        .map((p: { provider_name: string; cost_per_gen: number; success_rate: number }) => ({
          name: p.provider_name,
          fn: mapping[p.provider_name],
          cost: Number(p.cost_per_gen),
          timeoutMs: 35000,
          score: (Number(p.success_rate) || 0.95) / (Number(p.cost_per_gen) + 0.001),
        }))
        .filter((p: ProviderConfig) => p.fn != null); // Only providers we have implementations for
    }
  } catch (dbErr: any) {
    logger.warn({ err: dbErr.message }, '[AI PIPELINE] Could not fetch provider health from DB, using hardcoded fallback');
  }

  // 2️⃣ FALL BACK TO HARDCODED PROVIDERS if DB returned nothing
  if (availableProviders.length === 0) {
    logger.warn('[AI PIPELINE] Using hardcoded provider list (DB fallback).');
    availableProviders = [...HARDCODED_PROVIDERS];
  }

  // 3️⃣ SORT BY SCORE (cheapest+reliable first)
  availableProviders.sort((a, b) => b.score - a.score);

  logger.info({ provider: availableProviders[0].name, total: availableProviders.length }, '[AI PIPELINE] Routing to best provider');

  const timeoutPromise = (ms: number) =>
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`TIMEOUT after ${ms}ms`)), ms)
    );

  const runProvider = async (provider: ProviderConfig): Promise<{
    url: string; providerName: string; cost: number; timeMs: number;
  }> => {
    logger.info({ provider: provider.name }, '[AI PIPELINE] Trying provider...');
    const url = await Promise.race([provider.fn(imageUrl, prompt), timeoutPromise(provider.timeoutMs)]);
    if (!url) throw new Error('EMPTY_RESPONSE');
    return { url, providerName: provider.name, cost: provider.cost, timeMs: Date.now() - startTime };
  };

  // 4️⃣ SEQUENTIAL FALLBACK CHAIN — try each provider in order
  let lastError: Error = new Error('NO_PROVIDERS_ATTEMPTED');
  for (const provider of availableProviders) {
    try {
      const result = await runProvider(provider);
      logger.info({ provider: result.providerName, timeMs: result.timeMs }, '[AI PIPELINE] ✅ Generation succeeded');

      // Fire-and-forget metrics update (non-blocking, never throws)
      void (async () => { 
        try { await supabase.rpc('update_provider_stats', { p_name: result.providerName, p_latency: result.timeMs, p_success: true }); } 
        catch {} 
      })();

      return result; // ✅ Return BEFORE any other side effects
    } catch (e: any) {
      lastError = e;
      logger.warn({ provider: provider.name, err: e.message }, '[AI PIPELINE] Provider failed, trying next...');
    }
  }

  // All providers exhausted
  logger.error({ err: lastError.message }, '[AI PIPELINE] ALL providers failed.');
  throw new Error(`ALL_PROVIDERS_FAILED: ${lastError.message}`);
}
