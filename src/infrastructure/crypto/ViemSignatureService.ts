import type { SignatureService } from '../../ports/SignatureService.js';
import type {
  Eip712Domain,
  MintPermission,
  TypedData
} from '../../domain/policies/Eip712Policy.js';
import { createLogger } from '../../config/logger.js';
import { privateKeyToAccount } from 'viem/accounts';
import { verifyTypedData, type Hex } from 'viem';

const logger = createLogger('crypto:viem');

/**
 * Implementación de SignatureService usando viem
 * Maneja firma y verificación de datos EIP-712 para permisos de mint
 */
export class ViemSignatureService implements SignatureService {
  private readonly account: ReturnType<typeof privateKeyToAccount>;

  /**
   * Crea una nueva instancia del servicio de firma con viem
   * @param privateKey - Clave privada en formato 0x...
   * @throws Error si la clave privada no tiene prefijo 0x o es inválida
   */
  constructor(privateKey: string) {
    if (!privateKey || privateKey.trim() === '') {
      throw new Error('La clave privada no puede estar vacía');
    }

    if (!privateKey.startsWith('0x')) {
      throw new Error('La clave privada debe tener prefijo 0x para viem');
    }

    try {
      this.account = privateKeyToAccount(privateKey as Hex);
      logger.debug('ViemSignatureService inicializado correctamente');
    } catch (error) {
      logger.error('Error al crear account con viem');
      throw new Error('Clave privada inválida para viem');
    }
  }

  /**
   * Obtiene la dirección del signer actual
   * @returns Promise con la dirección Ethereum del signer
   */
  async getAddress(): Promise<string> {
    return this.account.address;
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
      // Casting controlado: viem requiere any para types debido a limitaciones de tipado
      const signature = await this.account.signTypedData({
        domain: td.domain,
        types: td.types as any, // Necesario para compatibilidad con viem
        primaryType: td.primaryType as any, // Necesario para compatibilidad con viem
        message: td.message
      });
      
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
      // Casting controlado: viem requiere any para types
      const isValid = await verifyTypedData({
        address: expectedSigner as Hex,
        domain: td.domain,
        types: td.types as any, // Necesario para compatibilidad con viem
        primaryType: td.primaryType as any, // Necesario para compatibilidad con viem
        message: td.message,
        signature: signature as Hex
      });
      
      logger.debug({ isValid }, 'Verificación de firma EIP-712 completada');
      return isValid;
    } catch (error) {
      logger.error('Error al verificar firma tipada');
      throw new Error('verify_typed_data_failed', { cause: error });
    }
  }
}