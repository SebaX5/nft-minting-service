import { QueueService } from '../../ports/QueueService.js';
import { env } from '../../config/env.js';
import { AgendaQueueService, JOB_AIRDROP, JOB_REVEAL } from './AgendaQueueService.js';

/**
 * Re-exports from AgendaQueueService
 */
export { AgendaQueueService, JOB_AIRDROP, JOB_REVEAL };

/**
 * Supported queue adapter types
 */
export type QueueAdapterKind = 'agenda';

/**
 * Factory function to create a QueueService instance.
 * 
 * @param kind - The type of queue adapter to create (default: 'agenda')
 * @returns A configured QueueService instance
 * @throws When the adapter kind is not supported or configuration fails
 * 
 * @remarks
 * Job processors are registered separately in src/infrastructure/queue/jobs/*
 * This factory only creates the queue service adapter without defining job handlers.
 * 
 * @example
 * ```typescript
 * // Create default agenda-based queue service
 * const queueService = createQueueService();
 * 
 * // Explicitly specify adapter type
 * const queueService = createQueueService('agenda');
 * ```
 */
export function createQueueService(kind: QueueAdapterKind = 'agenda'): QueueService {
  switch (kind) {
    case 'agenda':
      return new AgendaQueueService({
        mongoUri: env.MONGO_URI,
        collection: 'jobs'
      });
    
    default:
      throw new Error(`Unsupported queue adapter kind: ${kind}`);
  }
}