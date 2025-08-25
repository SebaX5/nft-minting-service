import { Result, ok, err } from '../Result.js';
import { isBytes32 } from '../Guards.js';
import { Opaque } from '../index.js';

/**
 * Tipo opaco para strings hexadecimales validados
 */
export type HexString = Opaque<string, 'HexString'>;

/**
 * Propiedades para crear una prueba Merkle
 */
export interface MerkleProofProps {
  root: string;
  proof: string[];
  leaf?: string;
}

/**
 * Value Object para pruebas Merkle con validación estructural
 * 
 * Encapsula la forma/estructura de una prueba Merkle sin realizar
 * verificación criptográfica (no hashing en dominio).
 * 
 * Garantiza formato estricto bytes32 para root, leaf y cada elemento del proof.
 * La verificación de pertenencia y recálculo de hashes es responsabilidad
 * de políticas/infraestructura (ej: adaptador con keccak/merkletree).
 * 
 * @example
 * ```typescript
 * const proofResult = MerkleProof.create({
 *   root: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
 *   proof: [
 *     '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
 *     '0x9876543210fedcba9876543210fedcba9876543210fedcba9876543210fedcba'
 *   ],
 *   leaf: '0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321'
 * });
 * 
 * if (proofResult.ok) {
 *   const proof = proofResult.value;
 *   console.log(proof.size()); // 2
 *   console.log(proof.isEmpty()); // false
 *   console.log(proof.getRoot()); // '0x1234...'
 * }
 * ```
 */
export class MerkleProof {
  private readonly root: HexString;
  private readonly proof: HexString[];
  private readonly leaf?: HexString;

  private constructor(root: HexString, proof: HexString[], leaf?: HexString) {
    this.root = root;
    this.proof = Object.freeze([...proof]);
    this.leaf = leaf;
  }

  /**
   * Crea una nueva prueba Merkle validando estructura
   * @param p - Propiedades de la prueba
   * @returns Result con la prueba creada o mensaje de error
   */
  static create(p: MerkleProofProps): Result<MerkleProof, string> {
    // Validar root
    const trimmedRoot = p.root.trim();
    if (!isBytes32(trimmedRoot)) {
      return err('root debe ser bytes32 con prefijo 0x (66 caracteres hex)');
    }

    // Validar cada elemento del proof
    const validatedProof: HexString[] = [];
    for (let i = 0; i < p.proof.length; i++) {
      const trimmedProofElement = p.proof[i].trim();
      if (!isBytes32(trimmedProofElement)) {
        return err(`proof[${i}] debe ser bytes32 con prefijo 0x (66 caracteres hex)`);
      }
      validatedProof.push(trimmedProofElement as HexString);
    }

    // Validar leaf si está presente
    let validatedLeaf: HexString | undefined;
    if (p.leaf !== undefined) {
      const trimmedLeaf = p.leaf.trim();
      if (!isBytes32(trimmedLeaf)) {
        return err('leaf debe ser bytes32 con prefijo 0x (66 caracteres hex)');
      }
      validatedLeaf = trimmedLeaf as HexString;
    }

    return ok(new MerkleProof(
      trimmedRoot as HexString,
      validatedProof,
      validatedLeaf
    ));
  }

  /**
   * Obtiene la raíz del árbol Merkle
   * @returns Root como string hexadecimal
   */
  getRoot(): string {
    return this.root;
  }

  /**
   * Obtiene el array de prueba
   * @returns Array de elementos de prueba como strings hexadecimales
   */
  getProof(): string[] {
    return [...this.proof];
  }

  /**
   * Obtiene la hoja (leaf) si está presente
   * @returns Leaf como string hexadecimal o undefined
   */
  getLeaf(): string | undefined {
    return this.leaf;
  }

  /**
   * Obtiene el tamaño del proof
   * @returns Número de elementos en el proof
   */
  size(): number {
    return this.proof.length;
  }

  /**
   * Verifica si el proof está vacío
   * @returns true si no hay elementos en el proof
   */
  isEmpty(): boolean {
    return this.proof.length === 0;
  }

  /**
   * Compara la raíz con otra prueba Merkle
   * @param other - Otra prueba Merkle
   * @returns true si las raíces son idénticas
   */
  equalsRoot(other: MerkleProof): boolean {
    return this.root === other.root;
  }

  /**
   * Convierte a objeto DTO para transferencia
   * @returns Objeto plano con las propiedades de la prueba
   */
  toDTO(): { root: string; proof: string[]; leaf?: string } {
    return {
      root: this.root,
      proof: [...this.proof],
      leaf: this.leaf
    };
  }

  /**
   * Serialización JSON de la prueba
   * @returns Objeto JSON con las propiedades de la prueba
   */
  toJSON(): { root: string; proof: string[]; leaf?: string } {
    return this.toDTO();
  }
}