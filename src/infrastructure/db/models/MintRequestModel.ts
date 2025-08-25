import mongoose from 'mongoose';
import { MintRequest } from '../../../domain/entities/MintRequest';

/**
 * @fileoverview Mongoose model and mapping helpers for MintRequest entity.
 * Handles lazy mint preparation with TTL expiration and status tracking.
 */

// Schema definition
const MintRequestSchema = new mongoose.Schema(
  {
    wallet: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    qty: {
      type: Number,
      required: true,
      min: 1,
      max: 100,
    },
    proof: {
      type: [String],
      default: [],
    },
    signature: {
      type: String,
      required: true,
      trim: true,
    },
    nonce: {
      type: String,
      required: true,
      trim: true,
      minlength: 66,
      maxlength: 66,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['prepared', 'used', 'expired'],
      default: 'prepared',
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
MintRequestSchema.index({ wallet: 1, nonce: 1 }, { unique: true });
MintRequestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Types
export interface MintRequestDoc extends mongoose.Document {
  wallet: string;
  qty: number;
  proof: string[];
  signature: string;
  nonce: string;
  expiresAt: Date;
  status: 'prepared' | 'used' | 'expired';
  createdAt: Date;
  updatedAt: Date;
}

export type MintRequestModel = mongoose.Model<MintRequestDoc>;

// Model export
export const MintRequestMongoModel: MintRequestModel = mongoose.model<MintRequestDoc>(
  'MintRequest',
  MintRequestSchema
);

/**
 * Converts a MongoDB document to a domain MintRequest entity.
 * @param doc - The MongoDB document
 * @returns MintRequest domain entity
 * @throws Error if domain entity creation fails
 */
export function toDomain(doc: MintRequestDoc): MintRequest {
  const result = MintRequest.create({
    wallet: doc.wallet,
    qty: doc.qty,
    proof: doc.proof,
    signature: doc.signature,
    nonce: doc.nonce,
    expiresAt: doc.expiresAt,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  });

  if (result.isErr()) {
    throw new Error(`Failed to create MintRequest domain entity: ${result.error.message}`);
  }

  return result.value;
}

/**
 * Converts a domain MintRequest entity to a persistable POJO.
 * @param entity - The MintRequest domain entity
 * @returns Plain object suitable for MongoDB persistence
 */
export function fromDomain(entity: MintRequest): Record<string, unknown> {
  return {
    wallet: entity.wallet,
    qty: entity.qty,
    proof: entity.proof,
    signature: entity.signature,
    nonce: entity.nonce,
    expiresAt: entity.expiresAt,
    status: entity.status,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };
}