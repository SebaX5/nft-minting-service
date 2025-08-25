/**
 * Tipo resultado funcional que encapsula éxito o fallo sin lanzar excepciones
 * @template T - Tipo del valor en caso de éxito
 * @template E - Tipo del error en caso de fallo
 */
export type Result<T, E = Error | string> = 
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

/**
 * Crea un resultado exitoso
 * @param value - Valor del resultado exitoso
 * @returns Resultado exitoso con el valor
 */
export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value } as const;
}

/**
 * Crea un resultado de error
 * @param error - Error o mensaje de error
 * @returns Resultado de error
 */
export function err<E = Error | string>(error: E): Result<never, E> {
  return { ok: false, error } as const;
}

/**
 * Type guard para verificar si un resultado es exitoso
 * @param result - Resultado a verificar
 * @returns true si el resultado es exitoso
 */
export function isOk<T, E>(result: Result<T, E>): result is { ok: true; value: T } {
  return result.ok === true;
}

/**
 * Type guard para verificar si un resultado es de error
 * @param result - Resultado a verificar
 * @returns true si el resultado es de error
 */
export function isErr<T, E>(result: Result<T, E>): result is { ok: false; error: E } {
  return result.ok === false;
}

/**
 * Transforma el valor de un resultado exitoso
 * @param result - Resultado a transformar
 * @param fn - Función de transformación
 * @returns Nuevo resultado con el valor transformado
 */
export function map<T, U, E>(
  result: Result<T, E>,
  fn: (value: T) => U
): Result<U, E> {
  if (isOk(result)) {
    return ok(fn(result.value));
  }
  return result;
}

/**
 * Transforma el error de un resultado fallido
 * @param result - Resultado a transformar
 * @param fn - Función de transformación del error
 * @returns Nuevo resultado con el error transformado
 */
export function mapErr<T, E, F>(
  result: Result<T, E>,
  fn: (error: E) => F
): Result<T, F> {
  if (isErr(result)) {
    return err(fn(result.error));
  }
  return result;
}

/**
 * Aplica una función que retorna Result a un resultado exitoso (flatMap/bind)
 * @param result - Resultado a transformar
 * @param fn - Función que retorna un Result
 * @returns Resultado aplanado
 */
export function flatMap<T, U, E>(
  result: Result<T, E>,
  fn: (value: T) => Result<U, E>
): Result<U, E> {
  if (isOk(result)) {
    return fn(result.value);
  }
  return result;
}

/**
 * Combina múltiples resultados en uno solo
 * @param results - Array de resultados a combinar
 * @returns Resultado con array de valores si todos son exitosos, o el primer error
 */
export function combine<T, E>(
  results: readonly Result<T, E>[]
): Result<readonly T[], E> {
  const values: T[] = [];
  
  for (const result of results) {
    if (isErr(result)) {
      return result;
    }
    values.push(result.value);
  }
  
  return ok(values as readonly T[]);
}

/**
 * Envuelve una Promise en un Result capturando errores
 * @param promise - Promise a envolver
 * @returns Promise que resuelve a Result
 * @example
 * ```typescript
 * const result = await wrapAsync(fetch('/api/data'));
 * if (isOk(result)) {
 *   console.log('Success:', result.value);
 * } else {
 *   console.error('Error:', result.error);
 * }
 * ```
 */
export async function wrapAsync<T>(
  promise: Promise<T>
): Promise<Result<T, unknown>> {
  try {
    const value = await promise;
    return ok(value);
  } catch (error) {
    return err(error);
  }
}