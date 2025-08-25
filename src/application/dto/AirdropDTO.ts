import { Result, ok, err } from '../../domain/Result.js';
import { Guards } from '../../domain/Guards.js';
import type { AirdropItem } from '../../ports/QueueService.js';

/**
 * Input para airdrop masivo
 */
export interface AirdropInput {
  items: AirdropItem[];
}

/**
 * Output de airdrop encolado
 */
export interface AirdropOutput {
  jobId: string;
  accepted: number;
  duplicates?: number;
}

/**
 * Deduplica items por combinación (wallet, qty)
 * 
 * @param items - Array de items a deduplicar
 * @returns Objeto con items únicos y contador de duplicados
 * 
 * @example
 * ```typescript
 * const items = [
 *   { wallet: "0xabc", qty: 1 },
 *   { wallet: "0xdef", qty: 2 },
 *   { wallet: "0xabc", qty: 1 }, // Duplicado
 * ];
 * 
 * const result = dedupeItems(items);
 * // result.unique.length === 2
 * // result.duplicates === 1
 * ```
 */
export function dedupeItems(items: AirdropItem[]): { unique: AirdropItem[]; duplicates: number } {
  const seen = new Set<string>();
  const unique: AirdropItem[] = [];
  let duplicates = 0;
  
  for (const item of items) {
    const key = `${item.wallet.toLowerCase()}:${item.qty}`;
    
    if (seen.has(key)) {
      duplicates++;
    } else {
      seen.add(key);
      unique.push(item);
    }
  }
  
  return { unique, duplicates };
}

/**
 * Parsea y valida input para airdrop
 * 
 * @param input - Input crudo a validar
 * @param limits - Límites opcionales
 * @returns Result con input parseado o mensaje de error
 * 
 * @remarks
 * Reglas de validación:
 * - items: array no vacío de AirdropItem
 * - Cada item debe tener wallet (dirección EVM válida) y qty (entero ≥1 y ≤ maxQtyPerWallet)
 * - Límite de tamaño total: maxBatch (default 1000)
 * - Se filtran duplicados automáticamente
 * - Error si después de deduplicar no quedan items
 * 
 * @example
 * ```typescript
 * // Válido
 * parseAirdropInput({
 *   items: [
 *     { wallet: "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87", qty: 1 },
 *     { wallet: "0x8ba1f109551bD432803012645Hac136c", qty: 3 }
 *   ]
 * })
 * 
 * // Inválido - excede límite de batch
 * parseAirdropInput({ items: new Array(1001).fill({ wallet: "0x...", qty: 1 }) })
 * 
 * // Inválido - solo duplicados
 * parseAirdropInput({
 *   items: [
 *     { wallet: "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87", qty: 1 },
 *     { wallet: "0x742d35Cc6634C0532925a3b8D4C9db96590c6C87", qty: 1 }
 *   ]
 * })
 * ```
 */
export function parseAirdropInput(
  input: unknown,
  limits?: { maxBatch?: number; maxQtyPerWallet?: number }
): Result<AirdropInput, string> {
  if (!input || typeof input !== 'object') {
    return err('Input debe ser un objeto');
  }
  
  const obj = input as Record<string, unknown>;
  const maxBatch = limits?.maxBatch ?? 1000;
  const maxQtyPerWallet = limits?.maxQtyPerWallet ?? 20;
  
  // Validar items
  if (!Array.isArray(obj.items)) {
    return err('items debe ser un array');
  }
  
  if (obj.items.length === 0) {
    return err('items no puede estar vacío');
  }
  
  if (obj.items.length > maxBatch) {
    return err(`items no puede exceder ${maxBatch} elementos`);
  }
  
  // Validar cada item
  const validatedItems: AirdropItem[] = [];
  
  for (let i = 0; i < obj.items.length; i++) {
    const item = obj.items[i];
    
    if (!item || typeof item !== 'object') {
      return err(`items[${i}] debe ser un objeto`);
    }
    
    const itemObj = item as Record<string, unknown>;
    
    // Validar wallet
    if (typeof itemObj.wallet !== 'string') {
      return err(`items[${i}].wallet debe ser string`);
    }
    
    const wallet = itemObj.wallet.trim();
    if (!Guards.isEthAddress(wallet)) {
      return err(`items[${i}].wallet debe ser una dirección Ethereum válida`);
    }
    
    // Validar qty
    if (typeof itemObj.qty !== 'number') {
      return err(`items[${i}].qty debe ser number`);
    }
    
    if (!Number.isInteger(itemObj.qty)) {
      return err(`items[${i}].qty debe ser un entero`);
    }
    
    if (itemObj.qty < 1) {
      return err(`items[${i}].qty debe ser al menos 1`);
    }
    
    if (itemObj.qty > maxQtyPerWallet) {
      return err(`items[${i}].qty no puede exceder ${maxQtyPerWallet}`);
    }
    
    validatedItems.push({
      wallet,
      qty: itemObj.qty
    });
  }
  
  // Deduplicar items
  const { unique, duplicates } = dedupeItems(validatedItems);
  
  // Error si solo había duplicados
  if (unique.length === 0) {
    return err('Todos los items son duplicados, no hay elementos únicos para procesar');
  }
  
  return ok({
    items: unique
  });
}