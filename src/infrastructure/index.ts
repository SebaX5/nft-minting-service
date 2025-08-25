/**
 * Barril de exportaciones de utilidades de infraestructura.
 * 
 * Este módulo expone únicamente helpers neutrales y tipos livianos
 * para futuros reports. Los adapters concretos se agregarán en sus
 * respectivas subcarpetas (web/, db/, ipfs/, etc.) más adelante.
 * 
 * @example
 * ```typescript
 * import { summarize, healthy, AdapterKind } from './infrastructure';
 * 
 * const dbHealth = healthy('db', 'mongodb-primary');
 * const summary = summarize([dbHealth]);
 * ```
 */

// Re-exportar todo desde health
export * from './health.js';

// Tipos livianos para futuros reports
export type { AdapterKind, AdapterId } from './health.js';