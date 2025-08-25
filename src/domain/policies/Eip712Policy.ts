import { Result, ok, err } from '../Result.js';
import { isEthAddress, isBytes32, isPositiveInt, nowUnix } from '../Guards.js';

/**
 * Dominio EIP-712 para autenticación de mint
 */
export interface Eip712Domain {
  name: 'MintAuth';
  version: '1';
  chainId: number;
  verifyingContract: string;
}

/**
 * Permiso de mint para lazy minting
 */
export interface MintPermission {
  minter: string;
  qty: number;
  nonce: string;
  expiresAt: number;
  priceWei?: string;
}

/**
 * Estructura TypedData completa para EIP-712
 */
export interface TypedData<T> {
  domain: Eip712Domain;
  types: {
    EIP712Domain: Array<{ name: string; type: string }>;
    MintPermission: Array<{ name: string; type: string }>;
  };
  primaryType: string;
  message: T;
}

/**
 * Constantes del dominio EIP-712
 */
export const DOMAIN_NAME = 'MintAuth' as const;
export const DOMAIN_VERSION = '1' as const;

/**
 * Tipos EIP-712 estándar para el dominio
 */
const EIP712_DOMAIN_TYPES = [
  { name: 'name', type: 'string' },
  { name: 'version', type: 'string' },
  { name: 'chainId', type: 'uint256' },
  { name: 'verifyingContract', type: 'address' }
] as const;

/**
 * Tipos EIP-712 para MintPermission
 */
const MINT_PERMISSION_TYPES = [
  { name: 'minter', type: 'address' },
  { name: 'qty', type: 'uint256' },
  { name: 'nonce', type: 'bytes32' },
  { name: 'expiresAt', type: 'uint256' },
  { name: 'priceWei', type: 'uint256' }
] as const;

/**
 * Construye el dominio EIP-712 validando parámetros
 * @param chainId - ID de la cadena (debe ser > 0)
 * @param verifyingContract - Dirección del contrato verificador
 * @returns Result con el dominio creado o mensaje de error
 */
export function buildDomain(
  chainId: number,
  verifyingContract: string
): Result<Eip712Domain, string> {
  if (!isPositiveInt(chainId)) {
    return err('chainId debe ser un entero positivo');
  }

  if (!isEthAddress(verifyingContract)) {
    return err('verifyingContract debe ser una dirección Ethereum válida');
  }

  return ok({
    name: DOMAIN_NAME,
    version: DOMAIN_VERSION,
    chainId,
    verifyingContract: verifyingContract.toLowerCase()
  });
}

/**
 * Construye un permiso de mint validando todos los campos
 * @param args - Argumentos del permiso de mint
 * @returns Result con el permiso creado o mensaje de error
 */
export function buildMintPermission(
  args: MintPermission
): Result<MintPermission, string> {
  // Validar minter
  if (!isEthAddress(args.minter)) {
    return err('minter debe ser una dirección Ethereum válida');
  }

  // Validar qty
  if (!isPositiveInt(args.qty) || args.qty < 1) {
    return err('qty debe ser un entero ≥ 1');
  }

  // Validar nonce
  if (!isBytes32(args.nonce)) {
    return err('nonce debe ser bytes32 con prefijo 0x (66 caracteres hex)');
  }

  // Validar expiresAt
  if (!isPositiveInt(args.expiresAt)) {
    return err('expiresAt debe ser un timestamp Unix positivo');
  }

  // Validar priceWei si está presente
  if (args.priceWei !== undefined) {
    if (typeof args.priceWei !== 'string' || args.priceWei.trim() === '') {
      return err('priceWei debe ser un string decimal no vacío');
    }

    // Verificar que es un número decimal válido
    if (!/^\d+$/.test(args.priceWei.trim())) {
      return err('priceWei debe contener solo dígitos decimales');
    }
  }

  return ok({
    minter: args.minter.toLowerCase(),
    qty: args.qty,
    nonce: args.nonce,
    expiresAt: args.expiresAt,
    priceWei: args.priceWei?.trim()
  });
}

/**
 * Construye la estructura TypedData completa para EIP-712
 * @param domain - Dominio EIP-712 validado
 * @param permission - Permiso de mint validado
 * @returns Estructura TypedData lista para firmar
 */
export function buildTypedData(
  domain: Eip712Domain,
  permission: MintPermission
): TypedData<MintPermission> {
  return {
    domain,
    types: {
      EIP712Domain: [...EIP712_DOMAIN_TYPES],
      MintPermission: [...MINT_PERMISSION_TYPES]
    },
    primaryType: 'MintPermission',
    message: permission
  };
}

/**
 * Valida que el timestamp de expiración sea futuro
 * @param expiresAt - Timestamp de expiración en segundos Unix
 * @param nowSec - Timestamp actual (por defecto: nowUnix())
 * @returns Result indicando si la expiración es válida
 */
export function validateExpiry(
  expiresAt: number,
  nowSec: number = nowUnix()
): Result<true, string> {
  if (!isPositiveInt(expiresAt)) {
    return err('expiresAt debe ser un timestamp Unix positivo');
  }

  if (!isPositiveInt(nowSec)) {
    return err('nowSec debe ser un timestamp Unix positivo');
  }

  if (expiresAt <= nowSec) {
    return err(`Permiso expirado: expiresAt (${expiresAt}) ≤ now (${nowSec})`);
  }

  return ok(true);
}

/**
 * Valida que la cantidad esté dentro del límite permitido
 * @param qty - Cantidad a validar
 * @param maxQty - Cantidad máxima permitida (por defecto: 20)
 * @returns Result indicando si la cantidad es válida
 */
export function validateQty(
  qty: number,
  maxQty: number = 20
): Result<true, string> {
  if (!isPositiveInt(qty) || qty < 1) {
    return err('qty debe ser un entero ≥ 1');
  }

  if (!isPositiveInt(maxQty) || maxQty < 1) {
    return err('maxQty debe ser un entero ≥ 1');
  }

  if (qty > maxQty) {
    return err(`Cantidad excesiva: qty (${qty}) > maxQty (${maxQty})`);
  }

  return ok(true);
}