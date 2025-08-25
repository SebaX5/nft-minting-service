import type { AllowlistService } from '../../ports/AllowlistService.js';
import type { MerkleProof } from '../../domain/value-objects/MerkleProof.js';
import { WalletAddress } from '../../domain/value-objects/WalletAddress.js';
import { createLogger } from '../../config/logger.js';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { keccak256, toBytes, concat, hexToBytes, isHex } from 'viem';

/**
 * Configuración del constructor para MerkleAllowlistService
 */
export interface MerkleAllowlistOptions {
  /** Root del árbol Merkle como bytes32 hex */
  root?: string;
  /** Mapa de direcciones a sus proofs correspondientes */
  proofs?: Record<string, string[]>;
  /** Ruta al archivo JSON con datos del allowlist */
  filePath?: string;
  /** Estrategia para generar leaves (por defecto: 'lowercase-utf8') */
  leafStrategy?: 'lowercase-utf8';
}

/**
 * Estructura del archivo JSON de allowlist
 */
interface AllowlistData {
  root?: string;
  proofs?: Record<string, string[]>;
  leavesFormat?: string;
}

const logger = createLogger('allowlist');

/**
 * Implementación de AllowlistService usando verificación Merkle off-chain.
 * 
 * Características:
 * - Leaf derivation: keccak256(utf8(address_lowercase))
 * - Pair sorting: orden lexicográfico antes de concatenar y hashear
 * - Soporte para carga desde archivo JSON o configuración directa
 * - Validación defensiva de formato bytes32 en todos los elementos
 * 
 * @remarks
 * Si no hay proofs disponibles, hasWallet() puede devolver false
 * aunque el proof sea válido. Es una verificación best-effort.
 */
export class MerkleAllowlistService implements AllowlistService {
  private readonly root: string;
  private readonly proofs: Record<string, string[]>;
  private readonly leafStrategy: 'lowercase-utf8';

  /**
   * Crea una nueva instancia del servicio de allowlist
   * @param opts - Opciones de configuración
   * @throws Error si no se puede determinar un root válido
   */
  constructor(opts: MerkleAllowlistOptions = {}) {
    this.leafStrategy = opts.leafStrategy || 'lowercase-utf8';
    
    // Cargar datos desde archivo si se especifica filePath
    let loadedData: AllowlistData | null = null;
    if (opts.filePath) {
      loadedData = this.safeLoadJson(opts.filePath);
      if (loadedData) {
        logger.debug({ filePath: opts.filePath }, 'Allowlist cargado desde archivo');
      } else {
        logger.warn({ filePath: opts.filePath }, 'No se pudo cargar allowlist desde archivo');
      }
    }

    // Determinar root: prioridad opts.root > loadedData.root
    const finalRoot = opts.root || loadedData?.root;
    if (!finalRoot || !this.isBytes32Hex(finalRoot)) {
      throw new Error('allowlist_root_missing');
    }
    this.root = finalRoot;

    // Normalizar proofs: combinar opts.proofs y loadedData.proofs
    const combinedProofs = {
      ...(loadedData?.proofs || {}),
      ...(opts.proofs || {})
    };

    // Normalizar claves de proofs a minúsculas
    this.proofs = {};
    for (const [addr, proof] of Object.entries(combinedProofs)) {
      const normalizedResult = WalletAddress.normalize(addr);
      if (normalizedResult.ok) {
        this.proofs[normalizedResult.value] = proof;
      } else {
        logger.warn({ address: addr }, 'Dirección inválida en proofs, omitiendo');
      }
    }

    logger.info({ 
      root: this.root, 
      proofsCount: Object.keys(this.proofs).length 
    }, 'MerkleAllowlistService inicializado');
  }

  /**
   * Obtiene la raíz del árbol Merkle
   * @returns Promise con el root como bytes32 hex string
   */
  async getRoot(): Promise<string> {
    return this.root;
  }

  /**
   * Verifica si una wallet está potencialmente en el allowlist
   * @param wallet - Dirección de la wallet a verificar
   * @returns Promise con true si la wallet podría estar permitida
   */
  async hasWallet(wallet: string): Promise<boolean> {
    try {
      const normalizedAddr = this.normalizeAddr(wallet);
      return normalizedAddr in this.proofs;
    } catch {
      return false;
    }
  }

  /**
   * Valida una prueba Merkle para una wallet
   * @param wallet - Dirección de la wallet
   * @param proofVO - Prueba Merkle a verificar
   * @returns Promise con true si la prueba es válida
   */
  async validate(wallet: string, proofVO: MerkleProof): Promise<boolean> {
    try {
      // Verificar que el root coincida
      if (proofVO.getRoot().toLowerCase() !== this.root.toLowerCase()) {
        logger.debug('Root mismatch en validación');
        return false;
      }

      // Normalizar dirección y derivar leaf
      const normalizedAddr = this.normalizeAddr(wallet);
      const leaf = this.deriveLeaf(normalizedAddr);

      // Obtener elementos del proof
      const proofElements = proofVO.getProof();
      
      // Validar formato de cada elemento del proof
      for (const element of proofElements) {
        if (!this.isBytes32Hex(element)) {
          logger.debug('Elemento de proof con formato inválido');
          return false;
        }
      }

      // Verificar la cadena de pruebas
      let currentHash = leaf;
      
      for (const proofElement of proofElements) {
        // Ordenar lexicográficamente como hex strings minúsculas
        const a = currentHash.toLowerCase();
        const b = proofElement.toLowerCase();
        
        const [first, second] = a < b ? [a, b] : [b, a];
        
        // Concatenar y hashear
        const combined = concat([hexToBytes(first as `0x${string}`), hexToBytes(second as `0x${string}`)]);
        currentHash = keccak256(combined);
      }

      // Comparar hash final con root (case-insensitive)
      const isValid = currentHash.toLowerCase() === this.root.toLowerCase();
      
      logger.debug({ isValid }, 'Validación de proof completada');
      return isValid;
      
    } catch (error) {
      logger.debug({ error: error instanceof Error ? error.message : 'Unknown error' }, 
        'Error durante validación de proof');
      return false;
    }
  }

  /**
   * Normaliza una dirección a minúsculas
   * @param addr - Dirección a normalizar
   * @returns Dirección normalizada
   * @throws Error si la dirección es inválida
   */
  private normalizeAddr(addr: string): string {
    const result = WalletAddress.normalize(addr);
    if (!result.ok) {
      throw new Error(`Dirección inválida: ${result.error}`);
    }
    return result.value;
  }

  /**
   * Verifica si un string es un bytes32 hex válido
   * @param s - String a verificar
   * @returns true si es bytes32 hex válido
   */
  private isBytes32Hex(s: string): boolean {
    return /^0x[a-fA-F0-9]{64}$/.test(s);
  }

  /**
   * Carga datos JSON de forma segura
   * @param filePath - Ruta al archivo JSON
   * @returns Datos parseados o null si hay error
   */
  private safeLoadJson(filePath: string): AllowlistData | null {
    try {
      const resolvedPath = resolve(filePath);
      
      if (!existsSync(resolvedPath)) {
        return null;
      }

      const content = readFileSync(resolvedPath, 'utf-8');
      const parsed = JSON.parse(content) as AllowlistData;
      
      return parsed;
    } catch (error) {
      logger.warn({ filePath, error: error instanceof Error ? error.message : 'Unknown error' }, 
        'Error al cargar JSON de allowlist');
      return null;
    }
  }

  /**
   * Deriva el leaf hash para una dirección normalizada
   * @param normalizedAddr - Dirección ya normalizada a minúsculas
   * @returns Hash del leaf como hex string
   */
  private deriveLeaf(normalizedAddr: string): string {
    // Estrategia: keccak256(utf8(address_lowercase))
    const addressBytes = toBytes(normalizedAddr);
    return keccak256(addressBytes);
  }
}