import mongoose from 'mongoose';
import { Nonce } from '../../../domain/entities/Nonce';

/**
 * @fileoverview Mongoose model and mapping helpers for Nonce entity.
 * Handles unique nonce tracking with TTL expiration and usage status.
 */

// Schema definition
const NonceSchema = new mongoose.Schema(
  {
    wallet: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    nonce: {
      type: String,
      required: true,
      trim: true,
      minlength: 66,
      maxlength: 66,
      index: true,
    },
    purpose: {
      type: String,
      enum: ['mint', 'airdrop'],
      required: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    usedAt: {
      type: Date,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform(_doc, ret) {
        ret.id = String(ret._id);
        delete ret._id;
        return ret;
      },
    },
  }
);

// Indexes
NonceSchema.index({ wallet: 1, nonce: 1 }, { unique: true });
NonceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Types
export interface NonceDoc extends mongoose.Document {
  wallet: string;
  nonce: string;
  purpose: 'mint' | 'airdrop';
  expiresAt: Date;
  usedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type NonceModel = mongoose.Model<NonceDoc>;

// Model export
export const NonceMongoModel: NonceModel = mongoose.model<NonceDoc>('Nonce', NonceSchema);

/**
 * Converts a MongoDB document to a domain Nonce entity.
 * @param doc - The MongoDB document
 * @returns Nonce domain entity
 * @throws Error if domain entity creation fails
 */
export function toDomain(doc: NonceDoc): Nonce {
  const result = Nonce.create({
    wallet: doc.wallet,
    nonce: doc.nonce,
    purpose: doc.purpose,
    expiresAt: doc.expiresAt,
    usedAt: doc.usedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  });

  if (result.isErr()) {
    throw new Error(`Failed to create Nonce domain entity: ${result.error.message}`);
  }

  return result.value;
}

/**
 * Converts a domain Nonce entity to a persistable POJO.
 * @param entity - The Nonce domain entity
 * @returns Plain object suitable for MongoDB persistence
 */
export function fromDomain(entity: Nonce): Record<string, unknown> {
  const data: Record<string, unknown> = {
    wallet: entity.wallet,
    nonce: entity.nonce,
    purpose: entity.purpose,
    expiresAt: entity.expiresAt,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };

  // Only include usedAt if it exists
  if (entity.usedAt) {
    data.usedAt = entity.usedAt;
  }

  return data;
}