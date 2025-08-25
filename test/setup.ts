/**
 * Configuración de variables de entorno para tests
 * 
 * Este módulo debe importarse al inicio de todos los archivos de test
 * para asegurar que las variables de entorno estén configuradas correctamente.
 * 
 * @example
 * ```typescript
 * import { applyTestEnv, withTestEnv } from './setup';
 * 
 * // Al inicio del test
 * applyTestEnv();
 * 
 * // O envolviendo la función de test
 * await withTestEnv(async () => {
 *   // tu código de test aquí
 * });
 * ```
 */

/**
 * Aplica variables de entorno mínimas para que src/config/env.ts valide en modo test.
 * No sobreescribe claves ya definidas; solo completa las faltantes.
 * 
 * @param overrides - Variables de entorno adicionales o sobrescrituras opcionales
 */
export function applyTestEnv(overrides?: Partial<NodeJS.ProcessEnv>): void {
  const testDefaults: Record<string, string> = {
    NODE_ENV: 'test',
    PORT: '3030',
    MONGO_URI: 'mongodb://localhost:27017/nft_mint_test',
    PINATA_JWT: 'test-pinata-jwt',
    SIGNER_PRIVATE_KEY: '0x' + '11'.repeat(32),
    CHAIN_ID: '11155111', // Sepolia
    VERIFYING_CONTRACT: '0x' + 'aa'.repeat(20),
    ADMIN_API_KEY: 'test-admin-key',
    RATE_LIMIT_PER_MINUTE: '100',
    IDP_TTL_SECONDS: '3600',
    LOG_LEVEL: 'fatal'
  };

  // Aplicar defaults solo si no están ya definidas
  for (const [key, value] of Object.entries(testDefaults)) {
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }

  // Aplicar overrides si se proporcionan
  if (overrides) {
    for (const [key, value] of Object.entries(overrides)) {
      if (value !== undefined) {
        process.env[key] = value;
      }
    }
  }
}

/**
 * Ejecuta una función con el entorno de test configurado.
 * Llama a applyTestEnv() antes de ejecutar la función proporcionada.
 * 
 * @param fn - Función a ejecutar con el entorno de test
 * @returns Promise que resuelve con el resultado de la función
 */
export async function withTestEnv<T>(fn: () => Promise<T> | T): Promise<T> {
  applyTestEnv();
  return await fn();
}