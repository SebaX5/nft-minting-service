import { Result, ok, err } from '../../domain/Result.js';
import type { UseCaseWithCtx } from '../ApplicationTypes.js';
import type { AppContext } from '../index.js';
import type { PrepareMintInput, PrepareMintOutput } from '../dto/PrepareMintDTO.js';
import { parsePrepareMintInput } from '../dto/PrepareMintDTO.js';
import { MintRequest } from '../../domain/entities/MintRequest.js';
import { Nonce } from '../../domain/entities/Nonce.js';
import { MerkleProof } from '../../domain/value-objects/MerkleProof.js';
import { 
  buildDomain, 
  buildMintPermission, 
  buildTypedData,
  validateExpiry,
  validateQty 
} from '../../domain/policies/Eip712Policy.js';
import { normalizeTtl, nextExpiry } from '../../domain/policies/NoncePolicy.js';
import { 
  validateProofShape, 
  canMintWithAllowlist, 
  normalizeWalletForLeaf 
} from '../../domain/policies/AllowlistPolicy.js';

/**
 * Caso de uso para preparar lazy mint con EIP-712
 * 
 * Flujo:
 * 1. Validar input con DTO
 * 2. Calcular TTL y expiración
 * 3. Validar allowlist si hay proof
 * 4. Generar y persistir nonce
 * 5. Construir EIP-712 typed data
 * 6. Firmar typed data
 * 7. Persistir MintRequest
 * 8. Retornar datos de firma
 * 
 * @remarks
 * - Maneja allowlist con Merkle proofs
 * - Genera nonces únicos con TTL
 * - Construye y firma EIP-712 typed data
 * - No verifica on-chain, solo prepara la firma
 */
export class PrepareLazyMintUseCase implements UseCaseWithCtx<AppContext, PrepareMintInput, PrepareMintOutput> {
  /**
   * Ejecuta el caso de uso de preparación de lazy mint
   * 
   * @param ctx - Contexto de aplicación con dependencias
   * @param input - Datos de entrada para preparar mint
   * @returns Promise con Result conteniendo datos EIP-712 firmados o error
   */
  async execute(
    ctx: AppContext,
    input: PrepareMintInput
  ): Promise<Result<PrepareMintOutput, string>> {
    // 1. Validar input con DTO
    const validationResult = parsePrepareMintInput(input);
    if (!validationResult.ok) {
      return err(`Validación de entrada falló: ${validationResult.error}`);
    }

    const validInput = validationResult.value;

    try {
      // 2. Calcular TTL y expiración
      const ttlResult = normalizeTtl(validInput.expiresInSec);
      if (!ttlResult.ok) {
        return err(`TTL inválido: ${ttlResult.error}`);
      }

      const ttlSec = ttlResult.value;
      const nowSec = ctx.container.clock.nowUnix();
      const expiresAtSec = nowSec + ttlSec;

      // 3. Validar allowlist si hay proof
      let hasValidProof = false;
      if (validInput.proof && validInput.proof.length > 0) {
        // Crear MerkleProof value object
        const proofResult = MerkleProof.create({
          root: await ctx.container.allowlist.getRoot(),
          proof: validInput.proof,
          leaf: undefined // Se calculará en el servicio
        });

        if (!proofResult.ok) {
          return err(`Proof Merkle inválido: ${proofResult.error}`);
        }

        // Validar estructura del proof
        const shapeValidation = validateProofShape(proofResult.value);
        if (!shapeValidation.ok) {
          return err(`Estructura de proof inválida: ${shapeValidation.error}`);
        }

        // Normalizar wallet para leaf
        const walletNormalization = normalizeWalletForLeaf(validInput.wallet);
        if (!walletNormalization.ok) {
          return err(`Wallet inválida para allowlist: ${walletNormalization.error}`);
        }

        // Verificar proof con el servicio
        hasValidProof = await ctx.container.allowlist.validate(
          walletNormalization.value,
          proofResult.value
        );
      }

      // Aplicar política de allowlist
      const allowlistResult = canMintWithAllowlist({ hasValidProof });
      if (!allowlistResult.ok) {
        return err(`Allowlist: ${allowlistResult.error}`);
      }

      // 4. Generar y persistir nonce
      const nonceResult = Nonce.generate({
        wallet: validInput.wallet,
        purpose: 'mint',
        ttlSec
      });

      if (!nonceResult.ok) {
        return err(`Error generando nonce: ${nonceResult.error}`);
      }

      const nonce = nonceResult.value;
      
      try {
        await ctx.container.nonceRepo.save(nonce);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
        if (errorMessage.includes('conflict') || errorMessage.includes('duplicate')) {
          return err('Conflicto de nonce: ya existe un nonce activo para esta wallet');
        }
        return err(`Error persistiendo nonce: ${errorMessage}`);
      }

      // 5. Construir EIP-712 typed data
      const domain = buildDomain(
        Number(process.env.CHAIN_ID || '1'),
        process.env.VERIFYING_CONTRACT || ''
      );

      if (!domain.ok) {
        return err(`Error construyendo dominio EIP-712: ${domain.error}`);
      }

      // Validar qty y expiry
      const qtyValidation = validateQty(validInput.qty);
      if (!qtyValidation.ok) {
        return err(`Cantidad inválida: ${qtyValidation.error}`);
      }

      const expiryValidation = validateExpiry(expiresAtSec);
      if (!expiryValidation.ok) {
        return err(`Expiración inválida: ${expiryValidation.error}`);
      }

      const permissionResult = buildMintPermission({
        minter: validInput.wallet,
        qty: validInput.qty,
        nonce: nonce.nonce,
        expiresAt: expiresAtSec,
        priceWei: validInput.priceWei
      });

      if (!permissionResult.ok) {
        return err(`Error construyendo permiso: ${permissionResult.error}`);
      }

      const typedData = buildTypedData(domain.value, permissionResult.value);

      // 6. Firmar typed data
      const signature = await ctx.container.signer.signTypedData(typedData);

      // 7. Persistir MintRequest
      const mintRequestResult = MintRequest.create({
        wallet: validInput.wallet,
        qty: validInput.qty,
        proof: validInput.proof || [],
        signature,
        nonce: nonce.nonce,
        expiresAt: new Date(expiresAtSec * 1000),
        status: 'prepared'
      });

      if (!mintRequestResult.ok) {
        return err(`Error creando MintRequest: ${mintRequestResult.error}`);
      }

      await ctx.container.mintRequestRepo.save(mintRequestResult.value);

      // 8. Retornar datos de firma
      return ok({
        signature,
        nonce: nonce.nonce,
        expiresAt: expiresAtSec,
        domain: domain.value,
        types: typedData.types,
        value: permissionResult.value
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      return err(`Error en preparación de mint: ${errorMessage}`);
    }
  }
}