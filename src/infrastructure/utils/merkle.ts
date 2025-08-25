import { keccak256, toBytes, hexToBytes, bytesToHex, isHex } from 'viem';

/**
 * Verifica si un valor es un string hex válido de 32 bytes (0x + 64 chars).
 * @param s - Valor a verificar
 * @returns true si es string hex de 32 bytes con prefijo 0x
 * @example isBytes32Hex('0x1234...') // 66 chars total
 */
export function isBytes32Hex(s: unknown): s is string {
  return typeof s === 'string' && s.length === 66 && s.startsWith('0x') && isHex(s);
}

/**
 * Normaliza un string hex a minúsculas con prefijo 0x.
 * @param s - String hex a normalizar
 * @returns String hex normalizado en minúsculas
 * @throws Error con 'invalid_hex' si el formato es inválido
 * @example normalizeHexLower('0xABC') → '0xabc'
 */
export function normalizeHexLower(s: string): string {
  if (!isHex(s)) {
    throw new Error('invalid_hex');
  }
  return s.toLowerCase();
}

/**
 * Ordena dos strings hex en orden lexicográfico tras normalizarlos.
 * @param a - Primer string hex
 * @param b - Segundo string hex
 * @returns Tupla con los strings ordenados lexicográficamente
 * @throws Error si algún string no es hex válido
 * @example sortPairHex('0xBBB', '0xAAA') → ['0xaaa', '0xbbb']
 */
export function sortPairHex(a: string, b: string): [string, string] {
  const normA = normalizeHexLower(a);
  const normB = normalizeHexLower(b);
  return normA <= normB ? [normA, normB] : [normB, normA];
}

/**
 * Calcula el hash keccak256 de un string UTF-8.
 * @param input - String UTF-8 a hashear
 * @returns Hash keccak256 como string hex con prefijo 0x
 * @example keccakHexOfUtf8('hello') → '0x1c8a...'
 */
export function keccakHexOfUtf8(input: string): string {
  return keccak256(toBytes(input));
}

/**
 * Deriva un leaf hash para allowlist desde una dirección.
 * Convierte la dirección a minúsculas y aplica keccak256.
 * @param addr - Dirección de wallet
 * @returns Hash del leaf como string hex
 * @example deriveLeafLowercaseUtf8('0xABC...') → '0x123...'
 * @remarks Debe coincidir con el generador de árbol Merkle
 */
export function deriveLeafLowercaseUtf8(addr: string): string {
  return keccakHexOfUtf8(addr.toLowerCase());
}

/**
 * Calcula la raíz Merkle plegando un leaf con su proof.
 * @param leafHex - Hash del leaf como string hex de 32 bytes
 * @param proof - Array de hashes de proof como strings hex de 32 bytes
 * @returns Root calculado como string hex
 * @throws Error con 'invalid_bytes32' si algún hash no es válido
 * @example foldProof('0xleaf...', ['0xproof1...', '0xproof2...']) → '0xroot...'
 */
export function foldProof(leafHex: string, proof: string[]): string {
  if (!isBytes32Hex(leafHex)) {
    throw new Error('invalid_bytes32');
  }
  
  for (const p of proof) {
    if (!isBytes32Hex(p)) {
      throw new Error('invalid_bytes32');
    }
  }
  
  return proof.reduce((hash, proofElement) => {
    const [left, right] = sortPairHex(hash, proofElement);
    const leftBytes = hexToBytes(left as `0x${string}`);
    const rightBytes = hexToBytes(right as `0x${string}`);
    const combined = new Uint8Array(leftBytes.length + rightBytes.length);
    combined.set(leftBytes);
    combined.set(rightBytes, leftBytes.length);
    return keccak256(combined);
  }, leafHex);
}

/**
 * Compara dos strings hex tras normalizarlos.
 * @param a - Primer string hex
 * @param b - Segundo string hex
 * @returns true si son equivalentes tras normalización
 * @throws Error si algún string no es hex válido
 * @example equalHex('0xABC', '0xabc') → true
 */
export function equalHex(a: string, b: string): boolean {
  return normalizeHexLower(a) === normalizeHexLower(b);
}