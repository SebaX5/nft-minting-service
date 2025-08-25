import { NonceRepository } from '../../../ports/NonceRepository';
import { Nonce } from '../../../domain/entities/Nonce';
import { NonceMongoModel, toDomain, fromDomain } from '../models/NonceModel';

/**
 * @fileoverview MongoDB implementation of NonceRepository using Mongoose.
 * Handles nonce persistence with expiration and usage tracking.
 */

export class MongoNonceRepository implements NonceRepository {
  /**
   * Saves a new Nonce entity to the database.
   * @param nonce - The Nonce entity to save
   * @returns Promise resolving to the saved Nonce entity
   * @throws Error if save operation fails or conflicts with existing nonce
   */
  async save(nonce: Nonce): Promise<Nonce> {
    try {
      const data = fromDomain(nonce);
      const doc = new NonceMongoModel(data);
      const savedDoc = await doc.save();
      return toDomain(savedDoc);
    } catch (error: any) {
      if (error.code === 11000) {
        throw new Error('Nonce with this wallet and nonce value already exists');
      }
      throw new Error(`Failed to save nonce: ${error.message}`);
    }
  }

  /**
   * Finds an active (unused and not expired) nonce for a wallet.
   * @param wallet - The wallet address
   * @param nonce - The nonce value
   * @returns Promise resolving to Nonce entity or null if not found/expired/used
   */
  async findActive(wallet: string, nonce: string): Promise<Nonce | null> {
    try {
      const doc = await NonceMongoModel.findOne({
        wallet: wallet.toLowerCase(),
        nonce,
        usedAt: { $exists: false },
        expiresAt: { $gt: new Date() }
      });
      
      return doc ? toDomain(doc) : null;
    } catch (error: any) {
      throw new Error(`Failed to find active nonce: ${error.message}`);
    }
  }

  /**
   * Marks a nonce as used by setting the usedAt timestamp.
   * @param wallet - The wallet address
   * @param nonce - The nonce value
   * @param usedAt - The timestamp when the nonce was used
   * @returns Promise resolving to true if successfully marked, false otherwise
   */
  async markUsed(wallet: string, nonce: string, usedAt: Date): Promise<boolean> {
    try {
      const result = await NonceMongoModel.updateOne(
        {
          wallet: wallet.toLowerCase(),
          nonce,
          usedAt: { $exists: false },
          expiresAt: { $gt: new Date() }
        },
        {
          $set: { usedAt },
          $currentDate: { updatedAt: true }
        }
      );

      return result.modifiedCount === 1;
    } catch (error: any) {
      throw new Error(`Failed to mark nonce as used: ${error.message}`);
    }
  }

  /**
   * Purges expired nonces from the database.
   * @param now - The current timestamp to compare against
   * @returns Promise resolving to the number of purged nonces
   */
  async purgeExpired(now: Date): Promise<number> {
    try {
      const result = await NonceMongoModel.deleteMany({
        expiresAt: { $lte: now }
      });

      return result.deletedCount || 0;
    } catch (error: any) {
      throw new Error(`Failed to purge expired nonces: ${error.message}`);
    }
  }
}