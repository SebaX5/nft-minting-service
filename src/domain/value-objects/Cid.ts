import { Result, ok, err } from '../Result.js';
import { nonEmptyString, isCidLike } from '../Guards.js';
import { Opaque } from '../index.js';

/**
 * Tipo opaco para CIDs de IPFS validados
 */
export type CidString = Opaque<string, 'CidString'>;

/**
 * Value Object para CIDs de IPFS (v0 y v1) con utilidades para generar URIs
 * 
 * Garantiza que el CID cumple con heurísticas básicas de formato:
 * - CID v0: base58, empieza con 'Qm', ~46 caracteres
 * - CID v1: base32, empieza con 'b', ~59 caracteres
 * 
 * No realiza resolución de contenido ni consultas a gateways (sin I/O)
 * 
 * @example
 * ```typescript
 * const cidResult = Cid.create('QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG');
 * if (cidResult.ok) {
 *   const ipfsUri = cidResult.value.toIpfsUri(); // 'ipfs://QmYw...'
 *   const gatewayUrl = cidResult.value.toGatewayUrl(); // 'https://ipfs.io/ipfs/QmYw...'
 * }
 * 
 * // Ejemplo inválido
 * const invalid = Cid.create('invalid-cid'); // { ok: false, error: 'CID inválido' }
 * ```
 */
export class Cid {
  private readonly value: CidString;

  private constructor(value: CidString) {
    this.value = value;
  }

  /**
   * Crea un nuevo CID validando el formato
   * @param input - Valor a validar como CID
   * @returns Result con el CID creado o mensaje de error
   */
  static create(input: unknown): Result<Cid, string> {
    if (!nonEmptyString(input)) {
      return err('CID debe ser un string no vacío');
    }

    const normalized = input.trim();
    
    if (!isCidLike(normalized)) {
      return err('CID inválido: debe ser CID v0 (Qm...) o v1 (bafy...)');
    }

    return ok(new Cid(normalized as CidString));
  }

  /**
   * Alias de create para mayor claridad semántica
   * @param s - String a validar como CID
   * @returns Result con el CID creado o mensaje de error
   */
  static fromString(s: string): Result<Cid, string> {
    return Cid.create(s);
  }

  /**
   * Obtiene el CID como string crudo
   * @returns CID sin modificaciones
   */
  toString(): string {
    return this.value;
  }

  /**
   * Serialización JSON del CID
   * @returns CID como string para JSON
   */
  toJSON(): string {
    return this.toString();
  }

  /**
   * Compara dos CIDs por igualdad exacta
   * @param other - Otro CID a comparar
   * @returns true si los CIDs son idénticos
   */
  equals(other: Cid): boolean {
    return this.value === other.value;
  }

  /**
   * Genera URI IPFS estándar
   * @returns URI en formato ipfs://{cid}
   */
  toIpfsUri(): string {
    return `ipfs://${this.value}`;
  }

  /**
   * Genera URL de gateway HTTP para acceso web
   * @param gatewayBase - Base del gateway (por defecto: https://ipfs.io/ipfs/)
   * @returns URL completa del gateway
   */
  toGatewayUrl(gatewayBase?: string): string {
    const base = gatewayBase || 'https://ipfs.io/ipfs/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    return `${normalizedBase}${this.value}`;
  }
}