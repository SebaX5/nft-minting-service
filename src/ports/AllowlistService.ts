import type { MerkleProof } from '../domain/value-objects/MerkleProof.js';

/**
 * Service contract for allowlist verification using Merkle proofs.
 * 
 * @remarks
 * Operations should be:
 * - Idempotent (same inputs always produce same results)
 * - Side-effect free (no state mutations)
 * - Deterministic (no randomness in validation logic)
 * 
 * Implementations handle the actual hashing and proof verification.
 */
export interface AllowlistService {
  /**
   * Gets the current Merkle root for the allowlist.
   * 
   * @returns Promise resolving to the root hash as bytes32 hex string
   * @throws When root cannot be retrieved or is invalid
   */
  getRoot(): Promise<string>;

  /**
   * Checks if a wallet is potentially in the allowlist (best-effort).
   * 
   * @param wallet - The wallet address to check
   * @returns Promise resolving to true if wallet might be allowed
   * @remarks This is optional and may return false positives for performance
   */
  hasWallet(wallet: string): Promise<boolean>;

  /**
   * Validates a Merkle proof for a wallet against the current root.
   * 
   * @param wallet - The wallet address to validate
   * @param proof - The Merkle proof to verify
   * @returns Promise resolving to true if proof is valid
   * @throws When validation process fails
   */
  validate(wallet: string, proof: MerkleProof): Promise<boolean>;
}