import { Result, ok, err } from '../Result.js';
import { MerkleProof } from '../value-objects/MerkleProof.js';
import { WalletAddress } from '../value-objects/WalletAddress.js';

/**
 * Configuración de allowlist
 */
export interface AllowlistConfig {
  enabled: boolean;
}

/**
 * Configuración por defecto de allowlist (habilitada)
 */
const DEFAULT_ALLOWLIST_CONFIG: AllowlistConfig = {
  enabled: true
};

/**
 * Valida la estructura de una prueba Merkle sin verificación criptográfica
 * 
 * Verifica que root, proof y leaf (si presente) tengan formato bytes32 correcto
 * y que la estructura sea consistente. La verificación criptográfica real
 * (hashing con keccak256) se realiza en la capa de infraestructura.
 * 
 * @param mp - Prueba Merkle a validar
 * @returns Result indicando si la estructura es válida
 */
export function validateProofShape(
  mp: MerkleProof
): Result<true, string> {
  // Verificar que el root existe
  const root = mp.getRoot();
  if (!root) {
    return err('Prueba Merkle debe tener un root válido');
  }

  // Verificar que el proof no esté vacío para allowlist
  if (mp.isEmpty()) {
    return err('Prueba Merkle no puede estar vacía para allowlist');
  }

  // Verificar tamaño razonable del proof (evitar ataques DoS)
  const proofSize = mp.size();
  if (proofSize > 32) {
    return err(`Prueba Merkle demasiado grande: ${proofSize} elementos (máx: 32)`);
  }

  // La validación de formato bytes32 ya se hace en el constructor de MerkleProof
  return ok(true);
}

/**
 * Deriva la entrada base para el leaf del árbol Merkle
 * 
 * Retorna la representación normalizada de la wallet que será hasheada
 * por la infraestructura para generar el leaf del árbol Merkle.
 * 
 * NOTA: Esta función NO realiza hashing. El hash keccak256 se aplica
 * en el adaptador de infraestructura que maneja la verificación criptográfica.
 * 
 * @param wallet - Dirección de wallet normalizada
 * @returns String base para hashear (dirección en minúsculas)
 * 
 * @example
 * ```typescript
 * const wallet = WalletAddress.create('0x742d35Cc6634C0532925a3b8D4C9db96C4b4df93');
 * if (wallet.ok) {
 *   const leafInput = deriveLeafInput(wallet.value);
 *   // leafInput = '0x742d35cc6634c0532925a3b8d4c9db96c4b4df93'
 *   // La infraestructura aplicará: keccak256(leafInput) para obtener el leaf
 * }
 * ```
 */
export function deriveLeafInput(wallet: WalletAddress): string {
  return wallet.toString(); // Ya normalizada a minúsculas
}

/**
 * Determina si una wallet puede hacer mint según la política de allowlist
 * 
 * @param params - Parámetros de validación
 * @param params.cfg - Configuración de allowlist (por defecto: habilitada)
 * @param params.hasValidProof - Si la prueba Merkle fue verificada criptográficamente
 * @returns Result indicando si el mint está permitido
 * 
 * @example
 * ```typescript
 * // Allowlist deshabilitada (mint público)
 * const publicResult = canMintWithAllowlist({
 *   cfg: { enabled: false },
 *   hasValidProof: false
 * }); // ok(true)
 * 
 * // Allowlist habilitada con prueba válida
 * const allowedResult = canMintWithAllowlist({
 *   hasValidProof: true
 * }); // ok(true)
 * 
 * // Allowlist habilitada sin prueba válida
 * const deniedResult = canMintWithAllowlist({
 *   hasValidProof: false
 * }); // err('Wallet no está en allowlist')
 * ```
 */
export function canMintWithAllowlist(params: {
  cfg?: AllowlistConfig;
  hasValidProof: boolean;
}): Result<true, string> {
  const config = params.cfg || DEFAULT_ALLOWLIST_CONFIG;

  // Si allowlist está deshabilitada, permitir mint público
  if (!config.enabled) {
    return ok(true);
  }

  // Si allowlist está habilitada, requerir prueba válida
  if (!params.hasValidProof) {
    return err('Wallet no está en allowlist: prueba Merkle inválida o faltante');
  }

  return ok(true);
}

/**
 * Normaliza una dirección de wallet para uso en leaf de Merkle
 * 
 * Helper que combina la validación y normalización de WalletAddress
 * para generar la entrada consistente que se usará en el árbol Merkle.
 * 
 * @param addr - Dirección a normalizar
 * @returns Result con la dirección normalizada o mensaje de error
 * 
 * @example
 * ```typescript
 * const normalized = normalizeWalletForLeaf('0x742d35Cc6634C0532925a3b8D4C9db96C4b4df93');
 * if (normalized.ok) {
 *   console.log(normalized.value); // '0x742d35cc6634c0532925a3b8d4c9db96c4b4df93'
 * }
 * ```
 */
export function normalizeWalletForLeaf(addr: string): Result<string, string> {
  return WalletAddress.normalize(addr);
}