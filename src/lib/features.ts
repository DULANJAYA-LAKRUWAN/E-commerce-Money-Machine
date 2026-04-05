export const FEATURES = {
  BULK_GENERATION: process.env.NEXT_PUBLIC_ENABLE_BULK === 'true' || true,
  VISION: process.env.NEXT_PUBLIC_ENABLE_VISION === 'true' || true,
};
