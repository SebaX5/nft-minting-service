import type { IdempotencyStore } from '../../ports/IdempotencyStore.js';
import { createLogger } from '../../config/logger.js';
import { env } from '../../config/env.js';
import IORedis from 'ioredis';

/**
 * Implementación de IdempotencyStore usando Redis con SET NX EX
 * 
 * @remarks
 * - Utiliza comandos atómicos de Redis para operaciones thread-safe
 * - TTL automático con expiración de claves
 * - Manejo seguro de errores sin exponer URLs de conexión
 */
export class RedisIdempotencyStore implements IdempotencyStore {
  private readonly client: IORedis;
  private readonly keyPrefix: string;
  private readonly logger = createLogger('store:redis');

  constructor(opts?: { url?: string; keyPrefix?: string }) {
    const redisUrl = opts?.url || env.REDIS_URL;
    if (!redisUrl) {
      this.logger.error('store_redis_config_error');
      throw new Error('store_redis_config_error');
    }

    this.keyPrefix = opts?.keyPrefix || 'idp:';
    this.client = new IORedis(redisUrl);
  }

  /**
   * Helper para prefijar claves
   * 
   * @param key - Clave original
   * @returns Clave con prefijo
   */
  private k(key: string): string {
    return `${this.keyPrefix}${key}`;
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
    try {
      const payload = JSON.stringify(value);
      const prefixedKey = this.k(key);
      
      // SET key value NX EX ttlSec
      const result = await this.client.set(prefixedKey, payload, 'NX', 'EX', ttlSec);
      
      if (result === 'OK') {
        return { created: true };
      }
      
      // Si no se pudo crear, obtener el valor existente
      const existingPayload = await this.client.get(prefixedKey);
      if (existingPayload) {
        try {
          const storedValue = JSON.parse(existingPayload);
          return { created: false, storedValue };
        } catch (parseError) {
          this.logger.error('store_redis_get_failed');
          return { created: false, storedValue: undefined };
        }
      }
      
      return { created: false, storedValue: undefined };
    } catch (error) {
      this.logger.error('store_redis_set_failed');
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
    try {
      const payload = await this.client.get(this.k(key));
      if (!payload) {
        return undefined;
      }
      
      try {
        return JSON.parse(payload);
      } catch (parseError) {
        this.logger.error('store_redis_get_failed');
        return undefined;
      }
    } catch (error) {
      this.logger.error('store_redis_get_failed');
      throw error;
    }
  }

  /**
   * Elimina un valor por su clave
   * 
   * @param key - Clave de idempotencia
   */
  async del(key: string): Promise<void> {
    try {
      await this.client.del(this.k(key));
    } catch (error) {
      this.logger.error('store_redis_get_failed');
      throw error;
    }
  }
}