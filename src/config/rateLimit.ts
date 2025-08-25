import rateLimit, { type RateLimitRequestHandler } from 'express-rate-limit';
import type { Request } from 'express';
import { env } from './env.js';

/**
 * Opciones base para configurar limiters
 */
interface LimiterOptions {
  windowMs?: number;
  max?: number;
}

/**
 * Crea un rate limiter basado en IP
 * @param options - Configuración del limiter
 * @returns Middleware de rate limiting por IP
 */
export function createIpLimiter(options: LimiterOptions = {}): RateLimitRequestHandler {
  const { windowMs = 60_000, max = env.RATE_LIMIT_PER_MINUTE } = options;
  
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: (req, res) => {
      const retryAfterSec = Math.ceil(windowMs / 1000);
      return {
        error: 'rate_limited',
        retryAfterSec,
      };
    },
  });
}

/**
 * Crea un rate limiter basado en wallet address
 * @param options - Configuración del limiter  
 * @returns Middleware de rate limiting por wallet
 */
export function createWalletLimiter(options: LimiterOptions = {}): RateLimitRequestHandler {
  const { windowMs = 60_000, max = env.RATE_LIMIT_PER_MINUTE } = options;
  
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req: Request) => {
      // Intentar extraer wallet de body o header
      const wallet = req.body?.wallet || req.headers['x-wallet'];
      
      // Si no hay wallet, usar IP como fallback
      if (!wallet || typeof wallet !== 'string') {
        return req.ip || 'unknown';
      }
      
      return `wallet:${wallet.toLowerCase()}`;
    },
    message: (req, res) => {
      const retryAfterSec = Math.ceil(windowMs / 1000);
      return {
        error: 'rate_limited', 
        retryAfterSec,
      };
    },
  });
}

/**
 * Combina múltiples limiters en un array de middlewares
 * @param limiters - Array de rate limiters
 * @returns Array de middlewares para aplicar en rutas
 */
export function composeLimiters(...limiters: RateLimitRequestHandler[]): RateLimitRequestHandler[] {
  return limiters;
}

/**
 * Presets de limiters para diferentes endpoints
 */

/**
 * Rate limiters para endpoints de minting
 * Combina límite por IP (5/min) y por wallet (5/min)
 */
export const prepareMintLimiters = composeLimiters(
  createIpLimiter({ max: 5 }),
  createWalletLimiter({ max: 5 })
);

/**
 * Rate limiter para endpoints de metadata
 * Límite más permisivo por IP (30/min)
 */
export const metadataLimiters = composeLimiters(
  createIpLimiter({ max: 30 })
);

/**
 * Rate limiter para endpoints administrativos de airdrop
 * Límite moderado por IP (10/min)
 */
export const airdropAdminLimiters = composeLimiters(
  createIpLimiter({ max: 10 })
);