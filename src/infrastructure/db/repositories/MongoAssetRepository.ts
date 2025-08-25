import { FilterQuery, Types } from 'mongoose';
import { AssetRepository } from '../../../ports/AssetRepository';
import { Asset } from '../../../domain/entities/Asset';
import { AssetMongoModel, toDomain, fromDomain } from '../models/AssetModel';

/**
 * @fileoverview MongoDB implementation of AssetRepository using Mongoose.
 * Provides CRUD operations and cursor-based pagination for Asset entities.
 */

export class MongoAssetRepository implements AssetRepository {
  /**
   * Saves a new Asset entity to the database.
   * @param asset - The Asset entity to save
   * @returns Promise resolving to the saved Asset entity
   * @throws Error if save operation fails
   */
  async save(asset: Asset): Promise<Asset> {
    try {
      const data = fromDomain(asset);
      const doc = new AssetMongoModel(data);
      const savedDoc = await doc.save();
      return toDomain(savedDoc);
    } catch (error: any) {
      if (error.code === 11000) {
        throw new Error('Asset with this metadata CID already exists');
      }
      throw new Error(`Failed to save asset: ${error.message}`);
    }
  }

  /**
   * Updates an existing Asset entity in the database.
   * @param asset - The Asset entity to update
   * @returns Promise resolving to the updated Asset entity
   * @throws Error if asset not found or update fails
   */
  async update(asset: Asset): Promise<Asset> {
    try {
      const data = fromDomain(asset);
      let selector: FilterQuery<any>;

      // Use metadataCid as primary selector
      if (asset.metadataCid) {
        selector = { metadataCid: asset.metadataCid };
      } else {
        throw new Error('Asset must have metadataCid for update operation');
      }

      const updatedDoc = await AssetMongoModel.findOneAndUpdate(
        selector,
        { $set: data },
        { new: true }
      );

      if (!updatedDoc) {
        throw new Error('Asset not found');
      }

      return toDomain(updatedDoc);
    } catch (error: any) {
      if (error.message === 'Asset not found') {
        throw error;
      }
      if (error.code === 11000) {
        throw new Error('Asset with this metadata CID already exists');
      }
      throw new Error(`Failed to update asset: ${error.message}`);
    }
  }

  /**
   * Finds an Asset by its MongoDB ObjectId.
   * @param id - The ObjectId as string or ObjectId
   * @returns Promise resolving to Asset entity or null if not found
   */
  async findById(id: string): Promise<Asset | null> {
    try {
      if (!Types.ObjectId.isValid(id)) {
        return null;
      }

      const doc = await AssetMongoModel.findById(id);
      return doc ? toDomain(doc) : null;
    } catch (error: any) {
      throw new Error(`Failed to find asset by id: ${error.message}`);
    }
  }

  /**
   * Finds an Asset by its metadata CID.
   * @param cid - The metadata CID to search for
   * @returns Promise resolving to Asset entity or null if not found
   */
  async findByMetadataCid(cid: string): Promise<Asset | null> {
    try {
      const doc = await AssetMongoModel.findOne({ metadataCid: cid });
      return doc ? toDomain(doc) : null;
    } catch (error: any) {
      throw new Error(`Failed to find asset by metadata CID: ${error.message}`);
    }
  }

  /**
   * Lists Assets with cursor-based pagination.
   * @param options - Pagination options with limit and cursor
   * @returns Promise resolving to paginated results
   */
  async list(options: { limit?: number; cursor?: string }): Promise<{
    items: Asset[];
    nextCursor?: string;
  }> {
    try {
      // Ensure limit is within bounds
      const limit = Math.min(Math.max(options.limit || 50, 1), 1000);
      
      let filter: FilterQuery<any> = {};
      
      // Apply cursor for pagination
      if (options.cursor) {
        if (!Types.ObjectId.isValid(options.cursor)) {
          throw new Error('Invalid cursor format');
        }
        filter._id = { $gt: new Types.ObjectId(options.cursor) };
      }

      // Fetch one extra to determine if there are more results
      const docs = await AssetMongoModel
        .find(filter)
        .sort({ _id: 1 })
        .limit(limit + 1)
        .exec();

      const hasMore = docs.length > limit;
      const items = docs.slice(0, limit);
      
      const assets = items.map(doc => toDomain(doc));
      
      const result: { items: Asset[]; nextCursor?: string } = {
        items: assets,
      };

      // Set nextCursor if there are more results
      if (hasMore && items.length > 0) {
        result.nextCursor = String(items[items.length - 1]._id);
      }

      return result;
    } catch (error: any) {
      throw new Error(`Failed to list assets: ${error.message}`);
    }
  }
}