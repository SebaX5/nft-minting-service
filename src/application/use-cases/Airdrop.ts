import { Result, ok, err } from '../../domain/Result.js';
import { Guards } from '../../domain/Guards.js';
import type { UseCaseWithCtx } from '../ApplicationTypes.js';
import type { AppContext } from '../index.js';
import type { AirdropInput, AirdropOutput } from '../dto/AirdropDTO.js';
import { parseAirdropInput, dedupeItems } from '../dto/AirdropDTO.js';

/**
 * Input extendido para Airdrop con clave de idempotencia opcional
 */
export interface AirdropInputWithIdempotency extends AirdropInput {
  idempotencyKey?: string;
}

/**
 * Caso de uso para ejecutar airdrop por lotes con idempotencia
 * 
 * Flujo:
 * 1. Validar input con DTO
 * 2. Deduplicar items
 * 3. Manejar idempotencia si se proporciona clave
 * 4. Encolar airdrop
 * 5. Guardar resultado en store de idempotencia
 * 6. Retornar jobId, accepted y duplicates
 * 
 * @remarks
 * - Soporta idempotencia opcional con TTL de 1 hora
 * - Deduplica items por wallet
 * - Encola jobs de airdrop para procesamiento asíncrono
 * - Maneja límites de lote y cantidad por wallet
 */
export class AirdropUseCase implements UseCaseWithCtx<AppContext, AirdropInputWithIdempotency, AirdropOutput> {
  /**
   * Ejecuta el caso de uso de airdrop
   * 
   * @param ctx - Contexto de aplicación con dependencias
   * @param input - Datos de entrada para airdrop con clave de idempotencia opcional
   * @returns Promise con Result conteniendo jobId, accepted y duplicates o error
   */
  async execute(
    ctx: AppContext,
    input: AirdropInputWithIdempotency
  ): Promise<Result<AirdropOutput, string>> {
    // 1. Validar input con DTO
    const validationResult = parseAirdropInput(input);
    if (!validationResult.ok) {
      return err(`Validación de entrada falló: ${validationResult.error}`);
    }

    const validInput = validationResult.value;

    // 2. Deduplicar items
    const dedupeResult = dedupeItems(validInput.items);
    const { unique, duplicates } = dedupeResult;

    if (unique.length === 0) {
      return err('No hay items únicos para procesar después de la deduplicación');
    }

    try {
      // 3. Manejar idempotencia si se proporciona clave
      if (input.idempotencyKey && Guards.nonEmptyString(input.idempotencyKey)) {
        const idempotencyTtlSec = 3600; // 1 hora
        const idempotencyValue = { items: unique };
        
        const idempotencyResult = await ctx.container.idempotency.putIfAbsent(
          input.idempotencyKey,
          idempotencyValue,
          idempotencyTtlSec
        );

        // Si ya existía, verificar que tenga forma de AirdropOutput
        if (!idempotencyResult.created) {
          const existingValue = idempotencyResult.value;
          
          // Verificar si el valor existente tiene la estructura esperada
          if (
            existingValue &&
            typeof existingValue === 'object' &&
            'jobId' in existingValue &&
            'accepted' in existingValue
          ) {
            // Retornar el resultado existente
            return ok(existingValue as AirdropOutput);
          }
          
          // Si no tiene la estructura correcta, continuar con nueva ejecución
        }
      }

      // 4. Encolar airdrop
      const queueResult = await ctx.container.queue.enqueueAirdrop(unique);

      if (!queueResult.success) {
        return err(`Error encolando airdrop: ${queueResult.error || 'Error desconocido'}`);
      }

      // 5. Preparar respuesta
      const response: AirdropOutput = {
        jobId: queueResult.jobId,
        accepted: queueResult.accepted,
        ...(duplicates.length > 0 && { duplicates })
      };

      // 6. Guardar resultado en store de idempotencia si se proporcionó clave y fue creado
      if (input.idempotencyKey && Guards.nonEmptyString(input.idempotencyKey)) {
        try {
          const idempotencyTtlSec = 3600; // 1 hora
          await ctx.container.idempotency.putIfAbsent(
            input.idempotencyKey,
            response,
            idempotencyTtlSec
          );
        } catch (idempotencyError) {
          // Log del error pero no fallar la operación principal
          console.warn('Error guardando resultado en idempotency store:', idempotencyError);
        }
      }

      return ok(response);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      return err(`Error en ejecución de airdrop: ${errorMessage}`);
    }
  }
}