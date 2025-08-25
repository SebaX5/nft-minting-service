/**
 * Error de aplicación estandarizado para el servicio de minting NFT
 * 
 * Proporciona una estructura consistente para todos los errores
 * de la aplicación, incluyendo códigos de error, status HTTP
 * y capacidades de serialización segura.
 */
export class AppError extends Error {
  public readonly code: string;
  public readonly httpStatus: number;
  public readonly cause?: Error;
  public readonly timestamp: Date;

  constructor(
    message: string,
    code: string,
    httpStatus: number = 500,
    cause?: Error
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.cause = cause;
    this.timestamp = new Date();

    // Mantener stack trace correcto
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError);
    }
  }

  /**
   * Serializa el error para respuestas HTTP
   * En producción, omite el stack trace por seguridad
   */
  toJSON(): Record<string, unknown> {
    const isProduction = process.env.NODE_ENV === 'production';
    
    return {
      error: {
        message: this.message,
        code: this.code,
        timestamp: this.timestamp.toISOString(),
        ...(isProduction ? {} : { stack: this.stack })
      }
    };
  }

  /**
   * Crea una representación string del error para logs
   */
  toString(): string {
    return `${this.name} [${this.code}]: ${this.message}`;
  }
}

// Errores estáticos frecuentes para uso común

/**
 * Error de validación de entrada
 */
export class ValidationError extends AppError {
  constructor(message: string, cause?: Error) {
    super(message, 'VALIDATION_ERROR', 400, cause);
    this.name = 'ValidationError';
  }
}

/**
 * Error de autorización/autenticación
 */
export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized access', cause?: Error) {
    super(message, 'UNAUTHORIZED', 401, cause);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Error de rate limiting
 */
export class RateLimitError extends AppError {
  constructor(
    message: string = 'Rate limit exceeded',
    retryAfter?: number,
    cause?: Error
  ) {
    super(message, 'RATE_LIMIT_EXCEEDED', 429, cause);
    this.name = 'RateLimitError';
    
    // Agregar información de retry si está disponible
    if (retryAfter) {
      (this as any).retryAfter = retryAfter;
    }
  }
}

/**
 * Error de conflicto (recurso ya existe, nonce reutilizado, etc.)
 */
export class ConflictError extends AppError {
  constructor(message: string, cause?: Error) {
    super(message, 'CONFLICT', 409, cause);
    this.name = 'ConflictError';
  }
}

/**
 * Error de recurso no encontrado
 */
export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found', cause?: Error) {
    super(message, 'NOT_FOUND', 404, cause);
    this.name = 'NotFoundError';
  }
}

/**
 * Error de dependencia externa (DB, IPFS, blockchain, etc.)
 */
export class DependencyError extends AppError {
  constructor(
    message: string,
    dependencyName: string,
    cause?: Error
  ) {
    super(
      `Dependency '${dependencyName}' failed: ${message}`,
      'DEPENDENCY_ERROR',
      503,
      cause
    );
    this.name = 'DependencyError';
    (this as any).dependencyName = dependencyName;
  }
}

/**
 * Utilidad para determinar si un error es una instancia de AppError
 */
export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/**
 * Utilidad para convertir errores desconocidos en AppError
 */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) {
    return error;
  }

  if (error instanceof Error) {
    return new AppError(
      error.message,
      'UNKNOWN_ERROR',
      500,
      error
    );
  }

  return new AppError(
    'An unknown error occurred',
    'UNKNOWN_ERROR',
    500
  );
}