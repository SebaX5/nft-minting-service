/**
 * Declaraciones de tipos globales para el servicio de minting NFT
 */

/**
 * Extensión del namespace NodeJS para tipar process.env
 */
declare namespace NodeJS {
  interface ProcessEnv {
    // Configuración básica del servidor
    NODE_ENV?: 'development' | 'staging' | 'production';
    PORT?: string;
    
    // Base de datos
    MONGO_URI: string;
    
    // Servicios IPFS (al menos uno requerido)
    PINATA_JWT?: string;
    WEB3STORAGE_TOKEN?: string;
    
    // Blockchain y firmas
    SIGNER_PRIVATE_KEY: string;
    CHAIN_ID: string;
    VERIFYING_CONTRACT: string;
    
    // Autenticación y autorización
    ADMIN_API_KEY?: string;
    
    // Rate limiting
    RATE_LIMIT_PER_MINUTE?: string;
    
    // Idempotencia
    IDP_TTL_SECONDS?: string;
    
    // Configuración EIP-712
    EIP712_DOMAIN_NAME?: string;
    EIP712_VERSION?: string;
    
    // Logging
    LOG_LEVEL?: 'error' | 'warn' | 'info' | 'debug';
    
    // Build info (inyectadas en CI/CD)
    VERSION?: string;
    COMMIT_SHA?: string;
    BUILD_DATE?: string;
    
    // Redis (para rate limiting y caching)
    REDIS_URL?: string;
    
    // Configuración de CORS
    CORS_ORIGINS?: string;
    
    // Timeouts y límites
    REQUEST_TIMEOUT_MS?: string;
    MAX_REQUEST_SIZE?: string;
    
    // Configuración de allowlist
    ALLOWLIST_MERKLE_ROOT?: string;
    
    // Configuración de queue/jobs
    QUEUE_REDIS_URL?: string;
    QUEUE_CONCURRENCY?: string;
  }
}

/**
 * Tipos utilitarios globales
 */

/**
 * Dirección de wallet Ethereum como string con checksum
 */
export type WalletAddressString = string & { __brand: 'WalletAddress' };

/**
 * Content Identifier de IPFS
 */
export type CidString = string & { __brand: 'CID' };

/**
 * Hash de transacción Ethereum
 */
export type TxHashString = string & { __brand: 'TxHash' };

/**
 * Nonce como bytes32 hex string
 */
export type NonceString = string & { __brand: 'Nonce' };

/**
 * Firma EIP-712 como hex string
 */
export type SignatureString = string & { __brand: 'Signature' };

/**
 * Chain ID de Ethereum
 */
export type ChainId = number & { __brand: 'ChainId' };

/**
 * Token ID para NFTs
 */
export type TokenId = string & { __brand: 'TokenId' };

/**
 * Timestamp UNIX en segundos
 */
export type UnixTimestamp = number & { __brand: 'UnixTimestamp' };

/**
 * Precio en wei (string para evitar pérdida de precisión)
 */
export type WeiString = string & { __brand: 'Wei' };

/**
 * ID de request para idempotencia
 */
export type IdempotencyKey = string & { __brand: 'IdempotencyKey' };

/**
 * Utilidades de tipo para validación
 */

/**
 * Marca un tipo como validado
 */
export type Validated<T> = T & { __validated: true };

/**
 * Hace que todas las propiedades sean requeridas y no undefined
 */
export type RequiredEnv<T> = {
  [K in keyof T]-?: NonNullable<T[K]>;
};

/**
 * Tipo para configuración de entorno validada
 */
export type ValidatedEnv = RequiredEnv<{
  NODE_ENV: NodeJS.ProcessEnv['NODE_ENV'];
  PORT: string;
  MONGO_URI: string;
  SIGNER_PRIVATE_KEY: string;
  CHAIN_ID: string;
  VERIFYING_CONTRACT: string;
}>;

/**
 * Configuración opcional de entorno
 */
export type OptionalEnv = {
  PINATA_JWT?: string;
  WEB3STORAGE_TOKEN?: string;
  ADMIN_API_KEY?: string;
  RATE_LIMIT_PER_MINUTE?: string;
  IDP_TTL_SECONDS?: string;
  LOG_LEVEL?: string;
  REDIS_URL?: string;
};