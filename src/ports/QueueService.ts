/**
 * Represents an item in an airdrop batch.
 */
export interface AirdropItem {
  /** The wallet address to receive tokens */
  wallet: string;
  /** The quantity of tokens to airdrop */
  qty: number;
}

/**
 * Service contract for job queue operations (airdrop and reveal scheduling).
 * 
 * @remarks
 * Implementations should handle:
 * - Job persistence and recovery
 * - Retry logic with exponential backoff
 * - Dead letter queues for failed jobs
 * - Monitoring and health checks
 */
export interface QueueService {
  /**
   * Enqueues an airdrop job with multiple recipients.
   * 
   * @param items - Array of airdrop recipients and quantities
   * @param opts - Job options
   * @param opts.jobId - Optional custom job ID
   * @param opts.delayMs - Optional delay before processing (milliseconds)
   * @returns Promise resolving to job details
   * @throws When queue is unavailable or items are invalid
   */
  enqueueAirdrop(
    items: AirdropItem[],
    opts?: { jobId?: string; delayMs?: number }
  ): Promise<{ jobId: string; accepted: number }>;

  /**
   * Schedules a reveal job to execute at a specific time.
   * 
   * @param at - When to execute the reveal
   * @param opts - Job options
   * @param opts.jobId - Optional custom job ID
   * @returns Promise resolving to job details
   * @throws When scheduling fails or time is in the past
   */
  scheduleReveal(
    at: Date,
    opts?: { jobId?: string }
  ): Promise<{ jobId: string }>;

  /**
   * Checks the health status of the queue system.
   * 
   * @returns Promise resolving to health information
   * @remarks Optional method for monitoring purposes
   */
  health?(): Promise<{ ok: boolean; info?: Record<string, unknown> }>;
}