import type { Agenda, Job } from 'agenda';
import { JOB_REVEAL } from '../AgendaQueueService.js';
import { createLogger } from '../../../config/logger.js';

/**
 * Data structure for reveal jobs
 */
export interface RevealJobData {
  at: string | number | Date;
  jobId?: string;
}

/**
 * Dependencies and configuration for reveal job processing
 */
export interface RevealJobDeps {
  /** Hook called to execute the reveal (required for actual reveal effect) */
  onReveal?: (payload: { at: Date; jobId?: string }) => Promise<void>;
  /** Grace window in milliseconds before scheduled time (default: 5 minutes) */
  graceWindowMs?: number;
}

// Module-level flag to ensure idempotent registration
let isRegistered = false;

const log = createLogger('queue:reveal');

/**
 * Sleep utility for waiting
 * @param ms - Milliseconds to sleep
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Safely converts various date formats to Date object
 * @param v - Value to convert to Date
 * @returns Date object or null if invalid
 */
function toDateSafe(v: string | number | Date): Date | null {
  try {
    if (v instanceof Date) {
      return isNaN(v.getTime()) ? null : v;
    }
    
    if (typeof v === 'string') {
      const parsed = new Date(v);
      return isNaN(parsed.getTime()) ? null : parsed;
    }
    
    if (typeof v === 'number') {
      const parsed = new Date(v);
      return isNaN(parsed.getTime()) ? null : parsed;
    }
    
    return null;
  } catch {
    return null;
  }
}

/**
 * Registers the reveal job processor with Agenda.
 * This function is idempotent and safe to call multiple times.
 * 
 * @param agenda - Agenda instance to register the job with
 * @param deps - Optional dependencies and configuration
 * @throws When job data is invalid or reveal time cannot be processed
 */
export function registerRevealJob(agenda: Agenda, deps: RevealJobDeps = {}): void {
  // Ensure idempotent registration
  if (isRegistered) {
    return;
  }

  const {
    onReveal,
    graceWindowMs = 5 * 60 * 1000 // 5 minutes default
  } = deps;

  agenda.define(JOB_REVEAL, { concurrency: 1, lockLifetime: 10 * 60_000 }, async (job: Job<RevealJobData>) => {
    const { data } = job.attrs;
    
    // Validate job payload
    if (!data || !data.at) {
      throw new Error('reveal_invalid_payload');
    }

    const { at, jobId } = data;
    const atDate = toDateSafe(at);
    
    if (!atDate) {
      throw new Error('reveal_invalid_payload');
    }

    const now = new Date();
    const timeDiff = atDate.getTime() - now.getTime();
    
    log.info({ 
      jobId, 
      scheduledAt: atDate.toISOString().substring(0, 19) + 'Z' // Truncate for privacy
    }, 'Processing reveal job');

    // Wait if we're running before the scheduled time (within grace window)
    if (timeDiff > 0 && timeDiff <= graceWindowMs) {
      log.info({ jobId, waitMs: timeDiff }, 'Waiting for scheduled reveal time');
      
      // Sleep in chunks of max 30 seconds to allow for job cancellation
      let remainingMs = timeDiff;
      while (remainingMs > 0) {
        const sleepMs = Math.min(remainingMs, 30_000);
        await sleep(sleepMs);
        remainingMs -= sleepMs;
      }
    }

    // Execute reveal hook if provided
    if (onReveal) {
      try {
        await onReveal({ at: atDate, jobId });
        log.info({ jobId }, 'Reveal executed successfully');
      } catch (error) {
        log.error({ jobId, error }, 'Reveal execution failed');
        throw error; // Re-throw to let Agenda handle retries
      }
    } else {
      // No-op if no hook provided
      log.info({ jobId }, 'Reveal job completed (no-op)');
    }
  });

  isRegistered = true;
  log.info('Reveal job processor registered successfully');
}