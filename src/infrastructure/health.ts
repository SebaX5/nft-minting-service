/**
 * Tipos y helpers puros para construir el estado de salud de las dependencias.
 * Usables por /health más adelante sin acoplar a adapters concretos.
 */

/**
 * Tipos de adaptadores disponibles en la infraestructura
 */
export type AdapterKind = 'db' | 'ipfs' | 'queue' | 'allowlist' | 'web' | 'crypto' | 'store';

/**
 * Identificador único de un adapter
 */
export type AdapterId = string;

/**
 * Estado de salud de un componente
 */
export type HealthStatus = 'ok' | 'degraded' | 'down';

/**
 * Estado de salud de una dependencia específica
 */
export type DependencyHealth = {
  kind: AdapterKind;
  id: AdapterId;
  ok: boolean;
  status?: HealthStatus;
  info?: Record<string, unknown>;
};

/**
 * Estado de salud general de la infraestructura
 */
export type InfraHealth = {
  overall: HealthStatus;
  dependencies: DependencyHealth[];
  timestamp: string;
};

/**
 * Crea un reporte de dependencia saludable.
 * @param kind - Tipo de adapter
 * @param id - Identificador del adapter
 * @param info - Información adicional opcional
 * @returns DependencyHealth con estado ok
 * @example
 * ```typescript
 * const dbHealth = healthy('db', 'mongodb-primary', { connections: 5 });
 * ```
 */
export function healthy(
  kind: AdapterKind,
  id: AdapterId,
  info?: Record<string, unknown>
): DependencyHealth {
  return {
    kind,
    id,
    ok: true,
    status: 'ok',
    info
  };
}

/**
 * Crea un reporte de dependencia degradada.
 * @param kind - Tipo de adapter
 * @param id - Identificador del adapter
 * @param info - Información adicional opcional
 * @returns DependencyHealth con estado degraded
 * @example
 * ```typescript
 * const ipfsHealth = degraded('ipfs', 'pinata-gateway', { latency: 2000 });
 * ```
 */
export function degraded(
  kind: AdapterKind,
  id: AdapterId,
  info?: Record<string, unknown>
): DependencyHealth {
  return {
    kind,
    id,
    ok: true,
    status: 'degraded',
    info
  };
}

/**
 * Crea un reporte de dependencia no saludable.
 * @param kind - Tipo de adapter
 * @param id - Identificador del adapter
 * @param info - Información adicional opcional
 * @returns DependencyHealth con estado down
 * @example
 * ```typescript
 * const queueHealth = unhealthy('queue', 'redis-queue', { error: 'Connection refused' });
 * ```
 */
export function unhealthy(
  kind: AdapterKind,
  id: AdapterId,
  info?: Record<string, unknown>
): DependencyHealth {
  return {
    kind,
    id,
    ok: false,
    status: 'down',
    info
  };
}

/**
 * Combina múltiples arrays de dependencias en uno solo, filtrando valores nulos.
 * @param groups - Arrays de DependencyHealth a combinar
 * @returns Array combinado sin valores null/undefined
 * @example
 * ```typescript
 * const allDeps = mergeHealth(dbDeps, ipfsDeps, queueDeps);
 * ```
 */
export function mergeHealth(...groups: DependencyHealth[][]): DependencyHealth[] {
  return groups
    .flat()
    .filter((dep): dep is DependencyHealth => dep != null);
}

/**
 * Genera un resumen del estado general basado en las dependencias.
 * Aplica validación defensiva para corregir inconsistencias entre ok y status.
 * @param deps - Array de dependencias a resumir
 * @returns InfraHealth con estado general calculado
 * @example
 * ```typescript
 * const summary = summarize([dbHealth, ipfsHealth, queueHealth]);
 * // summary.overall será 'ok', 'degraded' o 'down' según las dependencias
 * ```
 */
export function summarize(deps: DependencyHealth[]): InfraHealth {
  // Validación defensiva: corregir inconsistencias
  const normalizedDeps = deps.map(dep => {
    if (!dep.ok && dep.status === 'ok') {
      return { ...dep, status: 'down' as HealthStatus };
    }
    return dep;
  });

  // Calcular estado general
  let overall: HealthStatus;
  
  const allOk = normalizedDeps.every(dep => dep.ok);
  const allDown = normalizedDeps.every(dep => !dep.ok);
  const hasDegraded = normalizedDeps.some(dep => dep.status === 'degraded');

  if (allOk && !hasDegraded) {
    overall = 'ok';
  } else if (allDown) {
    overall = 'down';
  } else {
    overall = 'degraded';
  }

  return {
    overall,
    dependencies: normalizedDeps,
    timestamp: new Date().toISOString()
  };
}