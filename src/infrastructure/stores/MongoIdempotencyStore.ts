import type { IdempotencyStore } from '../../ports/IdempotencyStore.js';
import { createLogger } from '../../config/logger.js';
import { getConnection } from '../db/mongoose.js';
import type { Connection, Model, Schema } from 'mongoose';
import mongoose from 'mongoose';

/**
 * Esquema para documentos de idempotencia en MongoDB
 */
interface IdempotencyDocument {
  key: string;
  value: unknown;
  createdAt: Date;
  expiresAt: Date;
}

/**
 * Implementación de IdempotencyStore usando MongoDB con TTL e índice único
 * 
 * @remarks
 * - Utiliza colección con TTL automático para limpieza
 * - Índice único en 'key' para prevenir duplicados
 * - Manejo seguro de errores sin exponer datos sensibles
 */
export class MongoIdempotencyStore implements IdempotencyStore {
  private readonly collectionName: string;
  private readonly logger = createLogger('store:mongo');
  private modelCache = new Map<string, Model<IdempotencyDocument>>();

  constructor(opts?: { collection?: string }) {
    this.collectionName = opts?.collection || 'idempotency_keys';
  }

  /**
   * Asegura que el modelo esté definido y los índices creados
   * 
   * @param conn - Conexión activa de MongoDB
   * @returns Modelo de Mongoose para la colección
   */
  private ensureModel(conn: Connection): Model<IdempotencyDocument> {
    const cacheKey = `${conn.name || 'default'}_${this.collectionName}`;
    
    if (this.modelCache.has(cacheKey)) {
      return this.modelCache.get(cacheKey)!;
    }

    // Definir esquema
    const schema = new mongoose.Schema<IdempotencyDocument>({
      key: {
        type: String,
        required: true,
        unique: true,
        index: true,
        trim: true
      },
      value: {
        type: mongoose.Schema.Types.Mixed,
        required: true
      },
      createdAt: {
        type: Date,
        default: Date.now,
        index: true
      },
      expiresAt: {
        type: Date,
        required: true,
        index: { expireAfterSeconds: 0 }
      }
    }, {
      collection: this.collectionName,
      versionKey: false
    });

    // Crear modelo
    const model = conn.model<IdempotencyDocument>(this.collectionName, schema);
    
    // Cachear modelo
    this.modelCache.set(cacheKey, model);
    
    return model;
  }

  /**
   * Almacena un valor si la clave no existe
   * 
   * @param key - Clave de idempotencia
   * @param value - Valor a almacenar
   * @param ttlSec - Tiempo de vida en segundos
   * @returns Resultado de la operación
   */
  async putIfAbsent(
    key: string,
    value: unknown,
    ttlSec: number
  ): Promise<{ created: boolean; storedValue?: unknown }> {
    const conn = getConnection();
    if (!conn) {
      this.logger.error('store_mongo_config_error');
      throw new Error('store_mongo_config_error');
    }

    const model = this.ensureModel(conn);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlSec * 1000);

    try {
      // Intentar insertar documento
      await model.create({
        key,
        value,
        createdAt: now,
        expiresAt
      });

      return { created: true };
    } catch (error: any) {
      // Manejar duplicado (código 11000)
      if (error.code === 11000) {
        this.logger.debug('store_mongo_write_conflict');
        
        // Leer el documento existente
        const existing = await model.findOne({ key }).lean();
        if (existing) {
          return { created: false, storedValue: existing.value };
        }
      }
      
      this.logger.error('store_mongo_config_error');
      throw error;
    }
  }

  /**
   * Obtiene un valor por su clave
   * 
   * @param key - Clave de idempotencia
   * @returns Valor almacenado o undefined
   */
  async get(key: string): Promise<unknown | undefined> {
    const conn = getConnection();
    if (!conn) {
      this.logger.error('store_mongo_config_error');
      throw new Error('store_mongo_config_error');
    }

    const model = this.ensureModel(conn);
    
    try {
      const doc = await model.findOne({ key }).lean();
      return doc?.value;
    } catch (error) {
      this.logger.error('store_mongo_config_error');
      throw error;
    }
  }

  /**
   * Elimina un valor por su clave
   * 
   * @param key - Clave de idempotencia
   */
  async del(key: string): Promise<void> {
    const conn = getConnection();
    if (!conn) {
      this.logger.error('store_mongo_config_error');
      throw new Error('store_mongo_config_error');
    }

    const model = this.ensureModel(conn);
    
    try {
      await model.deleteOne({ key });
    } catch (error) {
      this.logger.error('store_mongo_config_error');
      throw error;
    }
  }
}