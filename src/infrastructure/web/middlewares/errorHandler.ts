import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../../errors/AppError';
import { toAppError } from '../../../application/DomainToAppError';
import { env } from '../../../config/env';

/**
 * Global error handler middleware for Express applications.
 * 
 * This middleware should be placed at the end of the middleware chain to catch
 * all errors that occur during request processing. It converts domain errors
 * to appropriate HTTP responses and ensures consistent error formatting.
 * 
 * Usage:
 * ```typescript
 * app.use(errorHandler);
 * ```
 * 
 * @param err - The error object (can be any type)
 * @param req - Express request object
 * @param res - Express response object
 * @param _next - Express next function (unused but required for error middleware signature)
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Convert to AppError if not already one
  const appErr = err instanceof AppError ? err : toAppError(err);

  // Base response structure
  const response: Record<string, unknown> = {
    error: appErr.code,
    message: appErr.message
  };

  // Add debug info in non-production environments
  if (env.NODE_ENV !== 'production') {
    response.debug = {
      path: req.path,
      method: req.method
    };
  }

  res.status(appErr.httpStatus).json(response);
}

/**
 * Wrapper for async route handlers to automatically catch and forward errors.
 * 
 * This utility eliminates the need for try-catch blocks in async route handlers
 * by automatically catching any thrown errors and passing them to the error handler.
 * 
 * Usage:
 * ```typescript
 * app.get('/users', wrapAsync(async (req, res) => {
 *   const users = await userService.getAll();
 *   res.json(users);
 * }));
 * ```
 * 
 * @param fn - Async route handler function
 * @returns Express middleware function
 */
export function wrapAsync(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}