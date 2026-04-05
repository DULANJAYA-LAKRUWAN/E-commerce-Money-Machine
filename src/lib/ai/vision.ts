import OpenAI from 'openai';
import { logger } from '../logger';
import { createClient } from '@supabase/supabase-js';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

import crypto from 'crypto';
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });

export interface PromptAnalysis {
  productType: string;
  lightingDescription: string;
  styleDescription: string;
  compositionDescription: string;
  optimizedPrompt: string;
}

export async function analyzeImageWithVision(imageUrl: string, productId?: string): Promise<PromptAnalysis> {
  try {
    // True Hash-based Distributed Caching for Vision
    const imageHash = crypto.createHash('sha256').update(imageUrl).digest('hex');
    const cachedVisionRaw = await redis.get(`vision:${imageHash}`);

    if (cachedVisionRaw) {
        logger.info(`Vision Cache Hit: Bypassing GPT-4o for image ${imageHash}`);
        return JSON.parse(cachedVisionRaw) as PromptAnalysis;
    }

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Analyze this raw product image. Extract technical details (product type, current lighting, visible style, composition) and then provide a high-fidelity 'optimized prompt' for generating a professional e-commerce product photograph based on its current features. Return ONLY a valid JSON object with the following keys: productType, lightingDescription, styleDescription, compositionDescription, optimizedPrompt." },
            {
              type: "image_url",
              image_url: {
                "url": imageUrl,
              },
            },
          ],
        },
      ],
      response_format: { type: "json_object" }
    });

    const parsedResponse = JSON.parse(response.choices[0].message.content || '{}') as PromptAnalysis;
    
    // Save to cache for 30 days
    await redis.set(`vision:${imageHash}`, JSON.stringify(parsedResponse), 'EX', 30 * 24 * 60 * 60);

    logger.info(`GPT-4o Vision Analysis Complete & Cached for image: ${imageHash}`);
    return parsedResponse;
  } catch (error) {
    logger.error({ err: error }, `GPT-4o Vision Analysis Failed`);
    // Fallback to simple description if needed
    return {
      productType: "product",
      lightingDescription: "studio",
      styleDescription: "minimalist",
      compositionDescription: "centered",
      optimizedPrompt: "A high-quality product photograph under professional studio lighting."
    };
  }
}
