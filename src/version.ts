/**
 * Metadatos de build y versión de la aplicación
 * 
 * Estos valores se inyectan típicamente durante el proceso de CI/CD
 * y se usan para tracking, debugging y health checks.
 */

/**
 * Versión de la aplicación
 * 
 * Se lee de process.env.VERSION (inyectada por CI/CD)
 * o usa 'dev' como fallback para desarrollo local
 */
export const VERSION: string = process.env.VERSION || 'dev';

/**
 * SHA del commit de Git
 * 
 * Se lee de process.env.COMMIT_SHA (inyectada por CI/CD)
 * o usa 'unknown' como fallback para desarrollo local
 */
export const COMMIT_SHA: string = process.env.COMMIT_SHA || 'unknown';

/**
 * Timestamp de cuando se inició la aplicación
 * 
 * Se usa para calcular uptime en health checks
 * y para debugging de problemas relacionados con tiempo de vida
 */
export const STARTED_AT: Date = new Date();

/**
 * Fecha de build (si está disponible)
 * 
 * Se lee de process.env.BUILD_DATE (inyectada por CI/CD)
 * Útil para identificar cuándo se compiló la aplicación
 */
export const BUILD_DATE: string | undefined = process.env.BUILD_DATE;

/**
 * Información completa de build
 * 
 * Objeto que contiene toda la información de versión y build
 * en un formato estructurado para fácil consumo
 */
export const BUILD_INFO = {
  version: VERSION,
  commitSha: COMMIT_SHA,
  startedAt: STARTED_AT,
  buildDate: BUILD_DATE ? new Date(BUILD_DATE) : undefined,
  nodeVersion: process.version,
  platform: process.platform,
  arch: process.arch
} as const;

/**
 * Obtiene información de versión como string legible
 * 
 * Formato: "v1.2.3 (abc1234) - Node.js v18.17.0"
 */
export function getVersionString(): string {
  const versionPart = VERSION !== 'dev' ? `v${VERSION}` : 'dev';
  const commitPart = COMMIT_SHA !== 'unknown' ? ` (${COMMIT_SHA.substring(0, 7)})` : '';
  const nodePart = ` - Node.js ${process.version}`;
  
  return `${versionPart}${commitPart}${nodePart}`;
}

/**
 * Obtiene uptime de la aplicación en segundos
 */
export function getUptimeSeconds(): number {
  return Math.floor((Date.now() - STARTED_AT.getTime()) / 1000);
}

/**
 * Obtiene uptime de la aplicación en formato legible
 * 
 * Formato: "2d 3h 45m 12s"
 */
export function getUptimeString(): string {
  const totalSeconds = getUptimeSeconds();
  
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  
  const parts: string[] = [];
  
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);
  
  return parts.join(' ');
}

/**
 * Verifica si la aplicación está ejecutándose en modo desarrollo
 */
export function isDevelopment(): boolean {
  return process.env.NODE_ENV === 'development' || VERSION === 'dev';
}

/**
 * Verifica si la aplicación está ejecutándose en modo producción
 */
export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}