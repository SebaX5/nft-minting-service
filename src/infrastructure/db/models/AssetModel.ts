import mongoose from 'mongoose';
import { Asset } from '../../../domain/entities/Asset';

/**
 * @fileoverview Mongoose model and mapping helpers for Asset entity.
 * Defines schema, types, and domain ↔ database conversion functions.
 */

// Schema definition
const AssetSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    imageCid: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    traits: {
      type: [
        {
          trait_type: {
            type: String,
            required: true,
            trim: true,
          },
          value: {
            type: mongoose.Schema.Types.Mixed, // string | number | boolean
            required: true,
          },
        },
      ],
      default: [],
    },
    metadataCid: {
      type: String,
      required: true,
      trim: true,
      unique: true,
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
AssetSchema.index({ metadataCid: 1 }, { unique: true });
AssetSchema.index({ imageCid: 1 });

// Types
export interface AssetDoc extends mongoose.Document {
  name: string;
  imageCid: string;
  traits: Array<{
    trait_type: string;
    value: string | number | boolean;
  }>;
  metadataCid: string;
  createdAt: Date;
  updatedAt: Date;
}

export type AssetModel = mongoose.Model<AssetDoc>;

// Model export
export const AssetMongoModel: AssetModel = mongoose.model<AssetDoc>('Asset', AssetSchema);

/**
 * Converts a MongoDB document to a domain Asset entity.
 * @param doc - The MongoDB document
 * @returns Asset domain entity
 * @throws Error if domain entity creation fails
 */
export function toDomain(doc: AssetDoc): Asset {
  const result = Asset.create({
    name: doc.name,
    imageCid: doc.imageCid,
    traits: doc.traits,
    metadataCid: doc.metadataCid,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  });

  if (result.isErr()) {
    throw new Error(`Failed to create Asset domain entity: ${result.error.message}`);
  }

  return result.value;
}

/**
 * Converts a domain Asset entity to a persistable POJO.
 * @param entity - The Asset domain entity
 * @returns Plain object suitable for MongoDB persistence
 */
export function fromDomain(entity: Asset): Record<string, unknown> {
  return {
    name: entity.name,
    imageCid: entity.imageCid,
    traits: entity.traits,
    metadataCid: entity.metadataCid,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };
}