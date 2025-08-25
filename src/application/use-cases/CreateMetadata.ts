import { Result, ok, err } from '../../domain/Result.js';
import { Guards } from '../../domain/Guards.js';
import type { UseCaseWithCtx } from '../ApplicationTypes.js';
import type { AppContext } from '../index.js';
import type { CreateMetadataInput, CreateMetadataOutput } from '../dto/CreateMetadataDTO.js';
import { parseCreateMetadataInput } from '../dto/CreateMetadataDTO.js';
import { Asset } from '../../domain/entities/Asset.js';
import { Cid } from '../../domain/value-objects/Cid.js';

/**
 * Caso de uso para crear metadata NFT y subirla a IPFS
 * 
 * Flujo:
 * 1. Validar input con DTO
 * 2. Verificar que image.cid esté presente (política interna)
 * 3. Construir objeto metadata JSON
 * 4. Subir metadata a IPFS
 * 5. Crear y persistir Asset si hay imageCid
 * 6. Retornar metadataCid y assetId
 * 
 * @remarks
 * - Solo crea Asset cuando image.cid está presente
 * - No descarga URLs ni archivos externos
 * - Maneja errores de validación, CID inválido y fallo de entidad
 */
export class CreateMetadataUseCase implements UseCaseWithCtx<AppContext, CreateMetadataInput, CreateMetadataOutput> {
  /**
   * Ejecuta el caso de uso de creación de metadata
   * 
   * @param ctx - Contexto de aplicación con dependencias
   * @param input - Datos de entrada para crear metadata
   * @returns Promise con Result conteniendo metadataCid y assetId o error
   */
  async execute(
    ctx: AppContext,
    input: CreateMetadataInput
  ): Promise<Result<CreateMetadataOutput, string>> {
    // 1. Validar input con DTO
    const validationResult = parseCreateMetadataInput(input);
    if (!validationResult.ok) {
      return err(`Validación de entrada falló: ${validationResult.error}`);
    }

    const validInput = validationResult.value;

    // 2. Política interna: solo crear Asset cuando image.cid esté presente
    if (!('cid' in validInput.image)) {
      return err('Primero sube la imagen a IPFS y pasa su CID. URLs externas no están permitidas.');
    }

    const imageCid = validInput.image.cid;

    // Validar que el CID de imagen sea válido
    const cidValidation = Cid.create(imageCid);
    if (!cidValidation.ok) {
      return err(`CID de imagen inválido: ${cidValidation.error}`);
    }

    // 3. Construir objeto metadata JSON
    const metadata = {
      name: validInput.name,
      description: validInput.description,
      image: `ipfs://${imageCid}`,
      attributes: validInput.attributes || []
    };

    try {
      // 4. Subir metadata a IPFS
      const metadataCid = await ctx.container.ipfs.addJson(metadata);

      // Validar que el CID de metadata sea válido
      const metadataCidValidation = Cid.create(metadataCid);
      if (!metadataCidValidation.ok) {
        return err(`CID de metadata inválido recibido de IPFS: ${metadataCidValidation.error}`);
      }

      // 5. Crear y persistir Asset
      const assetResult = Asset.create({
        name: validInput.name,
        imageCid: imageCid,
        traits: validInput.attributes || [],
        metadataCid: metadataCid
      });

      if (!assetResult.ok) {
        return err(`Error al crear entidad Asset: ${assetResult.error}`);
      }

      const savedAsset = await ctx.container.assetRepo.save(assetResult.value);

      // 6. Retornar resultado
      return ok({
        metadataCid,
        assetId: savedAsset.id || 'unknown'
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      return err(`Error en operación IPFS o persistencia: ${errorMessage}`);
    }
  }
}