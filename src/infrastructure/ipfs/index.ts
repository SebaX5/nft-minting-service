import type { IpfsClient } from '../../ports/IpfsClient';
import { env, selectedIpfsProvider } from '../../config/env';
import { createLogger } from '../../config/logger';

// Type-only imports para evitar ciclos
import type { PinataIpfsClient } from './PinataIpfsClient';
import type { Web3StorageClient } from './Web3StorageClient';

const logger = createLogger('ipfs');

/**
 * Tipos de proveedores IPFS soportados
 */
export type IpfsProvider = 'pinata' | 'web3.storage';

/**
 * Gateway IPFS por defecto
 */
export const DEFAULT_GATEWAY = 'https://ipfs.io/ipfs/';

/**
 * Crea una instancia del cliente IPFS basado en la configuración de entorno.
 * 
 * @returns Cliente IPFS configurado
 * @throws Error si no hay tokens disponibles o configuración inválida
 */
export function createIpfsClient(): IpfsClient {
  logger.info(`Inicializando cliente IPFS: ${selectedIpfsProvider}`);
  
  if (selectedIpfsProvider === 'pinata') {
    if (!env.PINATA_JWT) {
      throw new Error('PINATA_JWT token is required for Pinata provider');
    }
    
    // Dynamic import para evitar cargar módulos innecesarios
    const { PinataIpfsClient } = require('./PinataIpfsClient') as { PinataIpfsClient: new (jwt: string, opts?: { gatewayBase?: string }) => PinataIpfsClient };
    return new PinataIpfsClient(env.PINATA_JWT);
  }
  
  if (selectedIpfsProvider === 'web3.storage') {
    if (!env.WEB3STORAGE_TOKEN) {
      throw new Error('WEB3STORAGE_TOKEN is required for Web3.Storage provider');
    }
    
    // Dynamic import para evitar cargar módulos innecesarios
    const { Web3StorageClient } = require('./Web3StorageClient') as { Web3StorageClient: new (token: string, opts?: { gatewayBase?: string }) => Web3StorageClient };
    return new Web3StorageClient(env.WEB3STORAGE_TOKEN);
  }
  
  throw new Error(`Unsupported IPFS provider: ${selectedIpfsProvider}`);
}

/**
 * Genera una URI IPFS para el CID dado.
 * 
 * @param cid - El CID de IPFS
 * @returns URI IPFS (ipfs://...)
 */
export function ipfsUri(cid: string): string {
  return `ipfs://${cid}`;
}

/**
 * Genera una URL de gateway para el CID dado.
 * 
 * @param cid - El CID de IPFS
 * @param base - Base del gateway (por defecto DEFAULT_GATEWAY)
 * @returns URL HTTP del gateway
 */
export function gatewayUrl(cid: string, base: string = DEFAULT_GATEWAY): string {
  // Normalizar la base del gateway
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${cid}`;
}