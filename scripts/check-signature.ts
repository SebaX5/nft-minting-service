#!/usr/bin/env tsx
/**
 * Check EIP-712 Signature Script
 * 
 * Verifica una firma EIP-712 generada por el servicio de minting.
 * Útil para debugging y validación de firmas antes de enviar transacciones.
 * 
 * Ejemplos de uso:
 *   tsx scripts/check-signature.ts --td typed-data.json --sig 0x1234... --signer 0xabcd...
 *   tsx scripts/check-signature.ts --td mint-permission.json --sig 0x5678... --lib viem
 *   tsx scripts/check-signature.ts --td data.json --sig 0x9abc...
 */

import * as fs from 'fs';
import * as path from 'path';
import { EthersSignatureService } from '../src/infrastructure/crypto/EthersSignatureService';
import { ViemSignatureService } from '../src/infrastructure/crypto/ViemSignatureService';
import { env } from '../src/config/env';

interface CheckSignatureArgs {
  td: string;
  sig: string;
  signer?: string;
  lib: 'ethers' | 'viem';
  help: boolean;
}

interface TypedData {
  domain: {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: string;
  };
  types: Record<string, Array<{ name: string; type: string }>>;
  primaryType: string;
  message: Record<string, any>;
}

function parseArgs(): CheckSignatureArgs {
  const args = process.argv.slice(2);
  const result: CheckSignatureArgs = {
    td: '',
    sig: '',
    lib: 'ethers',
    help: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--help':
      case '-h':
        result.help = true;
        break;
      case '--td':
        result.td = args[++i];
        break;
      case '--sig':
        result.sig = args[++i];
        break;
      case '--signer':
        result.signer = args[++i];
        break;
      case '--lib':
        const lib = args[++i];
        if (lib !== 'ethers' && lib !== 'viem') {
          console.error('Error: --lib must be either "ethers" or "viem"');
          process.exit(1);
        }
        result.lib = lib;
        break;
      default:
        console.error(`Error: Unknown argument ${arg}`);
        process.exit(1);
    }
  }

  return result;
}

function showHelp(): void {
  console.log(`
Check EIP-712 Signature Script

Usage: tsx scripts/check-signature.ts --td <path> --sig <hex> [options]

Required:
  --td <path>          Path to JSON file with Typed Data
  --sig <hex>          Signature to verify (0x...)

Options:
  --signer <address>   Expected signer address (auto-derived from env if not provided)
  --lib <ethers|viem>  Library to use for verification (default: ethers)
  --help, -h           Show this help

Examples:
  tsx scripts/check-signature.ts --td typed-data.json --sig 0x1234... --signer 0xabcd...
  tsx scripts/check-signature.ts --td mint-permission.json --sig 0x5678... --lib viem
  tsx scripts/check-signature.ts --td data.json --sig 0x9abc...
`);
}

function loadTypedData(filePath: string): TypedData {
  const resolvedPath = path.resolve(filePath);
  
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`File not found: ${resolvedPath}`);
  }

  try {
    const content = fs.readFileSync(resolvedPath, 'utf-8');
    const data = JSON.parse(content);
    
    // Validate structure
    if (!data.domain || !data.types || !data.primaryType || !data.message) {
      throw new Error('Invalid typed data structure: missing required fields (domain, types, primaryType, message)');
    }
    
    if (data.primaryType !== 'MintPermission') {
      console.warn(`⚠️  Warning: primaryType is "${data.primaryType}", expected "MintPermission"`);
    }
    
    return data as TypedData;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Invalid JSON format in typed data file');
    }
    throw error;
  }
}

function validateSignature(signature: string): string {
  if (!signature.startsWith('0x')) {
    throw new Error('Signature must start with 0x');
  }
  
  if (signature.length !== 132) { // 0x + 130 hex chars (65 bytes)
    throw new Error(`Invalid signature length: expected 132 characters, got ${signature.length}`);
  }
  
  return signature;
}

function deriveSignerFromEnv(lib: 'ethers' | 'viem'): string {
  const privateKey = env.SIGNER_PRIVATE_KEY;
  if (!privateKey) {
    throw new Error('SIGNER_PRIVATE_KEY not found in environment and no --signer provided');
  }
  
  try {
    if (lib === 'ethers') {
      const ethers = require('ethers');
      const wallet = new ethers.Wallet(privateKey);
      return wallet.address;
    } else {
      const { privateKeyToAccount } = require('viem/accounts');
      const account = privateKeyToAccount(privateKey as `0x${string}`);
      return account.address;
    }
  } catch (error) {
    throw new Error(`Failed to derive signer address: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

function truncateHex(hex: string, length: number = 8): string {
  if (hex.length <= length + 2) return hex; // +2 for 0x
  return `${hex.slice(0, length + 2)}...${hex.slice(-length)}`;
}

function formatTypedDataSummary(typedData: TypedData): void {
  console.log('\n📋 Typed Data Summary:');
  console.log(`  Primary Type: ${typedData.primaryType}`);
  console.log(`  Chain ID: ${typedData.domain.chainId}`);
  console.log(`  Verifying Contract: ${truncateHex(typedData.domain.verifyingContract)}`);
  
  if (typedData.message.minter) {
    console.log(`  Minter: ${truncateHex(typedData.message.minter)}`);
  }
  if (typedData.message.qty) {
    console.log(`  Quantity: ${typedData.message.qty}`);
  }
  if (typedData.message.expiresAt) {
    const expiresAt = new Date(typedData.message.expiresAt * 1000);
    console.log(`  Expires At: ${expiresAt.toISOString()}`);
  }
}

async function main(): Promise<void> {
  const args = parseArgs();

  if (args.help) {
    showHelp();
    process.exit(0);
  }

  if (!args.td || !args.sig) {
    console.error('Error: --td and --sig parameters are required');
    showHelp();
    process.exit(1);
  }

  try {
    // Load and validate inputs
    console.log(`📂 Loading typed data from: ${args.td}`);
    const typedData = loadTypedData(args.td);
    
    console.log(`🔍 Validating signature: ${truncateHex(args.sig)}`);
    const signature = validateSignature(args.sig);
    
    // Determine signer
    const signer = args.signer || deriveSignerFromEnv(args.lib);
    console.log(`👤 Expected signer: ${truncateHex(signer)}`);
    console.log(`🔧 Using library: ${args.lib}`);
    
    // Display typed data summary
    formatTypedDataSummary(typedData);
    
    // Verify signature
    console.log('\n🔐 Verifying signature...');
    
    let isValid: boolean;
    
    if (args.lib === 'ethers') {
      const service = new EthersSignatureService(env.SIGNER_PRIVATE_KEY!);
      const result = await service.verifyTypedDataSignature(typedData, signature, signer);
      if (result.isFailure) {
        throw new Error(`Verification failed: ${result.error}`);
      }
      isValid = result.getValue();
    } else {
      const service = new ViemSignatureService(env.SIGNER_PRIVATE_KEY!);
      const result = await service.verifyTypedDataSignature(typedData, signature, signer);
      if (result.isFailure) {
        throw new Error(`Verification failed: ${result.error}`);
      }
      isValid = result.getValue();
    }
    
    // Display result
    console.log('\n' + '='.repeat(50));
    if (isValid) {
      console.log('✅ SIGNATURE VALID');
      console.log('The signature is authentic and matches the expected signer.');
      process.exit(0);
    } else {
      console.log('❌ SIGNATURE INVALID');
      console.log('The signature does not match the expected signer or typed data.');
      process.exit(1);
    }
    
  } catch (error) {
    console.error(`\n❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    
    // Provide helpful error codes
    const errorMessage = error instanceof Error ? error.message.toLowerCase() : '';
    if (errorMessage.includes('json')) {
      console.error('Error code: bad_typed_data');
    } else if (errorMessage.includes('signature')) {
      console.error('Error code: missing_signature');
    } else if (errorMessage.includes('signer')) {
      console.error('Error code: mismatch_signer');
    }
    
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}