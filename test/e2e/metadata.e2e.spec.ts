/**
 * E2E tests for POST /nft/metadata endpoint.
 * Tests metadata creation with in-memory stubs and real Express router.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert';
import express from 'express';
import http from 'node:http';
import { buildMetadataRouter } from '../../src/infrastructure/web/controllers/MetadataController';
import { errorHandler } from '../../src/infrastructure/web/middlewares/errorHandler';
import { applyTestEnv } from '../setup';
import type { IpfsClient } from '../../src/ports/IpfsClient';
import type { AssetRepository } from '../../src/ports/AssetRepository';
import type { Clock } from '../../src/ports/Clock';
import type { Asset } from '../../src/domain/entities/Asset';
import type { AppContext } from '../../src/application';
import { createLogger } from '../../src/config/logger';

// Apply test environment
applyTestEnv();

/**
 * In-memory IPFS client stub
 */
class StubIpfsClient implements IpfsClient {
  async addJson(data: unknown, opts?: { pin?: boolean; name?: string }): Promise<{ cid: string }> {
    return { cid: 'bafkreiabcdefghijklmnopqrstuvwxyz1234567890abcdefghijklmnop' };
  }

  async addFile(
    data: ArrayBuffer | Uint8Array | Buffer,
    mime: string,
    opts?: { pin?: boolean; name?: string }
  ): Promise<{ cid: string }> {
    return { cid: 'bafybeiqrstuvwxyz1234567890abcdefghijklmnopqrstuvwxyz123456' };
  }

  ipfsUri(cid: string): string {
    return `ipfs://${cid}`;
  }

  gatewayUrl(cid: string, gatewayBase?: string): string {
    const base = gatewayBase || 'https://gateway.pinata.cloud';
    return `${base}/ipfs/${cid}`;
  }
}

/**
 * In-memory Asset repository stub
 */
class StubAssetRepository implements AssetRepository {
  private assets = new Map<string, Asset>();
  private nextId = 1;

  async save(asset: Asset): Promise<Asset> {
    const id = `asset_${this.nextId++}`;
    const savedAsset = { ...asset, id } as Asset;
    this.assets.set(id, savedAsset);
    return savedAsset;
  }

  async update(asset: Asset): Promise<Asset> {
    if (!asset.id || !this.assets.has(asset.id)) {
      throw new Error('Asset not found');
    }
    this.assets.set(asset.id, asset);
    return asset;
  }

  async findById(id: string): Promise<Asset | null> {
    return this.assets.get(id) || null;
  }

  async findByMetadataCid(cid: string): Promise<Asset | null> {
    for (const asset of this.assets.values()) {
      if ((asset as any).metadataCid === cid) {
        return asset;
      }
    }
    return null;
  }

  async list(params: { limit: number; cursor?: string }): Promise<{
    items: Asset[];
    nextCursor?: string;
  }> {
    const items = Array.from(this.assets.values()).slice(0, params.limit);
    return { items };
  }
}

/**
 * Simple system clock implementation
 */
class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }

  nowUnix(): number {
    return Math.floor(Date.now() / 1000);
  }
}

/**
 * Helper to create ephemeral HTTP server
 */
function makeServer(app: express.Application): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    
    server.listen(0, () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Failed to get server address'));
        return;
      }
      
      const url = `http://localhost:${address.port}`;
      const close = () => new Promise<void>((resolveClose) => {
        server.close(() => resolveClose());
      });
      
      resolve({ url, close });
    });
    
    server.on('error', reject);
  });
}

/**
 * Helper to make HTTP JSON requests
 */
function httpJson(
  url: string,
  method: string,
  body?: unknown
): Promise<{ status: number; json: any }> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const postData = body ? JSON.stringify(body) : undefined;
    
    const options: http.RequestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port,
      path: urlObj.pathname,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(postData && { 'Content-Length': Buffer.byteLength(postData) })
      }
    };
    
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode || 500, json });
        } catch (err) {
          reject(new Error(`Failed to parse JSON: ${err}`));
        }
      });
    });
    
    req.on('error', reject);
    
    if (postData) {
      req.write(postData);
    }
    
    req.end();
  });
}

describe('POST /nft/metadata E2E', () => {
  test('should create metadata successfully with valid CID image', async (t) => {
    // Setup stubs
    const ipfsClient = new StubIpfsClient();
    const assetRepo = new StubAssetRepository();
    const clock = new SystemClock();
    
    // Create context
    const ctx: AppContext = {
      container: {
        ipfs: ipfsClient,
        assetRepo
      } as any,
      log: createLogger('test')
    };
    
    // Create Express app
    const app = express();
    app.use(express.json());
    app.use('/nft', buildMetadataRouter(ctx));
    app.use(errorHandler);
    
    // Start server
    const { url, close } = await makeServer(app);
    
    try {
      // Test successful metadata creation
      const response = await httpJson(`${url}/nft/metadata`, 'POST', {
        name: 'Test NFT',
        description: 'A test NFT',
        image: {
          cid: 'bafybeiqrstuvwxyz1234567890abcdefghijklmnopqrstuvwxyz123456'
        },
        attributes: [
          { trait_type: 'Color', value: 'Blue' },
          { trait_type: 'Rarity', value: 'Common' }
        ]
      });
      
      // Assertions
      assert.strictEqual(response.status, 201);
      assert.ok(response.json.metadataCid);
      assert.ok(response.json.assetId);
      assert.strictEqual(typeof response.json.metadataCid, 'string');
      assert.strictEqual(typeof response.json.assetId, 'string');
      assert.ok(response.json.metadataCid.length > 0);
      assert.ok(response.json.assetId.length > 0);
    } finally {
      await close();
    }
  });
  
  test('should return 400 for image with URL instead of CID', async (t) => {
    // Setup stubs
    const ipfsClient = new StubIpfsClient();
    const assetRepo = new StubAssetRepository();
    const clock = new SystemClock();
    
    // Create context
    const ctx: AppContext = {
      container: {
        ipfs: ipfsClient,
        assetRepo
      } as any,
      log: createLogger('test')
    };
    
    // Create Express app
    const app = express();
    app.use(express.json());
    app.use('/nft', buildMetadataRouter(ctx));
    app.use(errorHandler);
    
    // Start server
    const { url, close } = await makeServer(app);
    
    try {
      // Test error case with URL image
      const response = await httpJson(`${url}/nft/metadata`, 'POST', {
        name: 'Test NFT',
        image: {
          url: 'https://example.com/image.png'
        }
      });
      
      // Assertions
      assert.strictEqual(response.status, 400);
      assert.ok(response.json.error);
      assert.ok(['bad_request', 'validation_error'].includes(response.json.error));
    } finally {
      await close();
    }
  });
});