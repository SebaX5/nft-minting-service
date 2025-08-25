import type {
  Eip712Domain,
  MintPermission,
  TypedData
} from '../domain/policies/Eip712Policy.js';

/**
 * Service contract for EIP-712 signature operations.
 * 
 * @remarks
 * Implementations must:
 * - Never log private keys or sensitive cryptographic material
 * - Perform proper EIP-712 hashing before signing
 * - Validate signature format and recovery
 * - Handle hardware wallet timeouts gracefully
 */
export interface SignatureService {
  /**
   * Gets the address of the current signer.
   * 
   * @returns Promise resolving to the signer's Ethereum address
   * @throws When signer is not available or accessible
   */
  getAddress(): Promise<string>;

  /**
   * Signs EIP-712 typed data for mint permissions.
   * 
   * @param td - The typed data structure to sign
   * @returns Promise resolving to the signature as hex string (0x...)
   * @throws When signing fails or data is malformed
   */
  signTypedData(td: TypedData<MintPermission>): Promise<string>;

  /**
   * Verifies an EIP-712 signature against expected signer.
   * 
   * @param td - The original typed data that was signed
   * @param signature - The signature to verify (hex string)
   * @param expectedSigner - The expected signer address
   * @returns Promise resolving to true if signature is valid
   * @throws When verification process fails
   */
  verifyTypedDataSignature(
    td: TypedData<MintPermission>,
    signature: string,
    expectedSigner: string
  ): Promise<boolean>;
}