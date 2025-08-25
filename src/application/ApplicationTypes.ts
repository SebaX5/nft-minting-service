import type { Result } from '../domain/Result.js';
import type { DomainError } from '../domain/errors/DomainError.js';

/**
 * Generic contract for use cases without external context.
 * 
 * @template I - Input type for the use case
 * @template O - Output type for the use case
 * 
 * @remarks
 * Use cases should:
 * - Be framework-agnostic (no Express, HTTP, etc.)
 * - Return Result types for consistent error handling
 * - Focus on business logic orchestration
 * - Delegate I/O operations to injected ports
 */
export interface UseCase<I, O> {
  /**
   * Executes the use case with the given input.
   * 
   * @param input - The input data for the use case
   * @returns Promise resolving to Result with success value or error
   */
  execute(input: I): Promise<Result<O, DomainError | string>>;
}

/**
 * Generic contract for use cases that require external context.
 * 
 * @template C - Context type (e.g., AppContext with dependencies)
 * @template I - Input type for the use case
 * @template O - Output type for the use case
 * 
 * @remarks
 * Useful for use cases that need access to:
 * - Dependency injection container
 * - Logger instances
 * - Request-scoped data
 * - Transaction contexts
 */
export interface UseCaseWithCtx<C, I, O> {
  /**
   * Executes the use case with context and input.
   * 
   * @param ctx - The execution context
   * @param input - The input data for the use case
   * @returns Promise resolving to Result with success value or error
   */
  execute(ctx: C, input: I): Promise<Result<O, DomainError | string>>;
}

/**
 * Standard pagination result structure.
 * 
 * @template T - Type of items in the paginated result
 * 
 * @remarks
 * Provides cursor-based pagination for efficient large dataset traversal.
 * Controllers can map this to HTTP responses with appropriate headers.
 */
export interface Paginated<T> {
  /** Array of items for the current page */
  items: T[];
  /** Optional cursor for fetching the next page */
  nextCursor?: string;
}

/**
 * Result structure for idempotent operations.
 * 
 * @template T - Type of the operation result value
 * 
 * @remarks
 * Used with Idempotency-Key headers to prevent duplicate operations.
 * - `created: true` means the operation was executed
 * - `created: false` means the operation was already performed
 * - `value` contains the result in both cases
 */
export interface IdempotentResult<T> {
  /** Whether this operation created a new resource */
  created: boolean;
  /** The result value (new or previously created) */
  value: T;
}