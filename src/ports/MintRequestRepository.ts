import type { MintRequest } from '../domain/entities/MintRequest.js';

/**
 * Repository contract for MintRequest persistence and lifecycle management.
 * 
 * @remarks
 * Implementations should handle:
 * - Atomic updates for status transitions
 * - Efficient queries by wallet and nonce combinations
 * - Bulk operations for expiration management
 */
export interface MintRequestRepository {
  /**
   * Persists a new MintRequest entity.
   * 
   * @param req - The MintRequest to save
   * @returns Promise resolving to the saved MintRequest
   * @throws When request already exists or validation fails
   */
  save(req: MintRequest): Promise<MintRequest>;

  /**
   * Updates an existing MintRequest entity.
   * 
   * @param req - The MintRequest to update
   * @returns Promise resolving to the updated MintRequest
   * @throws When request doesn't exist or invalid state transition
   */
  update(req: MintRequest): Promise<MintRequest>;

  /**
   * Finds a MintRequest by its unique identifier.
   * 
   * @param id - The MintRequest ID to search for
   * @returns Promise resolving to the MintRequest or null if not found
   */
  findById(id: string): Promise<MintRequest | null>;

  /**
   * Finds a MintRequest by wallet address and nonce combination.
   * 
   * @param wallet - The wallet address
   * @param nonce - The nonce value
   * @returns Promise resolving to the MintRequest or null if not found
   */
  findByWalletAndNonce(wallet: string, nonce: string): Promise<MintRequest | null>;

  /**
   * Marks a MintRequest as used with the given timestamp.
   * 
   * @param id - The MintRequest ID
   * @param usedAt - When the request was used
   * @returns Promise resolving to true if marked successfully, false if not found
   */
  markUsed(id: string, usedAt: Date): Promise<boolean>;

  /**
   * Marks MintRequests older than the given date as expired.
   * 
   * @param now - Current timestamp for expiration comparison
   * @returns Promise resolving to the number of requests marked as expired
   */
  expireOlderThan(now: Date): Promise<number>;
}