import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { validateBody } from '../middlewares/requestValidation';
import { wrapAsync } from '../middlewares/errorHandler';
import { PrepareLazyMintUseCase } from '../../../application/use-cases/PrepareLazyMint';
import { parsePrepareMintInput } from '../../../application/dto/PrepareMintDTO';
import { AppContext } from '../../../application';
import { createLogger } from '../../../config/logger';

const log = createLogger('web:mint');

/**
 * Zod schema for mint preparation request body.
 */
const prepareMintSchema = z.object({
  wallet: z.string().min(1, 'Wallet address is required'),
  qty: z.number().int().min(1, 'Quantity must be at least 1'),
  proof: z.array(z.string()).default([]),
  priceWei: z.string().optional(),
  expiresInSec: z.number().int().min(60).max(1800).optional()
});

/**
 * Creates mint preparation handler for POST /nft/mint/prepare endpoint.
 * 
 * @param ctx - Application context with dependencies
 * @returns Express handler function
 */
export function prepareMintHandler(ctx: AppContext) {
  return async (req: Request, res: Response): Promise<void> => {
    log.info('Processing mint preparation request');
    
    try {
      // Additional DTO validation with defaults
      const input = parsePrepareMintInput(req.body, {
        maxQty: 20,
        defaultTtlSec: 300
      });
      
      // Execute use case
      const useCase = new PrepareLazyMintUseCase();
      const result = await useCase.execute(ctx, input);
      
      if (result.isErr()) {
        throw result.error;
      }
      
      const { signature, nonce, expiresAt, domain, types, value } = result.value;
      
      log.info('Mint preparation completed successfully', { nonce, expiresAt });
      
      res.status(200).json({
        signature,
        nonce,
        expiresAt,
        domain,
        types,
        value
      });
    } catch (error) {
      log.error('Failed to prepare mint', { error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  };
}

/**
 * Builds the mint router with all endpoints.
 * 
 * @param ctx - Application context with dependencies
 * @returns Express router
 */
export function buildMintRouter(ctx: AppContext): Router {
  const router = Router();
  
  router.post(
    '/mint/prepare',
    validateBody(prepareMintSchema),
    wrapAsync(prepareMintHandler(ctx))
  );
  
  return router;
}