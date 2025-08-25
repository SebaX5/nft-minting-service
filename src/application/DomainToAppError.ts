import type { DomainError, DomainErrorCode } from '../domain/errors/DomainError.js';
import { isDomainError } from '../domain/errors/DomainError.js';
import type { Result } from '../domain/Result.js';
import { AppError } from '../errors/AppError.js';

/**
 * Maps domain error codes to HTTP status codes.
 * 
 * @param code - The domain error code to map
 * @returns The corresponding HTTP status code
 * 
 * @remarks
 * This mapping ensures consistent HTTP responses across all endpoints.
 * Controllers should use this for translating domain errors to HTTP responses.
 */
export function mapCodeToStatus(code: DomainErrorCode): number {
  switch (code) {
    case 'validation_error':
    case 'invariant_violation':
    case 'policy_violation':
    case 'nonce_invalid':
      return 400;
    
    case 'not_found':
      return 404;
    
    case 'conflict':
    case 'nonce_used':
      return 409;
    
    case 'expired':
      return 410;
    
    case 'unauthorized_operation':
      return 403;
    
    case 'rate_limited':
      return 429;
    
    default:
      return 500;
  }
}

/**
 * Converts any error to a standardized AppError for HTTP responses.
 * 
 * @param e - The error to convert (DomainError, Error, string, or unknown)
 * @returns AppError suitable for HTTP response
 * 
 * @remarks
 * This function ensures:
 * - No sensitive information leaks in error messages
 * - Consistent error structure across all endpoints
 * - Proper HTTP status codes based on error types
 * - Safe handling of unknown error types
 */
export function toAppError(e: unknown): AppError {
  // Handle domain errors with proper status mapping
  if (isDomainError(e)) {
    const status = mapCodeToStatus(e.code);
    return new AppError(
      e.message,
      status,
      e.code,
      e.details
    );
  }
  
  // Handle standard JavaScript errors
  if (e instanceof Error) {
    return new AppError(
      'Internal server error',
      500,
      'internal_error',
      { originalMessage: e.message }
    );
  }
  
  // Handle string errors (usually validation messages)
  if (typeof e === 'string') {
    return new AppError(
      e,
      400,
      'bad_request'
    );
  }
  
  // Handle completely unknown errors
  return new AppError(
    'An unexpected error occurred',
    500,
    'unknown_error',
    { type: typeof e }
  );
}

/**
 * Wraps a Result with domain errors, converting errors to AppErrors.
 * 
 * @template T - The success type of the Result
 * @param res - The Result to wrap
 * @param fallbackMsg - Optional fallback message for unknown errors
 * @returns Result with AppError instead of domain errors
 * 
 * @remarks
 * Useful for controllers that need to convert domain Results to HTTP-ready Results.
 * Preserves success values while standardizing error handling.
 */
export function wrapDomain<T>(
  res: Result<T, unknown>,
  fallbackMsg?: string
): Result<T, AppError> {
  if (res.success) {
    return res;
  }
  
  const appError = toAppError(res.error);
  
  // Override message if fallback provided and it's a generic error
  if (fallbackMsg && appError.code === 'unknown_error') {
    return {
      success: false,
      error: new AppError(
        fallbackMsg,
        appError.statusCode,
        appError.code,
        appError.details
      )
    };
  }
  
  return {
    success: false,
    error: appError
  };
}