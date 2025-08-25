import { VERSION, COMMIT_SHA, STARTED_AT } from './version';

/**
 * Información de build de la aplicación
 */
export interface AppBuildInfo {
  version?: string;
  commitSha?: string;
  startedAt: Date;
}

/**
 * Estado de salud de la aplicación
 */
export interface HealthStatus {
  status: 'ok' | 'degraded' | 'unhealthy';
  uptimeSec: number;
  env: string;
  build: AppBuildInfo;
  dependencies?: DependencyStatus;
}

/**
 * Estado de dependencias externas
 */
export interface DependencyStatus {
  database?: {
    status: 'connected' | 'disconnected' | 'error';
    responseTimeMs?: number;
  };
  ipfs?: {
    status: 'available' | 'unavailable' | 'error';
    responseTimeMs?: number;
  };
  blockchain?: {
    status: 'connected' | 'disconnected' | 'error';
    chainId?: number;
    blockNumber?: number;
  };
}

/**
 * Opciones para el health check
 */
export interface HealthCheckOptions {
  includeDependencies?: boolean;
  dependencyStatus?: DependencyStatus;
}

/**
 * Obtiene el estado de salud de la aplicación
 * 
 * @param options Opciones para incluir estado de dependencias
 * @returns Estado de salud completo
 */
export function getHealth(options: HealthCheckOptions = {}): HealthStatus {
  const now = new Date();
  const uptimeSec = Math.floor((now.getTime() - STARTED_AT.getTime()) / 1000);
  const nodeEnv = process.env.NODE_ENV || 'development';

  // Información de build
  const build: AppBuildInfo = {
    version: VERSION,
    commitSha: COMMIT_SHA,
    startedAt: STARTED_AT
  };

  // Estado base
  let status: 'ok' | 'degraded' | 'unhealthy' = 'ok';

  // Evaluar estado basado en dependencias si se proporcionan
  if (options.includeDependencies && options.dependencyStatus) {
    const deps = options.dependencyStatus;
    
    // Verificar estado de la base de datos
    if (deps.database?.status === 'error') {
      status = 'unhealthy';
    } else if (deps.database?.status === 'disconnected') {
      status = 'degraded';
    }

    // Verificar estado de IPFS
    if (deps.ipfs?.status === 'error') {
      status = status === 'unhealthy' ? 'unhealthy' : 'degraded';
    }

    // Verificar estado de blockchain
    if (deps.blockchain?.status === 'error') {
      status = status === 'unhealthy' ? 'unhealthy' : 'degraded';
    }
  }

  const healthStatus: HealthStatus = {
    status,
    uptimeSec,
    env: nodeEnv,
    build
  };

  // Incluir estado de dependencias si se solicita
  if (options.includeDependencies && options.dependencyStatus) {
    healthStatus.dependencies = options.dependencyStatus;
  }

  return healthStatus;
}

/**
 * Obtiene un health check básico sin verificar dependencias
 * Útil para load balancers que solo necesitan saber si el proceso está vivo
 */
export function getBasicHealth(): Pick<HealthStatus, 'status' | 'uptimeSec' | 'env'> {
  const health = getHealth();
  return {
    status: health.status,
    uptimeSec: health.uptimeSec,
    env: health.env
  };
}

/**
 * Verifica si la aplicación está en estado saludable
 */
export function isHealthy(healthStatus: HealthStatus): boolean {
  return healthStatus.status === 'ok';
}

/**
 * Verifica si la aplicación está en estado degradado pero funcional
 */
export function isDegraded(healthStatus: HealthStatus): boolean {
  return healthStatus.status === 'degraded';
}

/**
 * Verifica si la aplicación está en estado no saludable
 */
export function isUnhealthy(healthStatus: HealthStatus): boolean {
  return healthStatus.status === 'unhealthy';
}