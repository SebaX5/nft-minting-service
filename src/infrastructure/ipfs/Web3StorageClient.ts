import type { IpfsClient } from '../../ports/IpfsClient';
import { createLogger } from '../../config/logger';
import { Web3Storage, File } from 'web3.storage';
import { DEFAULT_GATEWAY, ipfsUri, gatewayUrl } from './index';

/**
 * Cliente IPFS que utiliza Web3.Storage como proveedor.
 * 
 * @remarks
 * - Utiliza el almacenamiento descentralizado de Web3.Storage
 * - Maneja errores de red con mensajes seguros
 * - No expone tokens en logs o errores
 */
export class Web3StorageClient implements IpfsClient {
  private readonly client: Web3Storage;
  private readonly gatewayBase: string;
  private readonly logger = createLogger('ipfs:web3storage');

  /**
   * Crea una nueva instancia del cliente Web3.Storage.
   * 
   * @param token - Token de API de Web3.Storage
   * @param opts - Opciones de configuración
   * @param opts.gatewayBase - Base del gateway personalizado
   * @throws Error si el token está vacío
   */
  constructor(token: string, opts?: { gatewayBase?: string }) {
    if (!token || token.trim() === '') {
      throw new Error('Web3.Storage token cannot be empty');
    }

    this.client = new Web3Storage({ token });
    this.gatewayBase = opts?.gatewayBase || DEFAULT_GATEWAY;
    this.logger.debug('Web3.Storage client initialized');
  }

  /**
   * Sube datos JSON a IPFS usando Web3.Storage.
   * 
   * @param data - Datos JSON a subir
   * @param opts - Opciones de subida
   * @returns Resultado con el CID
   * @throws Error si la subida falla
   */
  async addJson(data: unknown, opts?: { pin?: boolean; name?: string }): Promise<{ cid: string }> {
    try {
      this.logger.debug('Uploading JSON to Web3.Storage');
      
      const json = JSON.stringify(data);
      const file = new File([Buffer.from(json)], opts?.name || 'metadata.json', {
        type: 'application/json',
      });

      const cid = await this.client.put([file], {
        wrapWithDirectory: false,
      });

      this.logger.debug('JSON uploaded successfully');
      return { cid };
    } catch (error) {
      this.logger.error('Failed to upload JSON to Web3.Storage');
      throw new Error(`web3storage_upload_failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Sube un archivo a IPFS usando Web3.Storage.
   * 
   * @param data - Datos binarios del archivo
   * @param mime - Tipo MIME del archivo
   * @param opts - Opciones de subida
   * @returns Resultado con el CID
   * @throws Error si la subida falla o el MIME está vacío
   */
  async addFile(
    data: ArrayBuffer | Uint8Array | Buffer,
    mime: string,
    opts?: { pin?: boolean; name?: string }
  ): Promise<{ cid: string }> {
    if (!mime || mime.trim() === '') {
      throw new Error('MIME type cannot be empty');
    }

    try {
      this.logger.debug('Uploading file to Web3.Storage');
      
      // Convertir a Buffer si es necesario
      const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
      
      const file = new File([buffer], opts?.name || 'asset', {
        type: mime,
      });

      const cid = await this.client.put([file], {
        wrapWithDirectory: false,
      });

      this.logger.debug('File uploaded successfully');
      return { cid };
    } catch (error) {
      this.logger.error('Failed to upload file to Web3.Storage');
      throw new Error(`web3storage_upload_failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Genera una URI IPFS para el CID dado.
   * 
   * @param cid - El CID de IPFS
   * @returns URI IPFS (ipfs://...)
   */
  ipfsUri(cid: string): string {
    return ipfsUri(cid);
  }

  /**
   * Genera una URL de gateway para el CID dado.
   * 
   * @param cid - El CID de IPFS
   * @param base - Base del gateway (opcional)
   * @returns URL HTTP del gateway
   */
  gatewayUrl(cid: string, base?: string): string {
    return gatewayUrl(cid, base || this.gatewayBase);
  }
}