import type { Asset } from '../domain/entities/Asset.js';

/**
 * Repository contract for Asset persistence operations.
 * 
 * @remarks
 * Implementations must:
 * - Preserve Asset immutability (return new instances, never mutate)
 * - Not filter sensitive fields (leave that to application layer)
 * - Handle concurrent access appropriately
 * - Throw meaningful errors for constraint violations
 */
export interface AssetRepository {
  /**
   * Persists a new Asset entity.
   * 
   * @param asset - The Asset to save
   * @returns Promise resolving to the saved Asset with any generated fields
   * @throws When asset already exists or validation fails
   */
  save(asset: Asset): Promise<Asset>;

  /**
   * Updates an existing Asset entity.
   * 
   * @param asset - The Asset to update
   * @returns Promise resolving to the updated Asset
   * @throws When asset doesn't exist or version conflicts occur
   */
  update(asset: Asset): Promise<Asset>;

  /**
   * Finds an Asset by its unique identifier.
   * 
   * @param id - The Asset ID to search for
   * @returns Promise resolving to the Asset or null if not found
   */
  findById(id: string): Promise<Asset | null>;

  /**
   * Finds an Asset by its metadata CID.
   * 
   * @param cid - The IPFS CID of the metadata
   * @returns Promise resolving to the Asset or null if not found
   */
  findByMetadataCid(cid: string): Promise<Asset | null>;

  /**
   * Lists Assets with pagination support.
   * 
   * @param params - Pagination parameters
   * @param params.limit - Maximum number of items to return
   * @param params.cursor - Optional cursor for pagination
   * @returns Promise resolving to paginated results
   */
  list(params: { limit: number; cursor?: string }): Promise<{
    items: Asset[];
    nextCursor?: string;
  }>;
}