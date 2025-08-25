import { DomainErrorCode, isDomainErrorCode, DOMAIN_ERROR_CODES } from './error-codes.js';

/**
 * Detalles adicionales del error como objeto clave-valor
 */
export type ErrorDetails = Record<string, unknown>;

/**
 * Clase base para errores de dominio
 * 
 * Representa violaciones de reglas de negocio, políticas y restricciones del dominio.
 * A diferencia de errores de infraestructura (red, DB, filesystem), estos errores
 * son parte del comportamiento esperado del sistema y deben ser manejados por
 * la lógica de aplicación.
 * 
 * Recomendación: Mapear DomainError → AppError en la capa de aplicación/web
 * para añadir códigos HTTP y contexto de presentación.
 * 
 * @example
 * ```typescript
 * // En entidades y políticas
 * return Result.err(DomainError.validation('Email debe tener formato válido'));
 * 
 * // En casos de uso
 * const userResult = await userRepo.findById(id);
 * if (!userResult.ok) {
 *   return Result.err(DomainError.notFound('User', { id }));
 * }
 * 
 * // Con Guards.ensure
 * const user = Guards.ensure(
 *   userResult,
 *   DomainError.notFound('User', { id })
 * );
 * ```
 */
export class DomainError extends Error {
  readonly name = 'DomainError';
  readonly code: DomainErrorCode;
  readonly details?: ErrorDetails;
  readonly cause?: unknown;

  constructor({
    code,
    message,
    details,
    cause
  }: {
    code: DomainErrorCode;
    message: string;
    details?: ErrorDetails;
    cause?: unknown;
  }) {
    super(message);
    this.code = code;
    this.details = details;
    this.cause = cause;

    // Mantener stack trace correcto
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, DomainError);
    }
  }

  /**
   * Serialización JSON del error (sin stack trace por defecto)
   * @returns Objeto JSON con propiedades del error
   */
  toJSON(): { name: string; code: DomainErrorCode; message: string; details?: ErrorDetails } {
    const result: { name: string; code: DomainErrorCode; message: string; details?: ErrorDetails } = {
      name: this.name,
      code: this.code,
      message: this.message
    };

    if (this.details) {
      result.details = this.details;
    }

    return result;
  }

  /**
   * Error de validación de datos de entrada
   * @param message - Descripción del error de validación
   * @param details - Detalles adicionales (campo, valor esperado, etc.)
   * @returns Nueva instancia de DomainError
   */
  static validation(message: string, details?: ErrorDetails): DomainError {
    return new DomainError({
      code: DOMAIN_ERROR_CODES.validation_error,
      message,
      details
    });
  }

  /**
   * Error de violación de invariante
   * @param message - Descripción de la invariante violada
   * @param details - Detalles adicionales del contexto
   * @returns Nueva instancia de DomainError
   */
  static invariant(message: string, details?: ErrorDetails): DomainError {
    return new DomainError({
      code: DOMAIN_ERROR_CODES.invariant_violation,
      message,
      details
    });
  }

  /**
   * Error de violación de política de negocio
   * @param message - Descripción de la política violada
   * @param details - Detalles adicionales del contexto
   * @returns Nueva instancia de DomainError
   */
  static policy(message: string, details?: ErrorDetails): DomainError {
    return new DomainError({
      code: DOMAIN_ERROR_CODES.policy_violation,
      message,
      details
    });
  }

  /**
   * Error de entidad no encontrada
   * @param entity - Tipo de entidad no encontrada
   * @param where - Criterios de búsqueda utilizados
   * @returns Nueva instancia de DomainError
   */
  static notFound(entity: string, where?: ErrorDetails): DomainError {
    return new DomainError({
      code: DOMAIN_ERROR_CODES.not_found,
      message: `${entity} not found`,
      details: where
    });
  }

  /**
   * Error de conflicto de estado
   * @param message - Descripción del conflicto
   * @param details - Detalles adicionales del conflicto
   * @returns Nueva instancia de DomainError
   */
  static conflict(message: string, details?: ErrorDetails): DomainError {
    return new DomainError({
      code: DOMAIN_ERROR_CODES.conflict,
      message,
      details
    });
  }

  /**
   * Error de recurso expirado
   * @param resource - Tipo de recurso expirado
   * @param at - Timestamp de expiración (se añade a details como expiresAtSec)
   * @param extra - Detalles adicionales
   * @returns Nueva instancia de DomainError
   */
  static expired(resource: string, at?: number, extra?: ErrorDetails): DomainError {
    const details: ErrorDetails = { ...extra };
    if (at !== undefined) {
      details.expiresAtSec = at;
    }

    return new DomainError({
      code: DOMAIN_ERROR_CODES.expired,
      message: `${resource} expired`,
      details
    });
  }

  /**
   * Error de nonce ya utilizado
   * @param nonce - Nonce que ya fue usado
   * @param details - Detalles adicionales
   * @returns Nueva instancia de DomainError
   */
  static nonceUsed(nonce: string, details?: ErrorDetails): DomainError {
    return new DomainError({
      code: DOMAIN_ERROR_CODES.nonce_used,
      message: 'Nonce already used',
      details: { nonce, ...details }
    });
  }

  /**
   * Error de nonce inválido
   * @param reason - Razón específica de invalidez (opcional)
   * @param details - Detalles adicionales
   * @returns Nueva instancia de DomainError
   */
  static nonceInvalid(reason?: string, details?: ErrorDetails): DomainError {
    const message = reason ? `Invalid nonce: ${reason}` : 'Invalid nonce';
    return new DomainError({
      code: DOMAIN_ERROR_CODES.nonce_invalid,
      message,
      details
    });
  }

  /**
   * Error de límite de tasa excedido
   * @param scope - Ámbito del límite (wallet, IP, etc.)
   * @param details - Detalles adicionales (límite, ventana, etc.)
   * @returns Nueva instancia de DomainError
   */
  static rateLimited(scope: string, details?: ErrorDetails): DomainError {
    return new DomainError({
      code: DOMAIN_ERROR_CODES.rate_limited,
      message: `Rate limit exceeded for ${scope}`,
      details
    });
  }

  /**
   * Error de operación no autorizada por reglas de dominio
   * @param action - Acción que no está permitida
   * @param details - Detalles adicionales del contexto
   * @returns Nueva instancia de DomainError
   */
  static unauthorizedOp(action: string, details?: ErrorDetails): DomainError {
    return new DomainError({
      code: DOMAIN_ERROR_CODES.unauthorized_operation,
      message: `Unauthorized operation: ${action}`,
      details
    });
  }
}

/**
 * Type guard para verificar si un error es un DomainError
 * @param e - Error a verificar
 * @returns true si el error es una instancia de DomainError
 */
export function isDomainError(e: unknown): e is DomainError {
  return e instanceof DomainError ||
    (typeof e === 'object' &&
     e !== null &&
     'name' in e &&
     'code' in e &&
     'message' in e &&
     (e as any).name === 'DomainError' &&
     isDomainErrorCode((e as any).code));
}

/**
 * Convierte un error desconocido en DomainError
 * 
 * Útil para normalizar errores de diferentes fuentes en la capa de dominio.
 * 
 * @param e - Error a convertir
 * @param fallbackMessage - Mensaje por defecto si no se puede extraer información
 * @returns DomainError normalizado
 * 
 * @example
 * ```typescript
 * try {
 *   // Operación que puede fallar
 *   return someOperation();
 * } catch (error) {
 *   return Result.err(coerceDomainError(error, 'Operation failed'));
 * }
 * ```
 */
export function coerceDomainError(
  e: unknown,
  fallbackMessage: string = 'domain error'
): DomainError {
  // Si ya es DomainError, devolverlo tal como está
  if (isDomainError(e)) {
    return e;
  }

  // Si es Error estándar, extraer información
  if (e instanceof Error) {
    return DomainError.policy(fallbackMessage, {
      causeName: e.name,
      causeMessage: e.message
    });
  }

  // Si es string, usarlo como mensaje
  if (typeof e === 'string') {
    return DomainError.policy(e);
  }

  // En cualquier otro caso, usar mensaje por defecto
  return DomainError.policy(fallbackMessage);
}