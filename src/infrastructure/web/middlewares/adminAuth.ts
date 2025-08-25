import { Request, Response, NextFunction } from 'express';
import { env } from '../../../config/env';

/**
 * Middleware to require admin API key authentication.
 * 
 * This middleware checks the 'x-api-key' header against the configured
 * admin API key. If the key is missing or invalid, it returns a 401 error.
 * 
 * @returns Express middleware function
 */
export function requireAdminApiKey() {
  return (req: Request, res: Response, next: NextFunction): void => {
    const apiKey = req.header('x-api-key');
    
    if (apiKey !== env.ADMIN_API_KEY) {
      return res.status(401).json({
        error: 'unauthorized'
      });
    }
    
    next();
  };
}

/**
 * Middleware to require a specific API key for authentication.
 * 
 * This is a more flexible version that allows specifying a custom
 * expected API key instead of using the default admin key.
 * 
 * @param expectedKey - The expected API key value (optional, defaults to admin key)
 * @returns Express middleware function
 */
export function requireApiKey(expectedKey?: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const apiKey = req.header('x-api-key');
    const keyToCheck = expectedKey ?? env.ADMIN_API_KEY;
    
    if (apiKey !== keyToCheck) {
      return res.status(401).json({
        error: 'unauthorized'
      });
    }
    
    next();
  };
}