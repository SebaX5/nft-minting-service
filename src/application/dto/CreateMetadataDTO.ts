import { Result, ok, err } from '../../domain/Result.js';
import { Guards } from '../../domain/Guards.js';

/**
 * Input para crear metadata de NFT
 */
export interface CreateMetadataInput {
  name: string;
  description?: string;
  image: { cid?: string; url?: string };
  attributes?: Array<{ trait_type: string; value: string | number | boolean }>;
}

/**
 * Output de creación de metadata
 */
export interface CreateMetadataOutput {
  metadataCid: string;
  assetId: string;
}

/**
 * Valida que el objeto image tenga exactamente uno de cid o url
 * 
 * @param img - Objeto a validar
 * @returns true si es válido, false en caso contrario
 * 
 * @example
 * ```typescript
 * isValidImageUnion({ cid: "QmXxx" }) // true
 * isValidImageUnion({ url: "https://example.com/img.png" }) // true
 * isValidImageUnion({ cid: "QmXxx", url: "https://example.com" }) // false
 * isValidImageUnion({}) // false
 * ```
 */
export function isValidImageUnion(img: unknown): img is { cid?: string; url?: string } {
  if (!img || typeof img !== 'object') return false;
  
  const obj = img as Record<string, unknown>;
  const hasCid = typeof obj.cid === 'string' && obj.cid.trim().length > 0;
  const hasUrl = typeof obj.url === 'string' && obj.url.trim().length > 0;
  
  // Exactamente uno debe estar presente
  return (hasCid && !hasUrl) || (!hasCid && hasUrl);
}

/**
 * Sanitiza y valida array de atributos/traits
 * 
 * @param attrs - Array de atributos a sanitizar
 * @returns Result con array sanitizado o error
 * 
 * @example
 * ```typescript
 * // Válido
 * sanitizeTraits([{ trait_type: "Color", value: "Red" }])
 * 
 * // Inválido - trait_type vacío
 * sanitizeTraits([{ trait_type: "", value: "Red" }])
 * ```
 */
export function sanitizeTraits(
  attrs?: unknown
): Result<Array<{ trait_type: string; value: string | number | boolean }> | undefined, string> {
  if (attrs === undefined || attrs === null) {
    return ok(undefined);
  }
  
  if (!Array.isArray(attrs)) {
    return err('attributes debe ser un array');
  }
  
  const sanitized: Array<{ trait_type: string; value: string | number | boolean }> = [];
  
  for (let i = 0; i < attrs.length; i++) {
    const attr = attrs[i];
    
    if (!attr || typeof attr !== 'object') {
      return err(`attributes[${i}] debe ser un objeto`);
    }
    
    const obj = attr as Record<string, unknown>;
    
    // Validar trait_type
    if (typeof obj.trait_type !== 'string') {
      return err(`attributes[${i}].trait_type debe ser string`);
    }
    
    const traitType = obj.trait_type.trim();
    if (traitType.length === 0) {
      return err(`attributes[${i}].trait_type no puede estar vacío`);
    }
    
    // Validar value
    const { value } = obj;
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
      return err(`attributes[${i}].value debe ser string, number o boolean`);
    }
    
    // Normalizar string values
    const normalizedValue = typeof value === 'string' ? value.trim() : value;
    if (typeof normalizedValue === 'string' && normalizedValue.length === 0) {
      return err(`attributes[${i}].value string no puede estar vacío`);
    }
    
    sanitized.push({
      trait_type: traitType,
      value: normalizedValue
    });
  }
  
  return ok(sanitized);
}

/**
 * Parsea y valida input para crear metadata
 * 
 * @param input - Input crudo a validar
 * @returns Result con input parseado o mensaje de error
 * 
 * @remarks
 * Reglas de validación:
 * - name: string no vacío después de trim
 * - description: string opcional, se hace trim si existe
 * - image: debe tener exactamente uno de cid o url
 * - cid: debe parecer un CID válido (isCidLike)
 * - url: string no vacía después de trim
 * - attributes: array opcional de traits válidos
 * 
 * @example
 * ```typescript
 * // Válido con CID
 * parseCreateMetadataInput({
 *   name: "Mi NFT",
 *   image: { cid: "QmXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxX" }
 * })
 * 
 * // Válido con URL
 * parseCreateMetadataInput({
 *   name: "Mi NFT",
 *   image: { url: "https://example.com/image.png" }
 * })
 * 
 * // Inválido - ambos cid y url
 * parseCreateMetadataInput({
 *   name: "Mi NFT",
 *   image: { cid: "QmXxx", url: "https://example.com" }
 * })
 * ```
 */
export function parseCreateMetadataInput(input: unknown): Result<CreateMetadataInput, string> {
  if (!input || typeof input !== 'object') {
    return err('Input debe ser un objeto');
  }
  
  const obj = input as Record<string, unknown>;
  
  // Validar name
  if (typeof obj.name !== 'string') {
    return err('name debe ser string');
  }
  
  const name = obj.name.trim();
  if (name.length === 0) {
    return err('name no puede estar vacío');
  }
  
  // Validar description (opcional)
  let description: string | undefined;
  if (obj.description !== undefined) {
    if (typeof obj.description !== 'string') {
      return err('description debe ser string');
    }
    description = obj.description.trim();
    if (description.length === 0) {
      description = undefined; // Convertir string vacío a undefined
    }
  }
  
  // Validar image
  if (!isValidImageUnion(obj.image)) {
    return err('image debe tener exactamente uno de cid o url');
  }
  
  const image = obj.image;
  
  // Validar cid si está presente
  if (image.cid) {
    const cidTrimmed = image.cid.trim();
    if (cidTrimmed.length === 0) {
      return err('cid no puede estar vacío');
    }
    if (!Guards.isCidLike(cidTrimmed)) {
      return err('cid debe tener formato válido');
    }
    image.cid = cidTrimmed;
  }
  
  // Validar url si está presente
  if (image.url) {
    const urlTrimmed = image.url.trim();
    if (urlTrimmed.length === 0) {
      return err('url no puede estar vacía');
    }
    image.url = urlTrimmed;
  }
  
  // Validar attributes (opcional)
  const attributesResult = sanitizeTraits(obj.attributes);
  if (!attributesResult.success) {
    return err(attributesResult.error);
  }
  
  return ok({
    name,
    description,
    image,
    attributes: attributesResult.data
  });
}