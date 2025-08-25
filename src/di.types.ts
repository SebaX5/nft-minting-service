/**
 * Tokens de inyección de dependencias para evitar dependencias cíclicas
 * 
 * Estos tokens string-literal se usan como identificadores únicos
 * para cada puerto/servicio en el sistema de inyección de dependencias.
 * 
 * Usar tokens en lugar de referencias directas a clases previene
 * dependencias circulares y facilita el testing con mocks.
 */

// Repositorios de datos
export const ASSET_REPOSITORY = 'ASSET_REPOSITORY' as const;
export const MINT_REQUEST_REPOSITORY = 'MINT_REQUEST_REPOSITORY' as const;
export const NONCE_REPOSITORY = 'NONCE_REPOSITORY' as const;

// Servicios externos
export const IPFS_CLIENT = 'IPFS_CLIENT' as const;
export const SIGNATURE_SERVICE = 'SIGNATURE_SERVICE' as const;
export const ALLOWLIST_SERVICE = 'ALLOWLIST_SERVICE' as const;

// Servicios de infraestructura
export const QUEUE_SERVICE = 'QUEUE_SERVICE' as const;
export const CLOCK = 'CLOCK' as const;
export const IDEMPOTENCY_STORE = 'IDEMPOTENCY_STORE' as const;

/**
 * Unión de todos los tokens de DI disponibles
 * 
 * Útil para validación de tipos y autocompletado en IDEs
 */
export type DiToken = 
  | typeof ASSET_REPOSITORY
  | typeof MINT_REQUEST_REPOSITORY
  | typeof NONCE_REPOSITORY
  | typeof IPFS_CLIENT
  | typeof SIGNATURE_SERVICE
  | typeof ALLOWLIST_SERVICE
  | typeof QUEUE_SERVICE
  | typeof CLOCK
  | typeof IDEMPOTENCY_STORE;

/**
 * Mapa de tipos para cada token de DI
 * 
 * Esto se usará más adelante cuando se definan las interfaces
 * de los puertos para proporcionar tipado fuerte al contenedor.
 */
export interface DiTokenMap {
  [ASSET_REPOSITORY]: unknown; // AssetRepository
  [MINT_REQUEST_REPOSITORY]: unknown; // MintRequestRepository
  [NONCE_REPOSITORY]: unknown; // NonceRepository
  [IPFS_CLIENT]: unknown; // IpfsClient
  [SIGNATURE_SERVICE]: unknown; // SignatureService
  [ALLOWLIST_SERVICE]: unknown; // AllowlistService
  [QUEUE_SERVICE]: unknown; // QueueService
  [CLOCK]: unknown; // Clock
  [IDEMPOTENCY_STORE]: unknown; // IdempotencyStore
}