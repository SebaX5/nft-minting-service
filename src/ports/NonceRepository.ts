import type { Nonce } from '../domain/entities/Nonce.js';

/**
 * Repository contract for Nonce persistence and lifecycle management.
 * 
 * @remarks
 * Implementations should:
 * - Ensure atomic operations for nonce state changes
 * - Provide efficient cleanup of expired nonces
 * - Handle concurrent access to prevent double-spending
 */
export interface NonceRepository {
  /**
   * Persists a new Nonce entity.
   * 
   * @param n - The Nonce to save
   * @returns Promise resolving to the saved Nonce
   * @throws When nonce already exists for the wallet
   */
  save(n: Nonce): Promise<Nonce>;

  /**
   * Finds an active (unused and not expired) Nonce for a wallet.
   * 
   * @param wallet - The wallet address
   * @param nonce - The nonce value
   * @returns Promise resolving to the Nonce or null if not found/inactive
   */
  findActive(wallet: string, nonce: string): Promise<Nonce | null>;

  /**
   * Marks a Nonce as used with the given timestamp.
   * 
   * @param wallet - The wallet address
   * @param nonce - The nonce value
   * @param usedAt - When the nonce was used
   * @returns Promise resolving to true if marked successfully, false if not found
   */
  markUsed(wallet: string, nonce: string, usedAt: Date): Promise<boolean>;

  /**
   * Removes expired Nonces from storage.
   * 
   * @param now - Current timestamp for expiration comparison
   * @returns Promise resolving to the number of nonces purged
   */
  purgeExpired(now: Date): Promise<number>;
}