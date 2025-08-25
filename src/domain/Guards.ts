import { type Result, ok, err, isOk } from './Result.js';

/**
 * Verifica si un valor es un string no vacío (después de trim)
 * @param value - Valor a verificar
 * @returns true si es un string no vacío
 */
export function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Opciones para validación de strings hexadecimales
 */
interface HexStringOptions {
  /** Longitud esperada del string (sin contar 0x si está presente) */
  length?: number;
  /** Si debe tener prefijo 0x */
  prefix0x?: boolean;
}

/**
 * Verifica si un valor es un string hexadecimal válido
 * @param value - Valor a verificar
 * @param options - Opciones de validación
 * @returns true si es un string hexadecimal válido
 * @example
 * ```typescript
 * isHexString('0x1234', { prefix0x: true }); // true
 * isHexString('abcdef', { length: 6 }); // true
 * ```
 */
export function isHexString(
  value: unknown,
  options: HexStringOptions = {}
): value is string {
  if (typeof value !== 'string') return false;
  
  const { length, prefix0x = false } = options;
  let hex = value;
  
  // Verificar prefijo 0x
  if (prefix0x) {
    if (!hex.startsWith('0x')) return false;
    hex = hex.slice(2);
  } else if (hex.startsWith('0x')) {
    hex = hex.slice(2);
  }
  
  // Verificar que solo contiene caracteres hexadecimales
  if (!/^[0-9a-fA-F]*$/.test(hex)) return false;
  
  // Verificar longitud si se especifica
  if (length !== undefined && hex.length !== length) return false;
  
  return true;
}

/**
 * Verifica si un valor es una dirección Ethereum válida
 * @param value - Valor a verificar
 * @returns true si es una dirección Ethereum válida (formato básico)
 * @example
 * ```typescript
 * isEthAddress('0x742d35Cc6634C0532925a3b8D4C9db96C4b4df93'); // true
 * ```
 */
export function isEthAddress(value: unknown): value is string {
  return isHexString(value, { length: 40, prefix0x: true });
}

/**
 * Verifica si un valor es un bytes32 válido (66 caracteres con 0x)
 * @param value - Valor a verificar
 * @returns true si es un bytes32 válido
 * @example
 * ```typescript
 * isBytes32('0x' + '0'.repeat(64)); // true
 * ```
 */
export function isBytes32(value: unknown): value is string {
  return isHexString(value, { length: 64, prefix0x: true });
}

/**
 * Verifica si un valor es un entero positivo (≥ 1)
 * @param value - Valor a verificar
 * @returns true si es un entero positivo
 */
export function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && 
         Number.isInteger(value) && 
         value >= 1;
}

/**
 * Verifica si un valor es un timestamp Unix válido en segundos
 * @param value - Valor a verificar
 * @returns true si es un timestamp Unix razonable
 * @example
 * ```typescript
 * isUnixTimestampSec(1640995200); // true (2022-01-01)
 * ```
 */
export function isUnixTimestampSec(value: unknown): value is number {
  return typeof value === 'number' && 
         Number.isInteger(value) && 
         value >= 1_500_000_000 && // ~2017
         value <= 4_000_000_000;   // ~2096
}

/**
 * Verifica si un valor parece un CID de IPFS (heurística básica)
 * @param value - Valor a verificar
 * @returns true si parece un CID válido
 * @example
 * ```typescript
 * isCidLike('QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG'); // true (CID v0)
 * isCidLike('bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi'); // true (CID v1)
 * ```
 */
export function isCidLike(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 10) return false;
  
  // CID v0: base58, empieza con 'Qm', ~46 caracteres
  if (value.startsWith('Qm') && value.length >= 44 && value.length <= 50) {
    return /^[123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz]+$/.test(value);
  }
  
  // CID v1: base32, empieza con 'b', ~59 caracteres
  if (value.startsWith('b') && value.length >= 55 && value.length <= 65) {
    return /^[a-z2-7]+$/.test(value);
  }
  
  return false;
}

/**
 * Aserción que lanza error si la condición es falsa
 * @param condition - Condición a verificar
 * @param message - Mensaje de error si falla
 * @throws Error si la condición es falsa
 */
export function invariant(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(`Invariant violation: ${message}`);
  }
}

/**
 * Extrae el valor de un Result o lanza error si es fallido
 * @param result - Result a procesar
 * @param message - Mensaje personalizado de error
 * @returns Valor del Result si es exitoso
 * @throws Error si el Result es fallido
 */
export function ensure<T>(
  result: Result<T, unknown>,
  message?: string
): T {
  if (isOk(result)) {
    return result.value;
  }
  
  const errorMsg = message || 'Result failed';
  const details = result.error instanceof Error 
    ? result.error.message 
    : String(result.error);
    
  throw new Error(`${errorMsg}: ${details}`);
}

/**
 * Restringe un número entero a un rango específico
 * @param value - Número a restringir
 * @param min - Valor mínimo
 * @param max - Valor máximo
 * @returns Número restringido al rango
 */
export function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(value)));
}

/**
 * Obtiene el timestamp Unix actual en segundos
 * @returns Timestamp Unix en segundos (redondeado hacia abajo)
 */
export function nowUnix(): number {
  return Math.floor(Date.now() / 1000);
}