import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { validateBody } from '../middlewares/requestValidation';
import { wrapAsync } from '../middlewares/errorHandler';
import { CreateMetadataUseCase } from '../../../application/use-cases/CreateMetadata';
import { parseCreateMetadataInput } from '../../../application/dto/CreateMetadataDTO';
import { AppContext } from '../../../application';
import { createLogger } from '../../../config/logger';

const log = createLogger('web:metadata');

/**
 * Zod schema for metadata creation request body.
 * Validates that image has either cid OR url (exclusive).
 */
const createMetadataSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  image: z.object({
    cid: z.string().optional(),
    url: z.string().optional()
  }).refine(
    (data) => (data.cid && !data.url) || (!data.cid && data.url),
    { message: 'Image must have either cid or url, but not both' }
  ),
  attributes: z.array(
    z.object({
      trait_type: z.string(),
      value: z.union([z.string(), z.number()])
    })
  ).optional()
});

/**
 * Creates metadata handler for POST /nft/metadata endpoint.
 * 
 * @param ctx - Application context with dependencies
 * @returns Express handler function
 */
export function createMetadataHandler(ctx: AppContext) {
  return async (req: Request, res: Response): Promise<void> => {
    log.info('Processing metadata creation request');
    
    try {
      // Additional DTO validation
      const input = parseCreateMetadataInput(req.body);
      
      // Execute use case
      const useCase = new CreateMetadataUseCase();
      const result = await useCase.execute(ctx, input);
      
      if (result.isErr()) {
        throw result.error;
      }
      
      const { metadataCid, assetId } = result.value;
      
      log.info('Metadata created successfully', { assetId, metadataCid });
      
      res.status(201).json({
        metadataCid,
        assetId
      });
    } catch (error) {
      log.error('Failed to create metadata', { error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  };
}

/**
 * Builds the metadata router with all endpoints.
 * 
 * @param ctx - Application context with dependencies
 * @returns Express router
 */
export function buildMetadataRouter(ctx: AppContext): Router {
  const router = Router();
  
  router.post(
    '/metadata',
    validateBody(createMetadataSchema),
    wrapAsync(createMetadataHandler(ctx))
  );
  
  return router;
}