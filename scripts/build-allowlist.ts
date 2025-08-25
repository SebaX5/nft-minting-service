#!/usr/bin/env tsx
/**
 * Build Allowlist Script
 * 
 * Genera/actualiza src/infrastructure/allowlist/allowlist.json a partir de una lista de wallets.
 * Calcula root Merkle y opcionalmente proofs individuales.
 * 
 * Ejemplos de uso:
 *   tsx scripts/build-allowlist.ts --in wallets.csv
 *   tsx scripts/build-allowlist.ts --in wallets.txt --withProofs --out custom-allowlist.json
 *   tsx scripts/build-allowlist.ts --in data.csv --dryRun
 */

import * as fs from 'fs';
import * as path from 'path';
import { WalletAddress } from '../src/domain/value-objects/WalletAddress';
import { deriveLeafLowercaseUtf8, sortPairHex, foldProof } from '../src/infrastructure/utils/merkle';

interface BuildAllowlistArgs {
  in: string;
  out: string;
  withProofs: boolean;
  lowercase: boolean;
  dryRun: boolean;
  help: boolean;
}

function parseArgs(): BuildAllowlistArgs {
  const args = process.argv.slice(2);
  const result: BuildAllowlistArgs = {
    in: '',
    out: 'src/infrastructure/allowlist/allowlist.json',
    withProofs: false,
    lowercase: true,
    dryRun: false,
    help: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--help':
      case '-h':
        result.help = true;
        break;
      case '--in':
        result.in = args[++i];
        break;
      case '--out':
        result.out = args[++i];
        break;
      case '--withProofs':
        result.withProofs = true;
        break;
      case '--lowercase':
        result.lowercase = args[++i]?.toLowerCase() !== 'false';
        break;
      case '--dryRun':
        result.dryRun = true;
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
Build Allowlist Script

Usage: tsx scripts/build-allowlist.ts --in <path> [options]

Required:
  --in <path>          Input file (CSV or TXT)

Options:
  --out <path>         Output file (default: src/infrastructure/allowlist/allowlist.json)
  --withProofs         Generate individual proofs for each address
  --lowercase <bool>   Normalize addresses to lowercase (default: true)
  --dryRun             Show summary without writing file
  --help, -h           Show this help

Examples:
  tsx scripts/build-allowlist.ts --in wallets.csv
  tsx scripts/build-allowlist.ts --in wallets.txt --withProofs
  tsx scripts/build-allowlist.ts --in data.csv --dryRun
`);
}

function readWalletsFromFile(filePath: string): string[] {
  const resolvedPath = path.resolve(filePath);
  
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`File not found: ${resolvedPath}`);
  }

  const content = fs.readFileSync(resolvedPath, 'utf-8');
  const lines = content.split('\n').map(line => line.trim()).filter(line => line.length > 0);

  if (lines.length === 0) {
    throw new Error('Input file is empty');
  }

  // Detect file format
  const firstLine = lines[0];
  const isCSV = firstLine.includes(',') || firstLine.toLowerCase().includes('wallet');

  if (isCSV) {
    // CSV format - look for wallet column or use first column
    const hasHeader = firstLine.toLowerCase().includes('wallet') || firstLine.toLowerCase().includes('address');
    const dataLines = hasHeader ? lines.slice(1) : lines;
    
    return dataLines.map(line => {
      const columns = line.split(',').map(col => col.trim().replace(/"/g, ''));
      if (hasHeader && firstLine.toLowerCase().includes('wallet')) {
        const walletIndex = firstLine.toLowerCase().split(',').findIndex(col => col.trim().includes('wallet'));
        return columns[walletIndex] || columns[0];
      }
      return columns[0]; // First column
    });
  } else {
    // TXT format - one address per line
    return lines;
  }
}

function normalizeAndValidateWallets(rawWallets: string[], lowercase: boolean): { valid: string[], invalid: number, duplicates: number } {
  const seen = new Set<string>();
  const valid: string[] = [];
  let invalid = 0;
  let duplicates = 0;

  for (const raw of rawWallets) {
    try {
      const normalized = WalletAddress.normalize(raw);
      const final = lowercase ? normalized.toLowerCase() : normalized;
      
      if (seen.has(final)) {
        duplicates++;
        continue;
      }
      
      seen.add(final);
      valid.push(final);
    } catch {
      invalid++;
    }
  }

  return { valid, invalid, duplicates };
}

function buildMerkleTree(addresses: string[]): { root: string, proofs?: Record<string, string[]> } {
  if (addresses.length === 0) {
    throw new Error('Cannot build tree with empty addresses');
  }

  // Generate leaves
  const leaves = addresses.map(addr => deriveLeafLowercaseUtf8(addr));
  
  // Build tree levels
  const levels: string[][] = [leaves];
  let currentLevel = leaves;

  while (currentLevel.length > 1) {
    const nextLevel: string[] = [];
    
    for (let i = 0; i < currentLevel.length; i += 2) {
      const left = currentLevel[i];
      const right = i + 1 < currentLevel.length ? currentLevel[i + 1] : left;
      const sorted = sortPairHex(left, right);
      const combined = sorted[0] + sorted[1].slice(2); // Remove 0x from second
      const hash = '0x' + require('crypto').createHash('sha3-256').update(Buffer.from(combined.slice(2), 'hex')).digest('hex');
      nextLevel.push(hash);
    }
    
    levels.push(nextLevel);
    currentLevel = nextLevel;
  }

  const root = currentLevel[0];
  return { root };
}

function buildMerkleTreeWithProofs(addresses: string[]): { root: string, proofs: Record<string, string[]> } {
  if (addresses.length === 0) {
    throw new Error('Cannot build tree with empty addresses');
  }

  const leaves = addresses.map(addr => deriveLeafLowercaseUtf8(addr));
  const proofs: Record<string, string[]> = {};
  
  // Build tree and collect proofs
  const levels: string[][] = [leaves];
  let currentLevel = leaves;

  // Initialize proof arrays
  addresses.forEach((addr, index) => {
    proofs[addr] = [];
  });

  while (currentLevel.length > 1) {
    const nextLevel: string[] = [];
    
    for (let i = 0; i < currentLevel.length; i += 2) {
      const left = currentLevel[i];
      const right = i + 1 < currentLevel.length ? currentLevel[i + 1] : left;
      
      // Add sibling to proofs
      const leftIndex = levels[0].indexOf(left);
      const rightIndex = levels[0].indexOf(right);
      
      if (leftIndex !== -1 && leftIndex < addresses.length) {
        proofs[addresses[leftIndex]].push(right);
      }
      if (rightIndex !== -1 && rightIndex < addresses.length && rightIndex !== leftIndex) {
        proofs[addresses[rightIndex]].push(left);
      }
      
      const sorted = sortPairHex(left, right);
      const combined = sorted[0] + sorted[1].slice(2);
      const hash = '0x' + require('crypto').createHash('sha3-256').update(Buffer.from(combined.slice(2), 'hex')).digest('hex');
      nextLevel.push(hash);
    }
    
    levels.push(nextLevel);
    currentLevel = nextLevel;
  }

  const root = currentLevel[0];
  return { root, proofs };
}

function main(): void {
  const args = parseArgs();

  if (args.help) {
    showHelp();
    process.exit(0);
  }

  if (!args.in) {
    console.error('Error: --in parameter is required');
    showHelp();
    process.exit(1);
  }

  try {
    console.log(`Reading wallets from: ${args.in}`);
    const rawWallets = readWalletsFromFile(args.in);
    console.log(`Raw entries read: ${rawWallets.length}`);

    const { valid, invalid, duplicates } = normalizeAndValidateWallets(rawWallets, args.lowercase);
    console.log(`Valid wallets: ${valid.length}`);
    console.log(`Invalid entries: ${invalid}`);
    console.log(`Duplicates removed: ${duplicates}`);

    if (valid.length === 0) {
      console.error('Error: no valid wallets found');
      process.exit(1);
    }

    // Build Merkle tree
    const treeResult = args.withProofs 
      ? buildMerkleTreeWithProofs(valid)
      : buildMerkleTree(valid);

    console.log(`Merkle root: ${treeResult.root}`);
    
    if (args.withProofs && treeResult.proofs) {
      const avgProofSize = Object.values(treeResult.proofs).reduce((sum, proof) => sum + proof.length, 0) / valid.length;
      console.log(`Average proof size: ${avgProofSize.toFixed(1)} elements`);
    }

    // Prepare output
    const output = {
      root: treeResult.root,
      ...(args.withProofs && treeResult.proofs ? { proofs: treeResult.proofs } : {}),
      leavesFormat: "keccak256(lowercase-utf8-address)",
      generatedAt: new Date().toISOString(),
      note: `Generated from ${valid.length} valid addresses`
    };

    if (args.dryRun) {
      console.log('\n--- DRY RUN - Output preview ---');
      console.log(JSON.stringify(output, null, 2));
      console.log('\n--- End preview ---');
    } else {
      const outputPath = path.resolve(args.out);
      const outputDir = path.dirname(outputPath);
      
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }
      
      fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));
      console.log(`\nAllowlist written to: ${outputPath}`);
    }

    console.log('\n✅ Build completed successfully');
    process.exit(0);

  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}