import { z } from 'zod';

/**
 * Schema de validación para variables de entorno
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGO_URI: z.string().min(1, 'MONGO_URI no puede estar vacía'),
  
  // Proveedores IPFS - al menos uno debe existir
  PINATA_JWT: z.string().optional(),
  WEB3STORAGE_TOKEN: z.string().optional(),
  
  // Blockchain
  SIGNER_PRIVATE_KEY: z.string().regex(/^0x[a-fA-F0-9]{64}$/, 'SIGNER_PRIVATE_KEY debe ser una clave privada válida (0x + 64 chars hex)'),
  CHAIN_ID: z.coerce.number().int().positive('CHAIN_ID debe ser mayor a 0'),
  VERIFYING_CONTRACT: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'VERIFYING_CONTRACT debe ser una dirección EVM válida (0x + 40 chars hex)'),
  
  // Seguridad
  ADMIN_API_KEY: z.string().min(1, 'ADMIN_API_KEY no puede estar vacía'),
  
  // Configuración opcional
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(60),
  IDP_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
}).refine(
  (data) => data.PINATA_JWT || data.WEB3STORAGE_TOKEN,
  {
    message: 'Al menos uno de PINATA_JWT o WEB3STORAGE_TOKEN debe estar presente',
    path: ['PINATA_JWT', 'WEB3STORAGE_TOKEN'],
  }
).refine(
  (data) => {
    if (data.PINATA_JWT && data.PINATA_JWT.trim() === '') {
      return false;
    }
    if (data.WEB3STORAGE_TOKEN && data.WEB3STORAGE_TOKEN.trim() === '') {
      return false;
    }
    return true;
  },
  {
    message: 'Los tokens IPFS no pueden estar vacíos si están presentes',
    path: ['PINATA_JWT', 'WEB3STORAGE_TOKEN'],
  }
);

/**
 * Valida y parsea las variables de entorno
 */
function validateEnv() {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessages = error.errors.map(
        (err) => `${err.path.join('.')}: ${err.message}`
      );
      throw new Error(
        `Variables de entorno inválidas:\n${errorMessages.join('\n')}`
      );
    }
    throw error;
  }
}

// Validar y exportar configuración
const validatedEnv = validateEnv();

/**
 * Configuración de entorno validada y tipada
 */
export const env = Object.freeze(validatedEnv);

/**
 * Helpers de entorno
 */
export const isProd = env.NODE_ENV === 'production';
export const isDev = env.NODE_ENV === 'development';
export const isTest = env.NODE_ENV === 'test';

/**
 * Proveedor IPFS seleccionado basado en tokens disponibles
 * Preferencia: PINATA_JWT > WEB3STORAGE_TOKEN
 */
export const selectedIpfsProvider: 'pinata' | 'web3.storage' = 
  env.PINATA_JWT ? 'pinata' : 'web3.storage';