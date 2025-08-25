import type { IdempotencyStore } from '../../ports/IdempotencyStore.js';
import { getConnection } from '../db/mongoose.js';
import { MongoIdempotencyStore } from './MongoIdempotencyStore.js';
import { RedisIdempotencyStore } from './RedisIdempotencyStore.js';

// Re-exportar implementaciones
export { MongoIdempotencyStore } from './MongoIdempotencyStore.js';
export { RedisIdempotencyStore } from './RedisIdempotencyStore.js';

/**
 * Tipos de stores de idempotencia soportados
 */
export type IdempotencyStoreKind = 'mongo' | 'redis';

/**
 * Factory para crear instancias de IdempotencyStore
 * 
 * @param kind - Tipo de store a crear ('mongo' | 'redis')
 * @returns Instancia configurada de IdempotencyStore
 * 
 * @remarks
 * La elección por defecto puede adaptarse en bootstrap según disponibilidad:
 * - MongoDB: Requiere conexión activa existente
 * - Redis: Requiere REDIS_URL en variables de entorno
 * 
 * Para MongoDB, valida que exista una conexión activa antes de instanciar.
 * Para Redis, la validación de URL se hace en el constructor de RedisIdempotencyStore.
 */
export function createIdempotencyStore(kind: IdempotencyStoreKind = 'mongo'): IdempotencyStore {
  switch (kind) {
    case 'mongo': {
      const conn = getConnection();
      if (!conn) {
        throw new Error('store_mongo_not_connected');
      }
      return new MongoIdempotencyStore();
    }
    
    case 'redis': {
      return new RedisIdempotencyStore();
    }
    
    default: {
      const exhaustive: never = kind;
      throw new Error(`Tipo de IdempotencyStore no soportado: ${exhaustive}`);
    }
  }
}