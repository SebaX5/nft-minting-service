import type {
  ASSET_REPOSITORY,
  MINT_REQUEST_REPOSITORY,
  NONCE_REPOSITORY,
  IPFS_CLIENT,
  SIGNATURE_SERVICE,
  ALLOWLIST_SERVICE,
  QUEUE_SERVICE,
  CLOCK,
  IDEMPOTENCY_STORE
} from './di.types';

/**
 * Interfaz del contenedor de dependencias que mapea Ports → Adapters
 * 
 * Cada clave representa un puerto (interfaz) que será implementado
 * por un adaptador específico en la capa de infraestructura.
 * 
 * Los adaptadores reales se inyectarán más adelante desde:
 * - infrastructure/repositories/* para repositorios
 * - infrastructure/services/* para servicios externos
 * - infrastructure/adapters/* para otros adaptadores
 */
export interface AppContainer {
  assetRepo: unknown; // AssetRepository interface
  mintRequestRepo: unknown; // MintRequestRepository interface
  nonceRepo: unknown; // NonceRepository interface
  ipfs: unknown; // IpfsClient interface
  signer: unknown; // SignatureService interface
  allowlist: unknown; // AllowlistService interface
  queue: unknown; // QueueService interface
  clock: unknown; // Clock interface
  idempotency: unknown; // IdempotencyStore interface
}

/**
 * Crea un contenedor con stubs que fallan de forma controlada
 * 
 * Esto permite que el proyecto compile correctamente mientras se desarrollan
 * las implementaciones reales de los adaptadores. Los stubs proporcionan
 * mensajes de error claros cuando se intenta usar una dependencia no inyectada.
 */
export function createContainer(): AppContainer {
  const createStub = (serviceName: string) => {
    return new Proxy({}, {
      get() {
        throw new Error(
          `[DI] ${serviceName} not injected yet. ` +
          `Please implement the corresponding adapter in infrastructure/ ` +
          `and inject it into the container.`
        );
      }
    });
  };

  return {
    assetRepo: createStub('AssetRepository'),
    mintRequestRepo: createStub('MintRequestRepository'),
    nonceRepo: createStub('NonceRepository'),
    ipfs: createStub('IpfsClient'),
    signer: createStub('SignatureService'),
    allowlist: createStub('AllowlistService'),
    queue: createStub('QueueService'),
    clock: createStub('Clock'),
    idempotency: createStub('IdempotencyStore')
  };
}

/**
 * Instancia singleton del contenedor de dependencias
 * 
 * Este contenedor será poblado con las implementaciones reales
 * durante el proceso de bootstrap de la aplicación.
 */
export const container: AppContainer = createContainer();

/**
 * Función utilitaria para inyectar dependencias en el contenedor
 * 
 * Ejemplo de uso futuro:
 * ```typescript
 * import { MongoAssetRepository } from './infrastructure/repositories/MongoAssetRepository';
 * import { PinataIpfsClient } from './infrastructure/services/PinataIpfsClient';
 * 
 * injectDependency('assetRepo', new MongoAssetRepository());
 * injectDependency('ipfs', new PinataIpfsClient());
 * ```
 */
export function injectDependency<K extends keyof AppContainer>(
  key: K,
  implementation: AppContainer[K]
): void {
  (container as any)[key] = implementation;
}