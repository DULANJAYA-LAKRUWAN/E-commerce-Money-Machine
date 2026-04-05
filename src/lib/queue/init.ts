import { worker } from './worker';
import { logger } from '../logger';

export function initWorker() {
  const globalAny = global as any;
  if (globalAny._isWorkerInitialized) return;
  
  logger.info('🚀 Image Generation Worker Initialized securely.');
  globalAny._isWorkerInitialized = true;
  
  // Keep reference to prevent GC
  globalAny._generationWorker = worker;

  // Handle graceful shutdown for distributed queue integrity
  const gracefulShutdown = async (signal: string) => {
    logger.info(`Received ${signal}, closing worker gracefully...`);
    await worker.close();
    logger.info(`Worker closed gracefully. Bye!`);
    process.exit(0);
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  // Memory Leak and Crash protection
  process.on('uncaughtException', async (error) => {
      logger.error({ err: error }, 'Critical unhandled exception in worker domain');
      await worker.close();
      process.exit(1);
  });
}
