/**
 * Barril de exportaciones para la capa de base de datos.
 * 
 * Este módulo re-exporta todas las utilidades de conexión y manejo
 * de MongoDB. Los models/ y repositories/ se añadirán en subcarpetas
 * y deben importar desde aquí cuando necesiten acceso a la conexión.
 * 
 * @example
 * ```typescript
 * import { connectMongo, getConnection, dbHealth } from './infrastructure/db';
 * 
 * // En bootstrap.ts
 * await connectMongo();
 * 
 * // En un repository
 * const conn = getConnection();
 * ```
 */

// Re-exportar todo desde mongoose
export * from './mongoose.js';