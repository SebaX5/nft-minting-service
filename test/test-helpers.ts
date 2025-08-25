/**
 * Utilidades comunes para tests de dominio y aplicación
 * 
 * Este módulo proporciona helpers puros sin dependencias externas,
 * solo usando módulos nativos de Node y código del repositorio.
 * 
 * @example
 * ```typescript
 * import { randomHex, dummyWallet, assertOk, makeAssetProps } from './test-helpers';
 * 
 * const wallet = dummyWallet(1);
 * const assetProps = makeAssetProps('Mi NFT de Test');
 * const result = someOperation();
 * const value = assertOk(result, 'La operación debería haber sido exitosa');
 * ```
 */

import { randomBytes } from 'crypto';
import type { Result } from '../src/domain/Result';
import type { AssetProps } from '../src/domain/entities/Asset';
import type { MintRequestProps } from '../src/domain/entities/MintRequest';
import type { NonceProps } from '../src/domain/entities/Nonce';
import type { MerkleProofProps } from '../src/domain/value-objects/MerkleProof';

/**
 * Genera una cadena hexadecimal aleatoria con prefijo 0x
 * 
 * @param bytes - Número de bytes a generar
 * @returns Cadena hexadecimal con prefijo 0x
 */
export function randomHex(bytes: number): string {
  return '0x' + randomBytes(bytes).toString('hex');
}

/**
 * Genera exactamente 32 bytes aleatorios (66 caracteres con prefijo 0x)
 * 
 * @returns Cadena hexadecimal de 32 bytes
 */
export function randomBytes32(): string {
  return randomHex(32);
}

/**
 * Genera direcciones de wallet válidas y diferentes en minúsculas
 * 
 * @param i - Índice para generar direcciones diferentes
 * @returns Dirección EVM válida en minúsculas
 */
export function dummyWallet(i: number = 0): string {
  const base = '0x' + (i + 1).toString(16).padStart(2, '0').repeat(20);
  return base.toLowerCase();
}

/**
 * Genera un timestamp futuro en segundos
 * 
 * @param delta - Segundos a agregar al tiempo actual (default: 300)
 * @returns Timestamp en segundos
 */
export function futureTimestampSec(delta: number = 300): number {
  return Math.floor(Date.now() / 1000) + delta;
}

/**
 * Genera un timestamp pasado en segundos
 * 
 * @param delta - Segundos a restar del tiempo actual (default: 300)
 * @returns Timestamp en segundos
 */
export function pastTimestampSec(delta: number = 300): number {
  return Math.floor(Date.now() / 1000) - delta;
}

/**
 * Verifica que un Result sea exitoso y devuelve su valor
 * Lanza un error si el Result contiene un error
 * 
 * @param r - Result a verificar
 * @param msg - Mensaje de error opcional
 * @returns Valor del Result si es exitoso
 * @throws Error si el Result contiene un error
 */
export function assertOk<T>(r: Result<T>, msg?: string): T {
  if (r.isFailure()) {
    const errorMsg = msg || 'Expected Result to be successful';
    throw new Error(`${errorMsg}: ${r.error}`);
  }
  return r.getValue();
}

/**
 * Verifica que un Result contenga un error
 * 
 * @param r - Result a verificar
 * @param match - Patrón opcional para verificar el mensaje de error
 * @throws Error si el Result es exitoso o el error no coincide
 */
export function assertErr<T>(r: Result<T>, match?: string | RegExp): void {
  if (r.isSuccess()) {
    throw new Error('Expected Result to contain an error');
  }
  
  if (match) {
    const errorMsg = r.error;
    if (typeof match === 'string') {
      if (!errorMsg.includes(match)) {
        throw new Error(`Expected error to contain "${match}", got: ${errorMsg}`);
      }
    } else {
      if (!match.test(errorMsg)) {
        throw new Error(`Expected error to match ${match}, got: ${errorMsg}`);
      }
    }
  }
}

/**
 * Crea propiedades de Asset para tests con valores de ejemplo
 * 
 * @param name - Nombre del asset (default: 'Test Asset')
 * @returns AssetProps con datos de ejemplo
 */
export function makeAssetProps(name: string = 'Test Asset'): AssetProps {
  return {
    name,
    description: `Descripción de ${name}`,
    imageCid: 'QmTestImageCid123456789abcdef',
    traits: [
      { trait_type: 'Color', value: 'Blue' },
      { trait_type: 'Rarity', value: 'Common' },
      { trait_type: 'Level', value: '1' }
    ],
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

/**
 * Crea propiedades de MintRequest para tests
 * 
 * @param wallet - Dirección de wallet opcional
 * @returns MintRequestProps con datos de ejemplo
 */
export function makeMintRequestProps(wallet?: string): MintRequestProps {
  return {
    wallet: wallet || dummyWallet(0),
    qty: 1,
    nonce: randomBytes32(),
    expiresAt: new Date(Date.now() + 300000), // 5 minutos
    signature: '0x' + 'ab'.repeat(65),
    proof: [],
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

/**
 * Crea propiedades de Nonce para tests
 * 
 * @param wallet - Dirección de wallet opcional
 * @returns NonceProps con datos de ejemplo
 */
export function makeNonceProps(wallet?: string): NonceProps {
  return {
    wallet: wallet || dummyWallet(0),
    purpose: 'mint',
    nonce: randomBytes32(),
    expiresAt: new Date(Date.now() + 300000), // 5 minutos
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

/**
 * Genera un MerkleProof falso pero con formato válido
 * Útil para tests que necesitan la estructura pero no verificación criptográfica
 * 
 * @param root - Root opcional del Merkle tree
 * @returns MerkleProofProps con formato válido pero no verificable
 */
export function fakeMerkleProof(root?: string): MerkleProofProps {
  return {
    root: root || randomBytes32(),
    proof: [
      randomBytes32(),
      randomBytes32(),
      randomBytes32()
    ],
    leaf: randomBytes32()
  };
}