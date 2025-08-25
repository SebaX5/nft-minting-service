import type { Result } from '../Result.js';
import { ok, err } from '../Result.js';
import { isEthAddress, isPositiveInt, isBytes32, nonEmptyString, nowUnix } from '../Guards.js';

/**
 * Estados posibles de una solicitud de mint
 */
export type MintStatus = 'prepared' | 'used' | 'expired';

/**
 * Propiedades para crear un MintRequest
 */
export interface MintRequestProps {
  id?: string;
  wallet: string;
  qty: number;
  proof: string[];
  signature: string;
  nonce: string;
  expiresAt: Date;
  status?: MintStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Entidad MintRequest que representa una solicitud de lazy mint firmada
 * Gestiona el ciclo de vida y validación de vouchers EIP-712
 */
export class MintRequest {
  readonly id?: string;
  readonly wallet: string;
  readonly qty: number;
  readonly proof: readonly string[];
  readonly signature: string;
  readonly nonce: string;
  readonly expiresAt: Date;
  readonly status: MintStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  private constructor(props: Required<Omit<MintRequestProps, 'id'>> & Pick<MintRequestProps, 'id'>) {
    this.id = props.id;
    this.wallet = props.wallet;
    this.qty = props.qty;
    this.proof = Object.freeze([...props.proof]);
    this.signature = props.signature;
    this.nonce = props.nonce;
    this.expiresAt = props.expiresAt;
    this.status = props.status;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  /**
   * Valida las propiedades de un MintRequest
   * @param props - Propiedades a validar
   * @returns Result con éxito o error de validación
   */
  static validateProps(props: MintRequestProps): Result<true, string> {
    if (!isEthAddress(props.wallet)) {
      return err('MintRequest wallet debe ser una dirección Ethereum válida');
    }

    if (!isPositiveInt(props.qty)) {
      return err('MintRequest qty debe ser un entero positivo');
    }

    if (!isBytes32(props.nonce)) {
      return err('MintRequest nonce debe ser un bytes32 válido');
    }

    if (!nonEmptyString(props.signature) || props.signature.length < 130) {
      return err('MintRequest signature debe ser un string no vacío de al menos 130 caracteres');
    }

    if (!Array.isArray(props.proof)) {
      return err('MintRequest proof debe ser un array');
    }

    for (let i = 0; i < props.proof.length; i++) {
      const proofElement = props.proof[i];
      if (!nonEmptyString(proofElement)) {
        return err(`MintRequest proof elemento ${i} debe ser un string no vacío`);
      }
    }

    const expiresAtSec = Math.floor(props.expiresAt.getTime() / 1000);
    const nowSec = nowUnix();
    if (expiresAtSec <= nowSec) {
      return err('MintRequest expiresAt debe ser una fecha futura');
    }

    return ok(true);
  }

  /**
   * Crea una nueva instancia de MintRequest
   * @param props - Propiedades del mint request (sin status, createdAt, updatedAt)
   * @returns Result con el MintRequest creado o error
   */
  static create(props: Omit<MintRequestProps, 'status' | 'createdAt' | 'updatedAt'>): Result<MintRequest, string> {
    const now = new Date();
    const fullProps: MintRequestProps = {
      ...props,
      wallet: props.wallet.toLowerCase().trim(),
      signature: props.signature.trim(),
      status: 'prepared',
      createdAt: now,
      updatedAt: now
    };

    const validation = MintRequest.validateProps(fullProps);
    if (!validation.ok) {
      return validation;
    }

    return ok(new MintRequest(fullProps as Required<Omit<MintRequestProps, 'id'>> & Pick<MintRequestProps, 'id'>));
  }

  /**
   * Verifica si el MintRequest ha expirado
   * @param nowSec - Timestamp actual en segundos (opcional)
   * @returns true si ha expirado
   */
  isExpired(nowSec?: number): boolean {
    const currentTime = nowSec ?? nowUnix();
    const expiresAtSec = Math.floor(this.expiresAt.getTime() / 1000);
    return expiresAtSec <= currentTime;
  }

  /**
   * Marca el MintRequest como usado
   * @returns Result con el MintRequest actualizado o error
   */
  markUsed(): Result<MintRequest, string> {
    if (this.status !== 'prepared') {
      return err(`No se puede marcar como usado: estado actual es '${this.status}', debe ser 'prepared'`);
    }

    if (this.isExpired()) {
      return err('No se puede marcar como usado: el MintRequest ha expirado');
    }

    const updatedProps: MintRequestProps = {
      id: this.id,
      wallet: this.wallet,
      qty: this.qty,
      proof: [...this.proof],
      signature: this.signature,
      nonce: this.nonce,
      expiresAt: this.expiresAt,
      status: 'used',
      createdAt: this.createdAt,
      updatedAt: new Date()
    };

    return ok(new MintRequest(updatedProps as Required<Omit<MintRequestProps, 'id'>> & Pick<MintRequestProps, 'id'>));
  }

  /**
   * Marca el MintRequest como expirado (operación idempotente)
   * @returns MintRequest actualizado
   */
  markExpired(): MintRequest {
    if (this.status === 'expired') {
      return this;
    }

    const updatedProps: MintRequestProps = {
      id: this.id,
      wallet: this.wallet,
      qty: this.qty,
      proof: [...this.proof],
      signature: this.signature,
      nonce: this.nonce,
      expiresAt: this.expiresAt,
      status: 'expired',
      createdAt: this.createdAt,
      updatedAt: new Date()
    };

    return new MintRequest(updatedProps as Required<Omit<MintRequestProps, 'id'>> & Pick<MintRequestProps, 'id'>);
  }

  /**
   * Actualiza el timestamp de modificación
   * @returns MintRequest con updatedAt actualizado
   */
  touch(): MintRequest {
    const updatedProps: MintRequestProps = {
      id: this.id,
      wallet: this.wallet,
      qty: this.qty,
      proof: [...this.proof],
      signature: this.signature,
      nonce: this.nonce,
      expiresAt: this.expiresAt,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: new Date()
    };

    return new MintRequest(updatedProps as Required<Omit<MintRequestProps, 'id'>> & Pick<MintRequestProps, 'id'>);
  }

  /**
   * Convierte el MintRequest a DTO para persistencia
   * @returns DTO del MintRequest con id garantizado
   */
  toDTO(): Required<Omit<MintRequestProps, 'id'>> & { id: string } {
    const id = this.id || `mintreq_${Date.now()}`;
    
    return {
      id,
      wallet: this.wallet,
      qty: this.qty,
      proof: [...this.proof],
      signature: this.signature,
      nonce: this.nonce,
      expiresAt: this.expiresAt,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}