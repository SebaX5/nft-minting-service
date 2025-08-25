import { Result, ok, err } from '../Result.js';
import { nonEmptyString, isEthAddress } from '../Guards.js';
import { Opaque } from '../index.js';

/**
 * Tipo opaco para direcciones de wallet validadas y normalizadas
 */
export type WalletAddressString = Opaque<string, 'WalletAddressString'>;

/**
 * Value Object para direcciones EVM normalizadas a minúsculas
 * 
 * Garantiza formato válido de dirección Ethereum (0x + 40 hex chars)
 * y normalización consistente a minúsculas.
 * 
 * NOTA: No verifica checksum EIP-55 por no disponer de keccak nativo.
 * Se recomienda validar checksum en capa de políticas/infraestructura
 * si se requiere verificación criptográfica adicional.
 * 
 * @example
 * ```typescript
 * const addrResult = WalletAddress.create('0x742d35Cc6634C0532925a3b8D4C9db96C4b4df93');
 * if (addrResult.ok) {
 *   console.log(addrResult.value.toString()); // '0x742d35cc6634c0532925a3b8d4c9db96c4b4df93'
 *   console.log(addrResult.value.isZeroAddress()); // false
 * }
 * 
 * // Dirección cero
 * const zeroAddr = WalletAddress.create('0x0000000000000000000000000000000000000000');
 * if (zeroAddr.ok) {
 *   console.log(zeroAddr.value.isZeroAddress()); // true
 * }
 * ```
 */
export class WalletAddress {
  private readonly value: WalletAddressString;

  private constructor(value: WalletAddressString) {
    this.value = value;
  }

  /**
   * Crea una nueva dirección validando formato y normalizando
   * @param input - Valor a validar como dirección
   * @returns Result con la dirección creada o mensaje de error
   */
  static create(input: unknown): Result<WalletAddress, string> {
    if (!nonEmptyString(input)) {
      return err('Dirección debe ser un string no vacío');
    }

    const trimmed = input.trim();
    
    if (!isEthAddress(trimmed)) {
      return err('Dirección inválida: debe ser formato Ethereum (0x + 40 hex chars)');
    }

    const normalized = trimmed.toLowerCase();
    return ok(new WalletAddress(normalized as WalletAddressString));
  }

  /**
   * Normaliza una dirección sin crear instancia
   * @param addr - Dirección a normalizar
   * @returns Result con la dirección normalizada o error
   */
  static normalize(addr: string): Result<string, string> {
    if (!nonEmptyString(addr)) {
      return err('Dirección debe ser un string no vacío');
    }

    const trimmed = addr.trim();
    
    if (!isEthAddress(trimmed)) {
      return err('Dirección inválida: debe ser formato Ethereum (0x + 40 hex chars)');
    }

    return ok(trimmed.toLowerCase());
  }

  /**
   * Obtiene la dirección normalizada
   * @returns Dirección en minúsculas
   */
  toString(): string {
    return this.value;
  }

  /**
   * Serialización JSON de la dirección
   * @returns Dirección normalizada para JSON
   */
  toJSON(): string {
    return this.toString();
  }

  /**
   * Compara dos direcciones (case-insensitive)
   * @param other - Otra dirección a comparar
   * @returns true si las direcciones son equivalentes
   */
  equals(other: WalletAddress): boolean {
    return this.value === other.value;
  }

  /**
   * Verifica si es la dirección cero (0x000...)
   * @returns true si es la dirección cero
   */
  isZeroAddress(): boolean {
    return this.value === '0x0000000000000000000000000000000000000000';
  }
}