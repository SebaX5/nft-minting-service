/**
 * Store contract for idempotency key management.
 * 
 * @remarks
 * Used to prevent duplicate operations based on client-provided
 * idempotency keys (e.g., from Idempotency-Key headers).
 * 
 * Implementations should:
 * - Handle concurrent access safely
 * - Provide configurable TTL for automatic cleanup
 * - Store values efficiently (consider serialization)
 */
export interface IdempotencyStore {
  /**
   * Stores a value if the key doesn't already exist.
   * 
   * @param key - The idempotency key
   * @param value - The value to store
   * @param ttlSec - Time-to-live in seconds
   * @returns Promise resolving to operation result
   */
  putIfAbsent(
    key: string,
    value: unknown,
    ttlSec: number
  ): Promise<{ created: boolean; storedValue?: unknown }>;

  /**
   * Retrieves a value by its key.
   * 
   * @param key - The idempotency key to look up
   * @returns Promise resolving to the stored value or undefined
   */
  get(key: string): Promise<unknown | undefined>;

  /**
   * Deletes a value by its key.
   * 
   * @param key - The idempotency key to delete
   * @returns Promise that resolves when deletion is complete
   */
  del(key: string): Promise<void>;
}