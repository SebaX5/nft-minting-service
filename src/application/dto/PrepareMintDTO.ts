import { Result, ok, err } from '../../domain/Result.js';
import { Guards } from '../../domain/Guards.js';
import type { Eip712Domain, MintPermission } from '../../domain/policies/Eip712Policy.js';

/**
 * Input para preparar mint
 */
export interface PrepareMintInput {
  wallet: string;
  qty: number;
  proof?: string[];
  priceWei?: string;
  expiresInSec?: number;
}

/**
 * Output de preparación de mint con datos EIP-712
 */
export interface PrepareMintOutput {
  signature: string;
  nonce: string;
  expiresAt: number;
  domain: Eip712Domain;
  types: Record<string, unknown>;
  value: MintPermission;
}

/**
 * Normaliza array de proof Merkle
 * 
 * @param arr - Array a normalizar
 * @returns Result con array normalizado o error
 * 
 * @example
 * ```typescript
 * // Válido
 * normalizeProof(["0x123...", "0xabc..."])
 * 
 * // Inválido - elemento no es string
 * normalizeProof(["0x123", 123])
 * ```
 */
export function normalizeProof(arr?: unknown): Result<string[] | undefined, string> {
  if (arr === undefined || arr === null) {
    return ok(undefined);
  }
  
  if (!Array.isArray(arr)) {
    return err('proof debe ser un array');
  }
  
  const normalized: string[] = [];
  
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    
    if (typeof item !== 'string') {
      return err(`proof[${i}] debe ser string`);
    }
    
    const trimmed = item.trim();
    if (trimmed.length === 0) {
      return err(`proof[${i}] no puede estar vacío`);
    }
    
    // Validar que parezca hex o bytes32
    if (!Guards.isBytes32(trimmed) && !trimmed.startsWith('0x')) {
      return err(`proof[${i}] debe ser hex válido o bytes32`);
    }
    
    normalized.push(trimmed);
  }
  
  return ok(normalized);
}

/**
 * Normaliza precio en Wei como string decimal
 * 
 * @param s - Valor a normalizar
 * @returns Result con string normalizado o error
 * 
 * @example
 * ```typescript
 * // Válido
 * normalizePriceWei("1000000000000000000") // 1 ETH en wei
 * normalizePriceWei("0") // Gratis
 * 
 * // Inválido
 * normalizePriceWei("-100") // Negativo
 * normalizePriceWei("abc") // No numérico
 * ```
 */
export function normalizePriceWei(s?: unknown): Result<string | undefined, string> {
  if (s === undefined || s === null) {
    return ok(undefined);
  }
  
  if (typeof s !== 'string') {
    return err('priceWei debe ser string');
  }
  
  const trimmed = s.trim();
  if (trimmed.length === 0) {
    return ok(undefined); // String vacío se convierte a undefined
  }
  
  // Validar que sea decimal válido
  if (!/^\d+$/.test(trimmed)) {
    return err('priceWei debe ser número decimal válido');
  }
  
  // Validar que no sea negativo (ya cubierto por regex, pero por claridad)
  if (trimmed.startsWith('-')) {
    return err('priceWei no puede ser negativo');
  }
  
  return ok(trimmed);
}

/**
 * Normaliza TTL en segundos con límites
 * 
 * @param s - Valor a normalizar
 * @param min - TTL mínimo en segundos (default: 60)
 * @param max - TTL máximo en segundos (default: 1800)
 * @param def - TTL por defecto en segundos (default: 300)
 * @returns Result con TTL normalizado o error
 * 
 * @example
 * ```typescript
 * // Válido
 * normalizeTtl(600) // 10 minutos
 * normalizeTtl("300") // 5 minutos como string
 * normalizeTtl(undefined) // Usa default (300)
 * 
 * // Inválido
 * normalizeTtl(30) // Menor que mínimo
 * normalizeTtl(3600) // Mayor que máximo
 * ```
 */
export function normalizeTtl(
  s?: unknown,
  min: number = 60,
  max: number = 1800,
  def: number = 300
): Result<number, string> {
  if (s === undefined || s === null) {
    return ok(def);
  }
  
  let ttl: number;
  
  if (typeof s === 'number') {
    if (!Number.isInteger(s)) {
      return err('expiresInSec debe ser un entero');
    }
    ttl = s;
  } else if (typeof s === 'string') {
    const trimmed = s.trim();
    if (trimmed.length === 0) {
      return ok(def);
    }
    
    const parsed = parseInt(trimmed, 10);
    if (isNaN(parsed) || !Number.isInteger(parsed)) {
      return err('expiresInSec debe ser un entero válido');
    }
    ttl = parsed;
  } else {
    return err('expiresInSec debe ser number o string');
  }
  
  if (ttl < min) {
    return err(`expiresInSec debe ser al menos ${min} segundos`);
  }
  
  if (ttl > max) {
    return err(`expiresInSec no puede exceder ${max} segundos`);
  }
  
  return ok(ttl);
}

/**
 * Parsea y valida input para preparar mint
 * 
 * @param input - Input crudo a validar
 * @param defaults - Valores por defecto opcionales
 * @returns Result con input parseado o mensaje de error
 * 
 * @remarks
 * Reglas de validación:
 * - wallet: dirección EVM válida (isEthAddress)
 * - qty: entero ≥1 y ≤ maxQty (default 20)
 * - proof: array opcional de strings hex/bytes32
 * - priceWei: string decimal opcional
 * - expiresInSec: entero entre 60 y 1800 segundos
 * 
 * @example
 * ```typescript
 * // Válido
 * parsePrepareMintInput({
 *   wallet: "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
 *   qty: 5,
 *   priceWei: "1000000000000000000"
 * })
 * 
 * // Inválido - cantidad excede límite
 * parsePrepareMintInput({
 *   wallet: "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87",
 *   qty: 25
 * }, { maxQty: 20 })
 * ```
 */
export function parsePrepareMintInput(
  input: unknown,
  defaults?: { maxQty?: number; defaultTtlSec?: number }
): Result<PrepareMintInput, string> {
  if (!input || typeof input !== 'object') {
    return err('Input debe ser un objeto');
  }
  
  const obj = input as Record<string, unknown>;
  const maxQty = defaults?.maxQty ?? 20;
  const defaultTtlSec = defaults?.defaultTtlSec ?? 300;
  
  // Validar wallet
  if (typeof obj.wallet !== 'string') {
    return err('wallet debe ser string');
  }
  
  const wallet = obj.wallet.trim();
  if (!Guards.isEthAddress(wallet)) {
    return err('wallet debe ser una dirección Ethereum válida');
  }
  
  // Validar qty
  if (typeof obj.qty !== 'number') {
    return err('qty debe ser number');
  }
  
  if (!Number.isInteger(obj.qty)) {
    return err('qty debe ser un entero');
  }
  
  if (obj.qty < 1) {
    return err('qty debe ser al menos 1');
  }
  
  if (obj.qty > maxQty) {
    return err(`qty no puede exceder ${maxQty}`);
  }
  
  // Validar proof (opcional)
  const proofResult = normalizeProof(obj.proof);
  if (!proofResult.success) {
    return err(proofResult.error);
  }
  
  // Validar priceWei (opcional)
  const priceResult = normalizePriceWei(obj.priceWei);
  if (!priceResult.success) {
    return err(priceResult.error);
  }
  
  // Validar expiresInSec (opcional)
  const ttlResult = normalizeTtl(obj.expiresInSec, 60, 1800, defaultTtlSec);
  if (!ttlResult.success) {
    return err(ttlResult.error);
  }
  
  return ok({
    wallet,
    qty: obj.qty,
    proof: proofResult.data,
    priceWei: priceResult.data,
    expiresInSec: ttlResult.data
  });
}