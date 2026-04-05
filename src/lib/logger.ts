import pino from 'pino';

/**
 * 🛠️ NEXT.js 15 COMPATIBLE LOGGER
 * Avoids 'thread-stream' worker issues by using standard stdout in dev.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  // Disable pretty-print transport in development to avoid worker thread crashes
  // as thread-stream often fails with Next.js Fast Refresh.
  transport: process.env.NODE_ENV === 'production' 
    ? undefined 
    : undefined, 
  base: {
    env: process.env.NODE_ENV,
    revision: process.env.VERCEL_GIT_COMMIT_SHA,
  },
});
