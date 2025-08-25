import { Types } from 'mongoose';
import { MintRequestRepository } from '../../../ports/MintRequestRepository';
import { MintRequest } from '../../../domain/entities/MintRequest';
import { MintRequestMongoModel, toDomain, fromDomain } from '../models/MintRequestModel';

/**
 * @fileoverview MongoDB implementation of MintRequestRepository using Mongoose.
 * Handles lazy mint request persistence with status management and expiration.
 */

export class MongoMintRequestRepository implements MintRequestRepository {
  /**
   * Saves a new MintRequest entity to the database.
   * @param request - The MintRequest entity to save
   * @returns Promise resolving to the saved MintRequest entity
   * @throws Error if save operation fails or conflicts with existing request
   */
  async save(request: MintRequest): Promise<MintRequest> {
    try {
      const data = fromDomain(request);
      const doc = new MintRequestMongoModel(data);
      const savedDoc = await doc.save();
      return toDomain(savedDoc);
    } catch (error: any) {
      if (error.code === 11000) {
        throw new Error('MintRequest with this wallet and nonce already exists');
      }
      throw new Error(`Failed to save mint request: ${error.message}`);
    }
  }

  /**
   * Updates an existing MintRequest entity in the database.
   * @param request - The MintRequest entity to update
   * @returns Promise resolving to the updated MintRequest entity
   * @throws Error if request not found or update fails
   */
  async update(request: MintRequest): Promise<MintRequest> {
    try {
      const data = fromDomain(request);
      let selector: any;

      // Use wallet and nonce as primary selector
      if (request.wallet && request.nonce) {
        selector = { 
          wallet: request.wallet.toLowerCase(), 
          nonce: request.nonce 
        };
      } else {
        throw new Error('MintRequest must have wallet and nonce for update operation');
      }

      const updatedDoc = await MintRequestMongoModel.findOneAndUpdate(
        selector,
        { $set: data },
        { new: true }
      );

      if (!updatedDoc) {
        throw new Error('MintRequest not found');
      }

      return toDomain(updatedDoc);
    } catch (error: any) {
      if (error.message === 'MintRequest not found') {
        throw error;
      }
      if (error.code === 11000) {
        throw new Error('MintRequest with this wallet and nonce already exists');
      }
      throw new Error(`Failed to update mint request: ${error.message}`);
    }
  }

  /**
   * Finds a MintRequest by its MongoDB ObjectId.
   * @param id - The ObjectId as string
   * @returns Promise resolving to MintRequest entity or null if not found
   */
  async findById(id: string): Promise<MintRequest | null> {
    try {
      if (!Types.ObjectId.isValid(id)) {
        return null;
      }

      const doc = await MintRequestMongoModel.findById(id);
      return doc ? toDomain(doc) : null;
    } catch (error: any) {
      throw new Error(`Failed to find mint request by id: ${error.message}`);
    }
  }

  /**
   * Finds a MintRequest by wallet address and nonce.
   * @param wallet - The wallet address
   * @param nonce - The nonce value
   * @returns Promise resolving to MintRequest entity or null if not found
   */
  async findByWalletAndNonce(wallet: string, nonce: string): Promise<MintRequest | null> {
    try {
      const doc = await MintRequestMongoModel.findOne({
        wallet: wallet.toLowerCase(),
        nonce
      });
      return doc ? toDomain(doc) : null;
    } catch (error: any) {
      throw new Error(`Failed to find mint request by wallet and nonce: ${error.message}`);
    }
  }

  /**
   * Marks a MintRequest as used by updating its status.
   * @param id - The ObjectId of the request to mark as used
   * @param usedAt - The timestamp when the request was used
   * @returns Promise resolving to true if successfully marked, false otherwise
   */
  async markUsed(id: string, usedAt: Date): Promise<boolean> {
    try {
      if (!Types.ObjectId.isValid(id)) {
        return false;
      }

      const result = await MintRequestMongoModel.updateOne(
        { 
          _id: new Types.ObjectId(id), 
          status: 'prepared' 
        },
        { 
          $set: { status: 'used' },
          $currentDate: { updatedAt: true }
        }
      );

      return result.modifiedCount === 1;
    } catch (error: any) {
      throw new Error(`Failed to mark mint request as used: ${error.message}`);
    }
  }

  /**
   * Expires MintRequests that are older than the specified date.
   * @param now - The current timestamp to compare against
   * @returns Promise resolving to the number of expired requests
   */
  async expireOlderThan(now: Date): Promise<number> {
    try {
      const result = await MintRequestMongoModel.updateMany(
        {
          expiresAt: { $lte: now },
          status: { $ne: 'expired' }
        },
        {
          $set: { status: 'expired' },
          $currentDate: { updatedAt: true }
        }
      );

      return result.modifiedCount;
    } catch (error: any) {
      throw new Error(`Failed to expire old mint requests: ${error.message}`);
    }
  }
}