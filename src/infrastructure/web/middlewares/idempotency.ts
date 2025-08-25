import { Request, Response, NextFunction } from 'express';
import { IdempotencyStore } from '../../../ports/IdempotencyStore';

// Extend Express Request type to include idempotency key
declare module 'express-serve-static-core' {
  interface Request {
    idempotencyKey?: string;
  }
}

/**
 * Middleware to extract and validate the Idempotency-Key header.
 * 
 * This middleware reads the 'Idempotency-Key' header from the request,
 * validates it, and stores it in req.idempotencyKey for use by subsequent
 * middleware and route handlers.
 * 
 * @param required - Whether the idempotency key is required (default: false)
 * @returns Express middleware function
 */
export function extractIdempotencyKey(required = false) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.header('Idempotency-Key');

    if (!key || typeof key !== 'string' || key.trim().length === 0) {
      if (required) {
        return res.status(400).json({
          error: 'idempotency_key_required'
        });
      }
      return next();
    }

    req.idempotencyKey = key.trim();
    next();
  };
}

/**
 * Middleware to short-circuit requests if a response is already stored for the idempotency key.
 * 
 * This middleware checks if there's already a stored response for the current
 * idempotency key. If found, it returns that response immediately without
 * processing the request further. The actual storage of responses should be
 * handled by the use case or controller after generating the response.
 * 
 * @param store - IdempotencyStore instance to check for existing responses
 * @returns Express middleware function
 */
export function shortCircuitIfStored(store: IdempotencyStore) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.idempotencyKey) {
      return next();
    }

    try {
      const storedValue = await store.get(req.idempotencyKey);
      
      if (!storedValue) {
        return next();
      }

      // Check if stored value looks like a response object
      if (typeof storedValue === 'object' && storedValue !== null) {
        const response = storedValue as Record<string, unknown>;
        
        // Handle job-based responses (airdrop, etc.)
        if ('jobId' in response && 'accepted' in response) {
          return res.status(202).json(response);
        }
        
        // Handle stored HTTP responses
        if ('statusCode' in response && 'body' in response) {
          const statusCode = typeof response.statusCode === 'number' ? response.statusCode : 200;
          return res.status(statusCode).json(response.body);
        }
        
        // Default to returning the stored value as-is
        return res.json(response);
      }

      // If we can't determine the response format, continue processing
      next();
    } catch (error) {
      // If there's an error checking the store, continue with normal processing
      // The error will be logged by the store implementation
      next();
    }
  };
}