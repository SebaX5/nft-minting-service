import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { validateBody } from '../middlewares/requestValidation';
import { wrapAsync } from '../middlewares/errorHandler';
import { extractIdempotencyKey, shortCircuitIfStored } from '../middlewares/idempotency';
import { requireAdminApiKey } from '../middlewares/adminAuth';
import { AirdropUseCase } from '../../../application/use-cases/Airdrop';
import { parseAirdropInput } from '../../../application/dto/AirdropDTO';
import { AppContext } from '../../../application';
import { IdempotencyStore } from '../../../ports/IdempotencyStore';
import { createLogger } from '../../../config/logger';

const log = createLogger('web:airdrop');

/**
 * Zod schema for airdrop request body.
 */
const airdropSchema = z.object({
  items: z.array(
    z.object({
      wallet: z.string().min(1, 'Wallet address is required'),
      qty: z.number().int().min(1, 'Quantity must be at least 1')
    })
  ).min(1, 'At least one item is required')
});

/**
 * Creates airdrop handler for POST /nft/airdrop endpoint.
 * 
 * @param ctx - Application context with dependencies and optional idempotency store
 * @returns Express handler function
 */
export function airdropHandler(
  ctx: AppContext & { idp?: IdempotencyStore }
) {
  return async (req: Request, res: Response): Promise<void> => {
    log.info('Processing airdrop request');
    
    try {
      // Additional DTO validation with limits
      const input = parseAirdropInput(req.body, {
        maxBatch: 1000,
        maxQtyPerWallet: 20
      });
      
      // Extract idempotency key from middleware
      const idempotencyKey = (req as any).idempotencyKey as string | undefined;
      
      // Execute use case
      const useCase = new AirdropUseCase();
      const result = await useCase.execute(ctx, {
        ...input,
        idempotencyKey
      });
      
      if (result.isErr()) {
        throw result.error;
      }
      
      const { jobId, accepted, duplicates } = result.value;
      
      log.info('Airdrop request processed successfully', { jobId, accepted, duplicates: duplicates?.length });
      
      const response: any = {
        jobId,
        accepted
      };
      
      if (duplicates && duplicates.length > 0) {
        response.duplicates = duplicates;
      }
      
      res.status(202).json(response);
    } catch (error) {
      log.error('Failed to process airdrop', { error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  };
}

/**
 * Builds the airdrop router with all endpoints and middlewares.
 * 
 * @param ctx - Application context with dependencies and optional idempotency store
 * @returns Express router
 */
export function buildAirdropRouter(
  ctx: AppContext & { idp?: IdempotencyStore }
): Router {
  const router = Router();
  
  router.post(
    '/airdrop',
    requireAdminApiKey(),
    extractIdempotencyKey(false),
    ctx.idp ? shortCircuitIfStored(ctx.idp) : (_req, _res, next) => next(),
    validateBody(airdropSchema),
    wrapAsync(airdropHandler(ctx))
  );
  
  return router;
}