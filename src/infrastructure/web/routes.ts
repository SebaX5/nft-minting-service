import { Router } from 'express';
import { prepareMintLimiters, metadataLimiters, airdropAdminLimiters } from '../../config/rateLimit';
import { env } from '../../config/env';

/**
 * Builds and configures the API router with all endpoints and middleware.
 * @returns Configured Express router
 */
export function buildApiRouter(): Router {
  const router = Router();

  // POST /metadata - Create NFT metadata
  router.post('/metadata', metadataLimiters, (req, res) => {
    res.status(501).json({
      error: 'not_implemented',
      hint: 'use-case CreateMetadata vendrá en controllers'
    });
  });

  // POST /mint/prepare - Prepare lazy mint
  router.post('/mint/prepare', prepareMintLimiters, (req, res) => {
    res.status(501).json({
      error: 'not_implemented',
      hint: 'use-case PrepareLazyMint vendrá en controllers'
    });
  });

  // POST /airdrop - Admin airdrop endpoint
  router.post('/airdrop', airdropAdminLimiters, (req, res, next) => {
    // Validate admin API key
    const apiKey = req.headers['x-api-key'];
    if (apiKey !== env.ADMIN_API_KEY) {
      return res.status(401).json({
        error: 'unauthorized'
      });
    }

    // Temporary 501 response
    res.status(501).json({
      error: 'not_implemented',
      hint: 'use-case Airdrop vendrá en controllers'
    });
  });

  // GET /version - Service version info
  router.get('/version', (req, res) => {
    res.json({
      version: process.env.VERSION ?? 'dev',
      commit: process.env.COMMIT_SHA ?? 'unknown'
    });
  });

  return router;
}