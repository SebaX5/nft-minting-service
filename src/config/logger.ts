import pino from 'pino';
import { env, isDev, selectedIpfsProvider } from './env.js';

/**
 * Configuración del logger base
 */
const loggerConfig: pino.LoggerOptions = {
  name: 'nft-mint-service',
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'SIGNER_PRIVATE_KEY',
      'PINATA_JWT', 
      'WEB3STORAGE_TOKEN',
      'ADMIN_API_KEY',
      'MONGO_URI',
      // También redactar en objetos anidados
      '*.SIGNER_PRIVATE_KEY',
      '*.PINATA_JWT',
      '*.WEB3STORAGE_TOKEN', 
      '*.ADMIN_API_KEY',
      '*.MONGO_URI',
    ],
    remove: true,
  },
};

/**
 * Configurar transporte para desarrollo
 */
if (isDev) {
  loggerConfig.transport = {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'yyyy-mm-dd HH:MM:ss',
      ignore: 'pid,hostname',
    },
  };
}

/**
 * Logger base de la aplicación
 */
export const logger = pino(loggerConfig);

/**
 * Crea un logger con scope específico
 * @param scope - Nombre del scope/módulo
 * @returns Logger hijo con bindings de scope
 */
export function createLogger(scope: string): pino.Logger {
  return logger.child({ scope });
}

/**
 * Serializa errores de forma segura para logging
 * @param error - Error a serializar
 * @returns Objeto serializado del error
 */
export function serializeErr(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    const serialized: Record<string, unknown> = {
      message: error.message,
      name: error.name,
    };
    
    // Incluir código de error si existe
    if ('code' in error) {
      serialized.code = error.code;
    }
    
    // Stack trace solo en desarrollo y test
    if (isDev || env.NODE_ENV === 'test') {
      serialized.stack = error.stack;
    }
    
    return serialized;
  }
  
  return { message: String(error) };
}

/**
 * Imprime resumen de configuración al inicio
 */
export function logStartupSummary(): void {
  logger.info({
    NODE_ENV: env.NODE_ENV,
    PORT: env.PORT,
    CHAIN_ID: env.CHAIN_ID,
    VERIFYING_CONTRACT: env.VERIFYING_CONTRACT,
    ipfsProvider: selectedIpfsProvider,
    logLevel: env.LOG_LEVEL,
    rateLimit: env.RATE_LIMIT_PER_MINUTE,
    idpTtl: env.IDP_TTL_SECONDS,
  }, 'Servicio NFT Minting iniciado');
}