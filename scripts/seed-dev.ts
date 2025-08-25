#!/usr/bin/env tsx
/**
 * Seed Development Data Script
 * 
 * Siembra datos mínimos en MongoDB para desarrollo local.
 * Crea Assets de ejemplo con CIDs de muestra y traits simples.
 * 
 * Ejemplos de uso:
 *   tsx scripts/seed-dev.ts
 *   tsx scripts/seed-dev.ts --count 5
 *   tsx scripts/seed-dev.ts --drop --force
 */

import * as readline from 'readline';
import { connectMongo, disconnectMongo } from '../src/infrastructure/db/mongoose';
import { MongoAssetRepository } from '../src/infrastructure/db/repositories/MongoAssetRepository';
import { Asset } from '../src/domain/entities/Asset';
import { Cid } from '../src/domain/value-objects/Cid';

interface SeedDevArgs {
  drop: boolean;
  force: boolean;
  count: number;
  help: boolean;
}

function parseArgs(): SeedDevArgs {
  const args = process.argv.slice(2);
  const result: SeedDevArgs = {
    drop: false,
    force: false,
    count: 3,
    help: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--help':
      case '-h':
        result.help = true;
        break;
      case '--drop':
        result.drop = true;
        break;
      case '--force':
        result.force = true;
        break;
      case '--count':
        const count = parseInt(args[++i]);
        if (isNaN(count) || count < 1 || count > 20) {
          console.error('Error: --count must be a number between 1 and 20');
          process.exit(1);
        }
        result.count = count;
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
Seed Development Data Script

Usage: tsx scripts/seed-dev.ts [options]

Options:
  --drop               Drop existing collections before seeding
  --force              Skip confirmation prompt when dropping
  --count <number>     Number of assets to create (default: 3, max: 20)
  --help, -h           Show this help

Examples:
  tsx scripts/seed-dev.ts
  tsx scripts/seed-dev.ts --count 5
  tsx scripts/seed-dev.ts --drop --force
`);
}

async function confirmDrop(): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question('⚠️  This will drop existing collections (assets, mintrequests, nonces). Continue? (y/N): ', (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes');
    });
  });
}

function generateSampleAssets(count: number): Asset[] {
  const assets: Asset[] = [];
  const sampleTraits = [
    [{ trait_type: 'Background', value: 'Blue' }, { trait_type: 'Eyes', value: 'Green' }],
    [{ trait_type: 'Background', value: 'Red' }, { trait_type: 'Hat', value: 'Cap' }],
    [{ trait_type: 'Background', value: 'Yellow' }, { trait_type: 'Clothes', value: 'Shirt' }],
    [{ trait_type: 'Background', value: 'Purple' }, { trait_type: 'Accessory', value: 'Glasses' }],
    [{ trait_type: 'Background', value: 'Green' }, { trait_type: 'Mouth', value: 'Smile' }]
  ];

  const sampleCids = [
    'QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG', // Sample CID 1
    'QmPZ9gcCEpqKTo6aq61g2nXGUhM4iCL3ewB6LDXZCtioEB', // Sample CID 2
    'QmYjtig7VJQ6XsnUjqqJvj7QaMcCAwtrgNdahSiFofrE7o', // Sample CID 3
    'QmNLei78zWmzUdbeRB3CiUfAizWUrbeeZh5K1rhAQKCh51', // Sample CID 4
    'QmWATWQ7fVPP2EFGu71UkfnqhYXDYH566qy47CnJDgvs8u'  // Sample CID 5
  ];

  for (let i = 0; i < count; i++) {
    const cidIndex = i % sampleCids.length;
    const traitsIndex = i % sampleTraits.length;
    
    const cid = Cid.create(sampleCids[cidIndex]);
    if (cid.isFailure) {
      throw new Error(`Failed to create CID: ${cid.error}`);
    }

    const asset = Asset.create({
      metadataCid: cid.getValue(),
      name: `Sample NFT #${i + 1}`,
      description: `This is a sample NFT for development purposes - #${i + 1}`,
      image: `ipfs://${sampleCids[cidIndex]}`,
      attributes: sampleTraits[traitsIndex]
    });

    if (asset.isFailure) {
      throw new Error(`Failed to create Asset: ${asset.error}`);
    }

    assets.push(asset.getValue());
  }

  return assets;
}

async function dropCollections(): Promise<void> {
  try {
    const mongoose = require('mongoose');
    const db = mongoose.connection.db;
    
    const collections = ['assets', 'mintrequests', 'nonces'];
    
    for (const collectionName of collections) {
      try {
        await db.collection(collectionName).drop();
        console.log(`✅ Dropped collection: ${collectionName}`);
      } catch (error: any) {
        if (error.code === 26) { // Collection doesn't exist
          console.log(`ℹ️  Collection ${collectionName} doesn't exist, skipping`);
        } else {
          throw error;
        }
      }
    }
  } catch (error) {
    console.error('Error dropping collections:', error);
    throw error;
  }
}

async function main(): Promise<void> {
  const args = parseArgs();

  if (args.help) {
    showHelp();
    process.exit(0);
  }

  try {
    console.log('🔌 Connecting to MongoDB...');
    await connectMongo();
    console.log('✅ Connected to MongoDB');

    // Handle drop collections
    if (args.drop) {
      if (!args.force) {
        const confirmed = await confirmDrop();
        if (!confirmed) {
          console.log('❌ Operation cancelled');
          await disconnectMongo();
          process.exit(0);
        }
      }
      
      console.log('🗑️  Dropping collections...');
      await dropCollections();
    }

    // Generate sample assets
    console.log(`🎨 Generating ${args.count} sample assets...`);
    const sampleAssets = generateSampleAssets(args.count);
    
    // Persist assets
    const assetRepository = new MongoAssetRepository();
    const insertedAssets: Asset[] = [];
    
    for (const asset of sampleAssets) {
      const result = await assetRepository.save(asset);
      if (result.isFailure) {
        throw new Error(`Failed to save asset: ${result.error}`);
      }
      insertedAssets.push(result.getValue());
    }

    // Print summary
    console.log('\n📊 Seeding Summary:');
    console.log(`Collection: assets`);
    console.log(`Assets inserted: ${insertedAssets.length}`);
    console.log('\nInserted Assets:');
    
    insertedAssets.forEach((asset, index) => {
      console.log(`  ${index + 1}. ID: ${asset.id.toString()}`);
      console.log(`     Name: ${asset.name}`);
      console.log(`     CID: ${asset.metadataCid.toString()}`);
      console.log(`     Traits: ${asset.attributes.length}`);
    });

    console.log('\n✅ Seeding completed successfully');
    
  } catch (error) {
    console.error(`❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    process.exit(1);
  } finally {
    await disconnectMongo();
    console.log('🔌 Disconnected from MongoDB');
  }

  process.exit(0);
}

if (require.main === module) {
  main().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}