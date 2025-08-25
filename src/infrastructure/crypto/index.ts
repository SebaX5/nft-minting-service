import type { SignatureService } from '../../ports/SignatureService.js';
import { env } from '../../config/env.js';
import { createLogger } from '../../config/logger.js';

const logger = createLogger('crypto');

/**
 * Tipos de signer soportados
 */
export type SignerKind = 'ethers' | 'viem';

/**
 * Valida que una clave privada tenga el formato correcto
 * @param hex - Cadena hexadecimal a validar
 * @returns true si es una clave privada válida (0x + 64 caracteres hex)
 */
export function isValidPrivateKey(hex: string): boolean {
  return /^0x[a-fA-F0-9]{64}$/.test(hex);
}

/**
 * Factory para crear instancias de SignatureService
 * @param kind - Tipo de signer a usar ('ethers' | 'viem'). Por defecto 'ethers'
 * @returns Instancia configurada de SignatureService
 * @throws Error si la clave privada es inválida o el signer no se puede crear
 */
export async function createSignatureService(kind: SignerKind = 'ethers'): Promise<SignatureService> {
  const privateKey = env.SIGNER_PRIVATE_KEY;
  
  // Validación básica del formato
  if (!isValidPrivateKey(privateKey)) {
    throw new Error('SIGNER_PRIVATE_KEY debe tener formato 0x + 64 caracteres hexadecimales');
  }

  logger.info({ signerKind: kind }, 'Inicializando SignatureService');

  try {
    if (kind === 'ethers') {
      const { EthersSignatureService } = await import('./EthersSignatureService.js');
      return new EthersSignatureService(privateKey);
    } else {
      const { ViemSignatureService } = await import('./ViemSignatureService.js');
      return new ViemSignatureService(privateKey);
    }
  } catch (error) {
    logger.error({ signerKind: kind, error: error instanceof Error ? error.message : 'Unknown error' }, 
      'Error al crear SignatureService');
    throw new Error(`No se pudo crear SignatureService con kind '${kind}'`);
  }
}

// Re-exports de las clases de adapters
export { EthersSignatureService } from './EthersSignatureService.js';
export { ViemSignatureService } from './ViemSignatureService.js';