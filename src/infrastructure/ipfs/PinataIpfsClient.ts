import type { IpfsClient } from '../../ports/IpfsClient';
import { createLogger } from '../../config/logger';
import { PinataSDK } from 'pinata-web3';
import { DEFAULT_GATEWAY, ipfsUri, gatewayUrl } from './index';

/**
 * Cliente IPFS que utiliza Pinata como proveedor.
 * 
 * @remarks
 * - Implementa pinning automático por defecto
 * - Maneja errores de red con mensajes seguros
 * - No expone tokens en logs o errores
 */
export class PinataIpfsClient implements IpfsClient {
  private readonly client: PinataSDK;
  private readonly gatewayBase: string;
  private readonly logger = createLogger('ipfs:pinata');

  /**
   * Crea una nueva instancia del cliente Pinata.
   * 
   * @param jwt - Token JWT de Pinata
   * @param opts - Opciones de configuración
   * @param opts.gatewayBase - Base del gateway personalizado
   * @throws Error si el JWT está vacío
   */
  constructor(jwt: string, opts?: { gatewayBase?: string }) {
    if (!jwt || jwt.trim() === '') {
      throw new Error('Pinata JWT token cannot be empty');
    }

    this.client = new PinataSDK({
      pinataJwt: jwt,
    });
    
    this.gatewayBase = opts?.gatewayBase || DEFAULT_GATEWAY;
    this.logger.debug('Pinata client initialized');
  }

  /**
   * Sube datos JSON a IPFS usando Pinata.
   * 
   * @param data - Datos JSON a subir
   * @param opts - Opciones de subida
   * @returns Resultado con el CID
   * @throws Error si la subida falla
   */
  async addJson(data: unknown, opts?: { pin?: boolean; name?: string }): Promise<{ cid: string }> {
    try {
      this.logger.debug('Uploading JSON to Pinata');
      
      const result = await this.client.upload.json(data, {
        metadata: {
          name: opts?.name || 'metadata.json',
        },
      });

      this.logger.debug('JSON uploaded successfully');
      return { cid: result.IpfsHash };
    } catch (error) {
      this.logger.error('Failed to upload JSON to Pinata');
      throw new Error(`pinata_upload_failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Sube un archivo a IPFS usando Pinata.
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
      this.logger.debug('Uploading file to Pinata');
      
      // Convertir a Buffer si es necesario
      const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
      
      const file = new File([buffer], opts?.name || 'asset', {
        type: mime,
      });

      const result = await this.client.upload.file(file, {
        metadata: {
          name: opts?.name || 'asset',
        },
      });

      this.logger.debug('File uploaded successfully');
      return { cid: result.IpfsHash };
    } catch (error) {
      this.logger.error('Failed to upload file to Pinata');
      throw new Error(`pinata_upload_failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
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