import { Result, ok, err } from '../Result.js';
import { Nonce } from '../entities/Nonce.js';
import { isEthAddress, isBytes32, nowUnix, clampInt } from '../Guards.js';

/**
 * Constantes de tiempo de vida para nonces (en segundos)
 */
export const MIN_TTL_SEC = 60; // 1 minuto mínimo
export const DEFAULT_TTL_SEC = 300; // 5 minutos por defecto
export const MAX_TTL_SEC = 1800; // 30 minutos máximo

/**
 * Normaliza el TTL de un nonce dentro de los límites permitidos
 * 
 * @param ttl - Tiempo de vida solicitado en segundos (opcional)
 * @returns Result con el TTL normalizado o mensaje de error
 * 
 * @example
 * ```typescript
 * const ttl1 = normalizeTtl(); // ok(300) - usa DEFAULT_TTL_SEC
 * const ttl2 = normalizeTtl(120); // ok(120) - dentro del rango
 * const ttl3 = normalizeTtl(30); // ok(60) - clampeado al mínimo
 * const ttl4 = normalizeTtl(3600); // ok(1800) - clampeado al máximo
 * ```
 */
export function normalizeTtl(ttl?: number): Result<number, string> {
  if (ttl === undefined) {
    return ok(DEFAULT_TTL_SEC);
  }

  if (typeof ttl !== 'number' || !Number.isInteger(ttl)) {
    return err('TTL debe ser un número entero');
  }

  if (ttl < 0) {
    return err('TTL no puede ser negativo');
  }

  const normalizedTtl = clampInt(ttl, MIN_TTL_SEC, MAX_TTL_SEC);
  return ok(normalizedTtl);
}

/**
 * Verifica si un nonce puede ser usado (no expirado ni usado)
 * 
 * @param nonce - Entidad Nonce a verificar
 * @param nowSec - Timestamp actual en segundos (por defecto: nowUnix())
 * @returns Result indicando si el nonce es usable
 * 
 * @example
 * ```typescript
 * const nonceResult = Nonce.create({
 *   wallet: '0x742d35cc6634c0532925a3b8d4c9db96c4b4df93',
 *   nonce: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
 *   purpose: 'mint',
 *   expiresAt: new Date(Date.now() + 300000) // 5 minutos en el futuro
 * });
 * 
 * if (nonceResult.ok) {
 *   const usable = isUsable(nonceResult.value);
 *   if (usable.ok) {
 *     console.log('Nonce puede ser usado');
 *   }
 * }
 * ```
 */
export function isUsable(
  nonce: Nonce,
  nowSec: number = nowUnix()
): Result<true, string> {
  // Verificar si ya fue usado
  if (nonce.isUsed()) {
    return err('Nonce ya ha sido utilizado');
  }

  // Verificar si ha expirado
  if (nonce.isExpired(nowSec)) {
    const expiresAt = Math.floor(nonce.expiresAt.getTime() / 1000);
    return err(`Nonce expirado: expiresAt (${expiresAt}) ≤ now (${nowSec})`);
  }

  return ok(true);
}

/**
 * Valida un par wallet-nonce fresco sin consultar repositorio
 * 
 * Esta función valida formato y estado básico sin acceso a datos persistidos.
 * Los parámetros knownUsed y expiresAtSec deben provenir de la capa de casos de uso
 * que tiene acceso al repositorio.
 * 
 * @param params - Parámetros de validación
 * @param params.wallet - Dirección de wallet
 * @param params.nonceHex - Nonce en formato hexadecimal bytes32
 * @param params.knownUsed - Si se sabe que el nonce ya fue usado (del repositorio)
 * @param params.nowSec - Timestamp actual en segundos
 * @param params.expiresAtSec - Timestamp de expiración en segundos (del repositorio)
 * @returns Result indicando si el par es válido y fresco
 * 
 * @example
 * ```typescript
 * const result = assertFreshPair({
 *   wallet: '0x742d35cc6634c0532925a3b8d4c9db96c4b4df93',
 *   nonceHex: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
 *   knownUsed: false, // del repositorio
 *   expiresAtSec: Math.floor(Date.now() / 1000) + 300 // del repositorio
 * });
 * 
 * if (result.ok) {
 *   console.log('Par wallet-nonce es válido y fresco');
 * }
 * ```
 */
export function assertFreshPair(params: {
  wallet: string;
  nonceHex: string;
  knownUsed?: boolean;
  nowSec?: number;
  expiresAtSec?: number;
}): Result<true, string> {
  const nowSeconds = params.nowSec || nowUnix();

  // Validar formato de wallet
  if (!isEthAddress(params.wallet)) {
    return err('wallet debe ser una dirección Ethereum válida');
  }

  // Validar formato de nonce
  if (!isBytes32(params.nonceHex)) {
    return err('nonceHex debe ser bytes32 con prefijo 0x (66 caracteres hex)');
  }

  // Verificar si ya fue usado (información del repositorio)
  if (params.knownUsed === true) {
    return err('Nonce ya ha sido utilizado según repositorio');
  }

  // Verificar expiración si se proporciona la información
  if (params.expiresAtSec !== undefined) {
    if (params.expiresAtSec <= nowSeconds) {
      return err(`Nonce expirado: expiresAt (${params.expiresAtSec}) ≤ now (${nowSeconds})`);
    }
  }

  return ok(true);
}

/**
 * Calcula el timestamp de expiración para un nuevo nonce
 * 
 * @param nowSec - Timestamp actual en segundos (por defecto: nowUnix())
 * @param ttl - Tiempo de vida en segundos (por defecto: DEFAULT_TTL_SEC)
 * @returns Timestamp de expiración en segundos
 * 
 * @example
 * ```typescript
 * const expiry1 = nextExpiry(); // now + 300 segundos
 * const expiry2 = nextExpiry(1640995200, 600); // 1640995200 + 600 = 1640995800
 * ```
 */
export function nextExpiry(
  nowSec: number = nowUnix(),
  ttl: number = DEFAULT_TTL_SEC
): number {
  return nowSec + ttl;
}