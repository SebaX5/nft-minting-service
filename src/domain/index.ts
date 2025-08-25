// Re-exportaciones del módulo de dominio
export * from './Result.js';
export * from './Guards.js';

/**
 * Tipo para crear marcas nominales sin coste en runtime
 * @template T - Tipo base
 * @template U - Etiqueta única para la marca
 */
export type Brand<T, U extends string> = T & { readonly __brand: U };

/**
 * Tipo opaco para crear tipos distintos basados en el mismo tipo subyacente
 * @template T - Tipo base
 * @template U - Etiqueta única para el tipo opaco
 */
export type Opaque<T, U extends string> = T & { readonly __opaque: U };

/**
 * Identificador único de entidad en el dominio
 */
export type EntityId = Opaque<string, 'EntityId'>;