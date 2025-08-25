import Agenda from 'agenda';
import { QueueService, AirdropItem } from '../../ports/QueueService.js';
import { createLogger } from '../../config/logger.js';
import { env } from '../../config/env.js';
import { getConnection } from '../db/mongoose.js';
import type { Logger } from 'pino';

/**
 * Job type constants for agenda queue operations
 */
export const JOB_AIRDROP = 'airdrop.batch';
export const JOB_REVEAL = 'reveal.switch';

/**
 * Configuration options for AgendaQueueService
 */
interface AgendaQueueOptions {
  /** Custom MongoDB URI (uses mongoose connection if not provided) */
  mongoUri?: string;
  /** Collection name for jobs (default: 'jobs') */
  collection?: string;
  /** Database name override */
  dbName?: string;
  /** Default concurrency for job processing (default: 5) */
  defaultConcurrency?: number;
  /** Default lock lifetime in milliseconds (default: 600000 = 10 minutes) */
  defaultLockLifetimeMs?: number;
}

/**
 * Agenda-based implementation of QueueService for job queue operations.
 * 
 * @remarks
 * This adapter uses Agenda.js with MongoDB for persistent job scheduling.
 * Supports airdrop batching and reveal scheduling with configurable delays.
 * 
 * @example
 * ```typescript
 * const queueService = new AgendaQueueService({
 *   collection: 'jobs',
 *   defaultConcurrency: 5
 * });
 * 
 * // Enqueue airdrop
 * const result = await queueService.enqueueAirdrop([
 *   { wallet: '0x123...', qty: 10 }
 * ]);
 * 
 * // Schedule reveal
 * await queueService.scheduleReveal(new Date('2024-12-31T00:00:00Z'));
 * ```
 */
export class AgendaQueueService implements QueueService {
  private readonly agenda: Agenda;
  private readonly logger: Logger;
  private isStarted = false;

  /**
   * Creates a new AgendaQueueService instance.
   * 
   * @param opts - Configuration options
   * @throws When MongoDB connection cannot be established
   */
  constructor(opts: AgendaQueueOptions = {}) {
    this.logger = createLogger('queue');
    
    const {
      mongoUri,
      collection = 'jobs',
      dbName,
      defaultConcurrency = 5,
      defaultLockLifetimeMs = 600000 // 10 minutes
    } = opts;

    try {
      if (mongoUri) {
        // Use provided MongoDB URI
        this.agenda = new Agenda({
          db: { address: mongoUri, collection, options: { dbName } },
          defaultConcurrency,
          defaultLockLifetime: defaultLockLifetimeMs
        });
      } else {
        // Use existing mongoose connection
        const connection = getConnection();
        if (!connection) {
          throw new Error('queue_config_error: MongoDB connection not available');
        }
        
        this.agenda = new Agenda({
          mongo: connection.db,
          db: { collection },
          defaultConcurrency,
          defaultLockLifetime: defaultLockLifetimeMs
        });
      }
    } catch (error) {
      this.logger.error({ error }, 'Failed to initialize agenda queue service');
      throw new Error('queue_config_error: Failed to initialize queue service');
    }
  }

  /**
   * Ensures agenda is started (idempotent operation).
   * 
   * @private
   * @throws When agenda fails to start
   */
  private async ensureStarted(): Promise<void> {
    if (this.isStarted) {
      return;
    }

    try {
      await this.agenda.start();
      this.isStarted = true;
      this.logger.info('Agenda queue service started successfully');
    } catch (error) {
      this.logger.error({ error }, 'Failed to start agenda queue service');
      throw new Error('queue_config_error: Failed to start queue service');
    }
  }

  /**
   * Enqueues an airdrop job with multiple recipients.
   * 
   * @param items - Array of airdrop recipients and quantities
   * @param opts - Job options including custom ID and delay
   * @returns Promise resolving to job details
   * @throws When items are empty or queue operations fail
   * 
   * @example
   * ```typescript
   * const result = await queueService.enqueueAirdrop([
   *   { wallet: '0x123...', qty: 10 },
   *   { wallet: '0x456...', qty: 5 }
   * ], { jobId: 'custom-airdrop-1', delayMs: 5000 });
   * ```
   */
  async enqueueAirdrop(
    items: AirdropItem[],
    opts?: { jobId?: string; delayMs?: number }
  ): Promise<{ jobId: string; accepted: number }> {
    if (!items || items.length === 0) {
      throw new Error('queue_enqueue_failed: Airdrop items cannot be empty');
    }

    await this.ensureStarted();

    try {
      const jobData = {
        items,
        ...(opts?.jobId && { jobId: opts.jobId })
      };

      let job;
      if (opts?.jobId) {
        // Use unique job with custom ID
        job = this.agenda.create(JOB_AIRDROP, jobData);
        job.unique({ 'data.jobId': opts.jobId });
      } else {
        // Create regular job
        job = this.agenda.create(JOB_AIRDROP, jobData);
      }

      // Schedule job
      if (opts?.delayMs && opts.delayMs > 0) {
        const scheduleTime = new Date(Date.now() + opts.delayMs);
        job.schedule(scheduleTime);
      } else {
        job.now();
      }

      await job.save();

      const jobId = opts?.jobId || job.attrs._id?.toString() || 'unknown';
      
      this.logger.info(
        { jobId, itemCount: items.length, delayMs: opts?.delayMs },
        'Airdrop job enqueued successfully'
      );

      return {
        jobId,
        accepted: items.length
      };
    } catch (error) {
      this.logger.error({ error, itemCount: items.length }, 'Failed to enqueue airdrop job');
      throw new Error('queue_enqueue_failed: Failed to enqueue airdrop job');
    }
  }

  /**
   * Schedules a reveal job to execute at a specific time.
   * 
   * @param at - When to execute the reveal (must be in the future)
   * @param opts - Job options including custom ID
   * @returns Promise resolving to job details
   * @throws When scheduling fails or time is in the past
   * 
   * @example
   * ```typescript
   * const result = await queueService.scheduleReveal(
   *   new Date('2024-12-31T00:00:00Z'),
   *   { jobId: 'reveal-2024' }
   * );
   * ```
   */
  async scheduleReveal(
    at: Date,
    opts?: { jobId?: string }
  ): Promise<{ jobId: string }> {
    if (at <= new Date()) {
      throw new Error('queue_enqueue_failed: Reveal time must be in the future');
    }

    await this.ensureStarted();

    try {
      const jobData = {
        at: at.toISOString(),
        ...(opts?.jobId && { jobId: opts.jobId })
      };

      let job;
      if (opts?.jobId) {
        // Use unique job with custom ID
        job = this.agenda.create(JOB_REVEAL, jobData);
        job.unique({ 'data.jobId': opts.jobId });
      } else {
        // Create regular job
        job = this.agenda.create(JOB_REVEAL, jobData);
      }

      job.schedule(at);
      await job.save();

      const jobId = opts?.jobId || job.attrs._id?.toString() || 'unknown';
      
      this.logger.info(
        { jobId, scheduledAt: at.toISOString() },
        'Reveal job scheduled successfully'
      );

      return { jobId };
    } catch (error) {
      this.logger.error({ error, scheduledAt: at.toISOString() }, 'Failed to schedule reveal job');
      throw new Error('queue_enqueue_failed: Failed to schedule reveal job');
    }
  }

  /**
   * Checks the health status of the queue service.
   * 
   * @returns Promise resolving to health information
   * 
   * @example
   * ```typescript
   * const health = await queueService.health();
   * console.log(health.ok ? 'Queue is healthy' : 'Queue has issues');
   * ```
   */
  async health(): Promise<{ ok: boolean; info?: Record<string, unknown> }> {
    try {
      const connection = getConnection();
      const isMongoConnected = connection?.readyState === 1; // 1 = connected
      
      const info: Record<string, unknown> = {
        collection: 'jobs',
        running: this.isStarted,
        mongoConnected: isMongoConnected
      };

      // Try to get job stats if agenda is started
      if (this.isStarted) {
        try {
          // Get basic stats without expensive operations
          const jobs = await this.agenda.jobs({}, { limit: 1 });
          info.hasJobs = jobs.length > 0;
        } catch (error) {
          // Don't fail health check for stats errors
          this.logger.warn({ error }, 'Failed to get job statistics');
        }
      }

      const ok = this.isStarted && isMongoConnected;
      
      return { ok, info };
    } catch (error) {
      this.logger.error({ error }, 'Health check failed');
      return {
        ok: false,
        info: { error: 'health_check_failed' }
      };
    }
  }
}