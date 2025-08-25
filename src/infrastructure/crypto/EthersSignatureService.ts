import type { SignatureService } from '../../ports/SignatureService.js';
import type {
  Eip712Domain,
  MintPermission,
  TypedData
} from '../../domain/policies/Eip712Policy.js';
import { createLogger } from '../../config/logger.js';
import { Wallet, verifyTypedData } from 'ethers';

const logger = createLogger('crypto:ethers');

/**
 * Implementación de SignatureService usando ethers v6
 * Maneja firma y verificación de datos EIP-712 para permisos de mint
 */
export class EthersSignatureService implements SignatureService {
  private readonly wallet: Wallet;

  /**
   * Crea una nueva instancia del servicio de firma con ethers
   * @param privateKey - Clave privada en formato 0x...
   * @throws Error si la clave privada está vacía o es inválida
   */
  constructor(privateKey: string) {
    if (!privateKey || privateKey.trim() === '') {
      throw new Error('La clave privada no puede estar vacía');
    }

    try {
      this.wallet = new Wallet(privateKey);
      logger.debug('EthersSignatureService inicializado correctamente');
    } catch (error) {
      logger.error('Error al crear wallet con ethers');
      throw new Error('Clave privada inválida para ethers');
    }
  }

  /**
   * Obtiene la dirección del signer actual
   * @returns Promise con la dirección Ethereum del signer
   */
  async getAddress(): Promise<string> {
    return await this.wallet.getAddress();
  }

  /**
   * Firma datos tipados EIP-712 para permisos de mint
   * @param td - Estructura TypedData a firmar
   * @returns Promise con la firma como string hexadecimal
   * @throws Error si el primaryType no es 'MintPermission' o la firma falla
   */
  async signTypedData(td: TypedData<MintPermission>): Promise<string> {
    // Validar que sea el tipo correcto
    if (td.primaryType !== 'MintPermission') {
      throw new Error(`primaryType debe ser 'MintPermission', recibido: '${td.primaryType}'`);
    }

    try {
      // Casting controlado: ethers requiere any para types debido a su tipado interno
      const signature = await this.wallet.signTypedData(
        td.domain,
        td.types as any, // Necesario para compatibilidad con ethers v6
        td.message
      );
      
      logger.debug('Firma EIP-712 generada exitosamente');
      return signature;
    } catch (error) {
      logger.error('Error al firmar datos tipados');
      throw new Error('sign_typed_data_failed', { cause: error });
    }
  }

  /**
   * Verifica una firma EIP-712 contra el signer esperado
   * @param td - Datos tipados originales que fueron firmados
   * @param signature - Firma a verificar
   * @param expectedSigner - Dirección esperada del firmante
   * @returns Promise con true si la firma es válida
   * @throws Error si la verificación falla por error del proceso
   */
  async verifyTypedDataSignature(
    td: TypedData<MintPermission>,
    signature: string,
    expectedSigner: string
  ): Promise<boolean> {
    // Validar que sea el tipo correcto
    if (td.primaryType !== 'MintPermission') {
      throw new Error(`primaryType debe ser 'MintPermission', recibido: '${td.primaryType}'`);
    }

    try {
      // Casting controlado: ethers requiere any para types
      const recoveredAddress = verifyTypedData(
        td.domain,
        td.types as any, // Necesario para compatibilidad con ethers v6
        td.message,
        signature
      );

      // Comparación case-insensitive
      const isValid = recoveredAddress.toLowerCase() === expectedSigner.toLowerCase();
      
      logger.debug({ isValid }, 'Verificación de firma EIP-712 completada');
      return isValid;
    } catch (error) {
      logger.error('Error al verificar firma tipada');
      throw new Error('verify_typed_data_failed', { cause: error });
    }
  }
}