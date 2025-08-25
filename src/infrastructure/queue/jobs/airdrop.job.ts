import type { Agenda, Job } from 'agenda';
import type { AirdropItem } from '../../../ports/QueueService.js';
import { JOB_AIRDROP } from '../AgendaQueueService.js';
import { createLogger } from '../../../config/logger.js';

/**
 * Data structure for airdrop batch jobs
 */
export interface AirdropJobData {
  items: AirdropItem[];
  jobId?: string;
}

/**
 * Dependencies and configuration for airdrop job processing
 */
export interface AirdropJobDeps {
  /** Chunk size for batch processing (default: 100) */
  chunkSize?: number;
  /** Maximum retries per item (default: 2) */
  maxRetriesPerItem?: number;
  /** Hook called for each airdrop item (optional, no-op if not provided) */
  onAirdropItem?: (item: AirdropItem) => Promise<void>;
  /** Hook called when batch is done (optional) */
  onBatchDone?: (summary: { processed: number; failed: number; jobId?: string }) => Promise<void>;
  /** Custom item validation function (optional, default: wallet non-empty and qty≥1) */
  validateItem?: (item: AirdropItem) => boolean;
}

// Module-level flag to ensure idempotent registration
let isRegistered = false;

const log = createLogger('queue:airdrop');

/**
 * Sleep utility for retry backoff
 * @param ms - Milliseconds to sleep
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Basic wallet address validation
 * @param s - Value to validate
 * @returns True if looks like a valid wallet address
 */
function isValidWalletLike(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const normalized = s.toLowerCase();
  return normalized.startsWith('0x') && normalized.length === 42 && /^0x[0-9a-f]{40}$/.test(normalized);
}

/**
 * Default item validation function
 * @param item - Item to validate
 * @returns True if item is valid
 */
function defaultValidateItem(item: AirdropItem): boolean {
  return isValidWalletLike(item.wallet) && 
         typeof item.qty === 'number' && 
         Number.isInteger(item.qty) && 
         item.qty >= 1;
}

/**
 * Registers the airdrop job processor with Agenda.
 * This function is idempotent and safe to call multiple times.
 * 
 * @param agenda - Agenda instance to register the job with
 * @param deps - Optional dependencies and configuration
 * @throws When job data is invalid or processing fails completely
 */
export function registerAirdropJob(agenda: Agenda, deps: AirdropJobDeps = {}): void {
  // Ensure idempotent registration
  if (isRegistered) {
    return;
  }

  const {
    chunkSize = 100,
    maxRetriesPerItem = 2,
    onAirdropItem,
    onBatchDone,
    validateItem = defaultValidateItem
  } = deps;

  agenda.define(JOB_AIRDROP, { concurrency: 5, lockLifetime: 10 * 60_000 }, async (job: Job<AirdropJobData>) => {
    const { data } = job.attrs;
    
    // Validate job payload
    if (!data || !Array.isArray(data.items) || data.items.length === 0) {
      throw new Error('airdrop_invalid_payload');
    }

    const { items, jobId } = data;
    let processed = 0;
    let failed = 0;

    log.info({ 
      jobId, 
      totalItems: items.length, 
      chunks: Math.ceil(items.length / chunkSize) 
    }, 'Starting airdrop batch processing');

    // Process items in chunks
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      
      for (const item of chunk) {
        // Validate item
        if (!validateItem(item)) {
          failed++;
          log.warn({ jobId }, 'Invalid airdrop item skipped');
          continue;
        }

        // Process item with retries
        let attempts = 0;
        let itemProcessed = false;

        while (attempts <= maxRetriesPerItem && !itemProcessed) {
          try {
            if (onAirdropItem) {
              await onAirdropItem(item);
            }
            processed++;
            itemProcessed = true;
          } catch (error) {
            attempts++;
            if (attempts <= maxRetriesPerItem) {
              // Linear backoff: 300ms * attempt
              const backoffMs = 300 * attempts;
              await sleep(backoffMs);
              log.warn({ jobId, attempt: attempts }, 'Retrying airdrop item after error');
            } else {
              failed++;
              log.error({ jobId, attempts }, 'Airdrop item failed after max retries');
            }
          }
        }
      }
    }

    // Call completion hook if provided
    if (onBatchDone) {
      try {
        await onBatchDone({ processed, failed, jobId });
      } catch (error) {
        log.error({ jobId, error }, 'Batch completion hook failed');
        // Don't fail the job for hook errors
      }
    }

    log.info({ jobId, processed, failed }, 'Airdrop batch processing completed');

    // Fail job if no items were processed and some failed
    if (failed > 0 && processed === 0) {
      throw new Error('airdrop_batch_failed');
    }
  });

  isRegistered = true;
  log.info('Airdrop job processor registered successfully');
}