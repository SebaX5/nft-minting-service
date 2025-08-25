/**
 * Client contract for IPFS operations (content upload and URI generation).
 * 
 * @remarks
 * Implementations must:
 * - Never expose API tokens or credentials in error messages
 * - Handle network failures gracefully with retries
 * - Validate content before upload
 * - Support both pinning and temporary storage
 */
export interface IpfsClient {
  /**
   * Uploads JSON data to IPFS.
   * 
   * @param data - The JSON-serializable data to upload
   * @param opts - Upload options
   * @param opts.pin - Whether to pin the content (default: true)
   * @param opts.name - Optional name for the content
   * @returns Promise resolving to the upload result with CID
   * @throws When upload fails or data is invalid
   */
  addJson(data: unknown, opts?: { pin?: boolean; name?: string }): Promise<{ cid: string }>;

  /**
   * Uploads binary file data to IPFS.
   * 
   * @param data - The binary data to upload
   * @param mime - MIME type of the content
   * @param opts - Upload options
   * @param opts.pin - Whether to pin the content (default: true)
   * @param opts.name - Optional name for the file
   * @returns Promise resolving to the upload result with CID
   * @throws When upload fails or data is invalid
   */
  addFile(
    data: ArrayBuffer | Uint8Array | Buffer,
    mime: string,
    opts?: { pin?: boolean; name?: string }
  ): Promise<{ cid: string }>;

  /**
   * Generates an IPFS URI for the given CID.
   * 
   * @param cid - The IPFS CID
   * @returns The IPFS URI (ipfs://...)
   */
  ipfsUri(cid: string): string;

  /**
   * Generates a gateway URL for the given CID.
   * 
   * @param cid - The IPFS CID
   * @param gatewayBase - Optional custom gateway base URL
   * @returns The gateway URL for accessing the content
   */
  gatewayUrl(cid: string, gatewayBase?: string): string;
}