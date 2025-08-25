/**
 * Catálogo tipado de códigos de error de dominio
 * 
 * Estos códigos representan violaciones de reglas de negocio y políticas del dominio,
 * no errores de infraestructura o HTTP. Se usan junto con Result.err() y Guards.ensure().
 * 
 * | Código | Cuándo usar |
 * |--------|-------------|
 * | validation_error | Datos de entrada inválidos (formato, tipo, rango) |
 * | invariant_violation | Violación de invariantes de entidad o agregado |
 * | policy_violation | Violación de reglas de negocio o políticas |
 * | not_found | Entidad o recurso no encontrado en el dominio |
 * | conflict | Conflicto de estado (recurso ya existe, operación duplicada) |
 * | expired | Recurso o token expirado (nonces, permisos) |
 * | unauthorized_operation | Operación no permitida por reglas de dominio |
 * | rate_limited | Límite de tasa excedido por reglas de dominio |
 * | nonce_used | Nonce ya utilizado (violación de uso único) |
 * | nonce_invalid | Nonce con formato o estado inválido |
 */

/**
 * Códigos de error de dominio como string literals
 */
export const DOMAIN_ERROR_CODES = {
  validation_error: 'validation_error',
  invariant_violation: 'invariant_violation',
  policy_violation: 'policy_violation',
  not_found: 'not_found',
  conflict: 'conflict',
  expired: 'expired',
  unauthorized_operation: 'unauthorized_operation',
  rate_limited: 'rate_limited',
  nonce_used: 'nonce_used',
  nonce_invalid: 'nonce_invalid'
} as const;

/**
 * Tipo unión de todos los códigos de error de dominio
 */
export type DomainErrorCode = typeof DOMAIN_ERROR_CODES[keyof typeof DOMAIN_ERROR_CODES];

/**
 * Type guard para verificar si un valor es un código de error de dominio válido
 * @param v - Valor a verificar
 * @returns true si el valor es un DomainErrorCode válido
 */
export function isDomainErrorCode(v: unknown): v is DomainErrorCode {
  if (typeof v !== 'string') {
    return false;
  }
  
  return Object.values(DOMAIN_ERROR_CODES).includes(v as DomainErrorCode);
}