import { wrapAsync } from '../domain/Result.js';
import type { Result } from '../domain/Result.js';
import type { AppContainer } from '../container.js';
import type { logger } from '../config/logger.js';

// Re-export application types
export type {
  UseCase,
  UseCaseWithCtx,
  Paginated,
  IdempotentResult
} from './ApplicationTypes.js';

/**
 * Minimal context required by most use cases.
 * 
 * @remarks
 * Contains commonly needed dependencies:
 * - `container`: For accessing injected services and repositories
 * - `log`: For structured logging within use cases
 * 
 * Use cases should receive this context to access their dependencies
 * without tight coupling to the DI container structure.
 */
export interface AppContext {
  /** Dependency injection container with all services */
  container: AppContainer;
  /** Structured logger instance */
  log: typeof logger;
}

/**
 * Wraps a Promise in a Result type for consistent error handling.
 * 
 * @template T - The success type of the Promise
 * @param p - The Promise to wrap
 * @returns Promise resolving to Result with success value or error
 * 
 * @remarks
 * Useful for converting throwing functions to Result-based functions.
 * Automatically catches exceptions and wraps them in Result.error.
 * 
 * @example
 * ```typescript
 * const result = await withResult(someAsyncOperation());
 * if (result.success) {
 *   console.log(result.value);
 * } else {
 *   console.error(result.error);
 * }
 * ```
 */
export function withResult<T>(p: Promise<T>): Promise<Result<T, unknown>> {
  return wrapAsync(p);
}

/**
 * Default TTL for prepare operations (in seconds).
 * 
 * @remarks
 * Used for operations that prepare resources (e.g., nonces, mint requests)
 * before they are consumed. Provides a reasonable window for completion
 * while preventing resource leaks.
 */
export const DEFAULT_PREPARE_TTL_SEC = 300; // 5 minutes

/**
 * Maximum quantity allowed per mint operation.
 * 
 * @remarks
 * Prevents abuse and ensures reasonable gas costs for batch operations.
 * Controllers should validate against this limit before processing.
 */
export const MAX_QTY_PER_MINT = 20;