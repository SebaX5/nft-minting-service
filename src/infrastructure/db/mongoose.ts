import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { createLogger } from '../../config/logger.js';

/**
 * Estados de conexión de MongoDB mapeados desde mongoose.connection.readyState
 */
export type MongoReadyState = 'disconnected' | 'connected' | 'connecting' | 'disconnecting';

/**
 * Opciones de configuración para la conexión MongoDB
 */
interface ConnectOptions {
  /** URI de conexión personalizada (usa env.MONGO_URI si no se especifica) */
  uri?: string;
  /** Scope del logger (default: 'db') */
  logScope?: string;
  /** Configuración de reintentos */
  retry?: {
    /** Número de intentos (default: 3) */
    attempts?: number;
    /** Delay entre reintentos en ms (default: 1000) */
    delayMs?: number;
  };
}

/**
 * Información de salud de la base de datos
 */
interface DbHealthInfo {
  ok: boolean;
  info: {
    state: MongoReadyState;
    name?: string;
    host?: string;
  };
}

/**
 * Mapea el readyState numérico de mongoose a string legible
 * @param readyState - Estado numérico de mongoose.connection.readyState
 * @returns Estado de conexión como string
 */
function mapReadyState(readyState: number): MongoReadyState {
  switch (readyState) {
    case 0: return 'disconnected';
    case 1: return 'connected';
    case 2: return 'connecting';
    case 3: return 'disconnecting';
    default: return 'disconnected';
  }
}

/**
 * Obtiene el estado actual de la conexión MongoDB
 * @returns Estado de conexión actual
 * @example
 * ```typescript
 * const state = getReadyState();
 * console.log(`MongoDB está: ${state}`);
 * ```
 */
export function getReadyState(): MongoReadyState {
  return mapReadyState(mongoose.connection.readyState);
}

/**
 * Obtiene la conexión actual de MongoDB si está disponible
 * @returns Conexión de mongoose o null si no está conectado
 * @example
 * ```typescript
 * const conn = getConnection();
 * if (conn) {
 *   console.log(`Conectado a: ${conn.name}`);
 * }
 * ```
 */
export function getConnection(): mongoose.Connection | null {
  const state = getReadyState();
  return state === 'connected' ? mongoose.connection : null;
}

/**
 * Función de delay para reintentos
 * @param ms - Milisegundos a esperar
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Conecta a MongoDB con reintentos automáticos
 * @param opts - Opciones de conexión
 * @returns Promesa que resuelve con la conexión establecida
 * @throws Error si no se puede conectar después de todos los reintentos
 * @example
 * ```typescript
 * try {
 *   const conn = await connectMongo({ 
 *     retry: { attempts: 5, delayMs: 2000 } 
 *   });
 *   console.log('Conectado exitosamente');
 * } catch (error) {
 *   console.error('Falló la conexión:', error.message);
 * }
 * ```
 */
export async function connectMongo(opts: ConnectOptions = {}): Promise<mongoose.Connection> {
  const {
    uri = env.MONGO_URI,
    logScope = 'db',
    retry = { attempts: 3, delayMs: 1000 }
  } = opts;

  const logger = createLogger(logScope);
  const { attempts = 3, delayMs = 1000 } = retry;

  if (!uri) {
    throw new Error('MONGO_URI no está configurada en las variables de entorno');
  }

  // Configurar mongoose
  mongoose.set('strictQuery', true);

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      logger.info(`Intentando conectar a MongoDB (intento ${attempt}/${attempts})`);
      
      await mongoose.connect(uri);
      
      logger.info('Conexión a MongoDB establecida exitosamente', {
        database: mongoose.connection.name,
        readyState: getReadyState()
      });
      
      return mongoose.connection;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      logger.warn(`Falló intento ${attempt}/${attempts} de conexión a MongoDB`, {
        error: lastError.message,
        attempt,
        willRetry: attempt < attempts
      });

      if (attempt < attempts) {
        logger.info(`Esperando ${delayMs}ms antes del siguiente intento`);
        await delay(delayMs);
      }
    }
  }

  const finalError = new Error(
    `No se pudo conectar a MongoDB después de ${attempts} intentos: ${lastError?.message || 'Error desconocido'}`
  );
  finalError.cause = lastError;
  
  logger.error('Falló la conexión a MongoDB después de todos los reintentos', {
    attempts,
    lastError: lastError?.message
  });
  
  throw finalError;
}

/**
 * Desconecta de MongoDB si hay una conexión activa
 * @returns Promesa que resuelve cuando la desconexión está completa
 * @example
 * ```typescript
 * await disconnectMongo();
 * console.log('Desconectado de MongoDB');
 * ```
 */
export async function disconnectMongo(): Promise<void> {
  const logger = createLogger('db');
  const state = getReadyState();
  
  if (state === 'disconnected') {
    logger.debug('MongoDB ya está desconectado');
    return;
  }
  
  if (state === 'connected' || state === 'connecting') {
    try {
      logger.info('Desconectando de MongoDB');
      await mongoose.disconnect();
      logger.info('Desconexión de MongoDB completada');
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      logger.error('Error al desconectar de MongoDB', { error: err.message });
      throw new Error(`Error al desconectar de MongoDB: ${err.message}`, { cause: err });
    }
  }
}

/**
 * Obtiene información de salud de la base de datos
 * @returns Promesa que resuelve con el estado de salud
 * @example
 * ```typescript
 * const health = await dbHealth();
 * console.log(`DB está ${health.ok ? 'saludable' : 'con problemas'}`);
 * ```
 */
export async function dbHealth(): Promise<DbHealthInfo> {
  const state = getReadyState();
  const connection = mongoose.connection;
  
  return {
    ok: state === 'connected',
    info: {
      state,
      name: connection.name || undefined,
      host: connection.host || undefined
    }
  };
}

/**
 * Ejecuta una función con una conexión MongoDB garantizada
 * @param fn - Función a ejecutar que recibe la conexión
 * @returns Promesa que resuelve con el resultado de la función
 * @throws Error si no se puede establecer conexión o si la función falla
 * @example
 * ```typescript
 * const result = await withMongo(async (conn) => {
 *   // Usar conn para operaciones de DB
 *   return await someDbOperation();
 * });
 * ```
 */
export async function withMongo<T>(
  fn: (conn: mongoose.Connection) => Promise<T>
): Promise<T> {
  let connection = getConnection();
  
  if (!connection) {
    connection = await connectMongo();
  }
  
  try {
    return await fn(connection);
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    throw new Error(`Error ejecutando operación con MongoDB: ${err.message}`, { cause: err });
  }
}