import { randomBytes } from 'crypto';
import type { Result } from '../Result.js';
import { ok, err } from '../Result.js';
import { isEthAddress, isBytes32, nowUnix } from '../Guards.js';

/**
 * Propósitos válidos para un nonce
 */
export type NoncePurpose = 'mint' | 'airdrop';

/**
 * Propiedades para crear un Nonce
 */
export interface NonceProps {
  id?: string;
  wallet: string;
  nonce: string;
  purpose: NoncePurpose;
  expiresAt: Date;
  usedAt?: Date;
  createdAt?: Date;
}

/**
 * Parámetros para generar un nuevo nonce
 */
interface GenerateNonceParams {
  wallet: string;
  purpose: NoncePurpose;
  ttlSec: number;
  entropyBytes?: number;
}

/**
 * Entidad Nonce que gestiona nonces de un solo uso con expiración
 * Garantiza unicidad y previene replay attacks
 */
export class Nonce {
  readonly id?: string;
  readonly wallet: string;
  readonly nonce: string;
  readonly purpose: NoncePurpose;
  readonly expiresAt: Date;
  readonly usedAt?: Date;
  readonly createdAt: Date;

  private constructor(props: Required<Omit<NonceProps, 'id' | 'usedAt'>> & Pick<NonceProps, 'id' | 'usedAt'>) {
    this.id = props.id;
    this.wallet = props.wallet;
    this.nonce = props.nonce;
    this.purpose = props.purpose;
    this.expiresAt = props.expiresAt;
    this.usedAt = props.usedAt;
    this.createdAt = props.createdAt;
  }

  /**
   * Valida las propiedades de un Nonce
   * @param props - Propiedades a validar
   * @returns Result con éxito o error de validación
   */
  static validateProps(props: NonceProps): Result<true, string> {
    if (!isEthAddress(props.wallet)) {
      return err('Nonce wallet debe ser una dirección Ethereum válida');
    }

    if (!isBytes32(props.nonce)) {
      return err('Nonce nonce debe ser un bytes32 válido');
    }

    if (props.purpose !== 'mint' && props.purpose !== 'airdrop') {
      return err('Nonce purpose debe ser "mint" o "airdrop"');
    }

    const expiresAtSec = Math.floor(props.expiresAt.getTime() / 1000);
    const nowSec = nowUnix();
    if (expiresAtSec <= nowSec) {
      return err('Nonce expiresAt debe ser una fecha futura');
    }

    return ok(true);
  }

  /**
   * Crea una nueva instancia de Nonce
   * @param props - Propiedades del nonce (sin createdAt)
   * @returns Result con el Nonce creado o error
   */
  static create(props: Omit<NonceProps, 'createdAt'>): Result<Nonce, string> {
    const fullProps: NonceProps = {
      ...props,
      wallet: props.wallet.toLowerCase().trim(),
      createdAt: new Date()
    };

    const validation = Nonce.validateProps(fullProps);
    if (!validation.ok) {
      return validation;
    }

    return ok(new Nonce(fullProps as Required<Omit<NonceProps, 'id' | 'usedAt'>> & Pick<NonceProps, 'id' | 'usedAt'>));
  }

  /**
   * Genera un nuevo nonce con parámetros específicos
   * @param params - Parámetros de generación
   * @returns Result con el Nonce generado o error
   */
  static generate(params: GenerateNonceParams): Result<Nonce, string> {
    if (!isEthAddress(params.wallet)) {
      return err('Wallet debe ser una dirección Ethereum válida');
    }

    if (params.ttlSec < 60) {
      return err('TTL debe ser al menos 60 segundos');
    }

    if (params.purpose !== 'mint' && params.purpose !== 'airdrop') {
      return err('Purpose debe ser "mint" o "airdrop"');
    }

    // Generar nonce bytes32 usando crypto.randomBytes
    const entropyBytes = params.entropyBytes ?? 16;
    const randomBuffer = randomBytes(entropyBytes);
    
    // Convertir a hex y padding hasta 32 bytes (64 chars hex)
    const hexString = randomBuffer.toString('hex');
    const paddedHex = hexString.padEnd(64, '0');
    const nonce = `0x${paddedHex}`;

    // Calcular fecha de expiración
    const now = new Date();
    const expiresAt = new Date(now.getTime() + params.ttlSec * 1000);

    const nonceProps: NonceProps = {
      wallet: params.wallet.toLowerCase().trim(),
      nonce,
      purpose: params.purpose,
      expiresAt,
      createdAt: now
    };

    return Nonce.create(nonceProps);
  }

  /**
   * Verifica si el nonce ha expirado
   * @param nowSec - Timestamp actual en segundos (opcional)
   * @returns true si ha expirado
   */
  isExpired(nowSec?: number): boolean {
    const currentTime = nowSec ?? nowUnix();
    const expiresAtSec = Math.floor(this.expiresAt.getTime() / 1000);
    return expiresAtSec <= currentTime;
  }

  /**
   * Marca el nonce como usado
   * @returns Result con el Nonce actualizado o error
   */
  markUsed(): Result<Nonce, string> {
    if (this.usedAt) {
      return err('El nonce ya ha sido usado');
    }

    if (this.isExpired()) {
      return err('No se puede usar: el nonce ha expirado');
    }

    const updatedProps: NonceProps = {
      id: this.id,
      wallet: this.wallet,
      nonce: this.nonce,
      purpose: this.purpose,
      expiresAt: this.expiresAt,
      usedAt: new Date(),
      createdAt: this.createdAt
    };

    return ok(new Nonce(updatedProps as Required<Omit<NonceProps, 'id' | 'usedAt'>> & Pick<NonceProps, 'id' | 'usedAt'>));
  }

  /**
   * Convierte el Nonce a DTO para persistencia
   * @returns DTO del Nonce con id garantizado
   */
  toDTO(): Required<Omit<NonceProps, 'id'>> & { id: string } {
    const id = this.id || `nonce_${Date.now()}`;
    
    return {
      id,
      wallet: this.wallet,
      nonce: this.nonce,
      purpose: this.purpose,
      expiresAt: this.expiresAt,
      usedAt: this.usedAt || new Date(0), // Valor por defecto para usedAt requerido
      createdAt: this.createdAt
    };
  }
}