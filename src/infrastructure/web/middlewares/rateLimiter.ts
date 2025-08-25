import { Request } from 'express';

/**
 * Rate limiting utilities and re-exports from the rate limit configuration.
 * 
 * This module provides convenient access to all rate limiting functionality,
 * including pre-configured limiters for specific endpoints and factory functions
 * for creating custom rate limiters.
 * 
 * Usage:
 * - Use preset limiters (prepareMintLimiters, metadataLimiters, airdropAdminLimiters) for standard endpoints
 * - Use factory functions (createIpLimiter, createWalletLimiter) for custom rate limiting scenarios
 * - Use composeLimiters to combine multiple rate limiting strategies
 */

// Re-export all rate limiting functionality from config
export {
  createIpLimiter,
  createWalletLimiter,
  composeLimiters,
  prepareMintLimiters,
  metadataLimiters,
  airdropAdminLimiters
} from '../../../config/rateLimit';

/**
 * Extracts a rate limiting key from the request.
 * 
 * This helper function attempts to extract a wallet address from the request
 * (either from req.body.wallet or x-wallet header) and falls back to the IP address.
 * This is useful for implementing wallet-based rate limiting with IP fallback.
 * 
 * Priority order:
 * 1. req.body.wallet (for POST requests with wallet in body)
 * 2. req.header('x-wallet') (for requests with wallet in header)
 * 3. req.ip (fallback to IP-based limiting)
 * 
 * @param req - Express request object
 * @returns Rate limiting key (wallet address or IP)
 */
export function keyFromWalletOrIp(req: Request): string {
  // Try to get wallet from request body
  if (req.body && typeof req.body.wallet === 'string' && req.body.wallet.trim()) {
    return req.body.wallet.trim().toLowerCase();
  }
  
  // Try to get wallet from header
  const walletHeader = req.header('x-wallet');
  if (walletHeader && typeof walletHeader === 'string' && walletHeader.trim()) {
    return walletHeader.trim().toLowerCase();
  }
  
  // Fallback to IP address
  return req.ip || 'unknown';
}