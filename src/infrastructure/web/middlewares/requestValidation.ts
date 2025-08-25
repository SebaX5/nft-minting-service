import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../../errors/AppError';

// Extend Express Request type to include validated data
declare module 'express-serve-static-core' {
  interface Request {
    validated?: {
      body?: unknown;
      query?: unknown;
      params?: unknown;
      headers?: unknown;
    };
  }
}

/**
 * Formats Zod validation errors into a concise error message.
 * @param error - Zod validation error
 * @returns Formatted error message
 */
function formatZodError(error: z.ZodError): string {
  return error.issues
    .map(issue => `${issue.path.join('.')}: ${issue.message}`)
    .join(', ');
}

/**
 * Creates a middleware to validate request body against a Zod schema.
 * 
 * @param schema - Zod schema to validate against
 * @returns Express middleware function
 */
export function validateBody(schema: z.ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validated = schema.parse(req.body);
      req.validated = req.validated || {};
      req.validated.body = validated;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new AppError(
          'validation_error',
          `Body validation failed: ${formatZodError(error)}`,
          400
        );
      }
      throw error;
    }
  };
}

/**
 * Creates a middleware to validate request query parameters against a Zod schema.
 * 
 * @param schema - Zod schema to validate against
 * @returns Express middleware function
 */
export function validateQuery(schema: z.ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validated = schema.parse(req.query);
      req.validated = req.validated || {};
      req.validated.query = validated;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new AppError(
          'validation_error',
          `Query validation failed: ${formatZodError(error)}`,
          400
        );
      }
      throw error;
    }
  };
}

/**
 * Creates a middleware to validate request parameters against a Zod schema.
 * 
 * @param schema - Zod schema to validate against
 * @returns Express middleware function
 */
export function validateParams(schema: z.ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validated = schema.parse(req.params);
      req.validated = req.validated || {};
      req.validated.params = validated;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new AppError(
          'validation_error',
          `Params validation failed: ${formatZodError(error)}`,
          400
        );
      }
      throw error;
    }
  };
}

/**
 * Creates a middleware to validate request headers against a Zod schema.
 * 
 * @param schema - Zod schema to validate against
 * @returns Express middleware function
 */
export function validateHeaders(schema: z.ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validated = schema.parse(req.headers);
      req.validated = req.validated || {};
      req.validated.headers = validated;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new AppError(
          'validation_error',
          `Headers validation failed: ${formatZodError(error)}`,
          400
        );
      }
      throw error;
    }
  };
}