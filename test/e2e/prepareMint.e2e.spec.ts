/**
 * E2E tests for POST /nft/mint/prepare endpoint.
 * Tests mint preparation with allowlist validation, nonce generation and signature.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert';
import express from 'express';
import http from 'node:http';
import { buildMintRouter } from '../../src/infrastructure/web/controllers/MintController';
import { errorHandler } from '../../src/infrastructure/web/middlewares/errorHandler';
import { applyTestEnv } from '../setup';
import type { AllowlistService } from '../../src/ports/AllowlistService';
import type { NonceRepository } from '../../src/ports/NonceRepository';
import type { MintRequestRepository } from '../../src/ports/MintRequestRepository';
import type { SignatureService } from '../../src/ports/SignatureService';
import type { Clock } from '../../src/ports/Clock';
import type { Nonce } from '../../src/domain/entities/Nonce';
import type { MintRequest } from '../../src/domain/entities/MintRequest';
import type { MerkleProof } from '../../src/domain/value-objects/MerkleProof';
import type { TypedData, MintPermission } from '../../src/domain/policies/Eip712Policy';
import type { AppContext } from '../../src/application';
import { createLogger } from '../../src/config/logger';

// Apply test environment
applyTestEnv();

/**
 * In-memory AllowlistService stub
 */
class StubAllowlistService implements AllowlistService {
  async getRoot(): Promise<string> {
    return '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
  }

  async hasWallet(wallet: string): Promise<boolean> {
    return true;
  }

  async validate(wallet: string, proof: MerkleProof): Promise<boolean> {
    return true;
  }
}

/**
 * In-memory NonceRepository stub
 */
class StubNonceRepository implements NonceRepository {
  private nonces = new Map<string, Nonce>();

  async save(n: Nonce): Promise<Nonce> {
    const key = `${n.wallet}_${n.nonce}`;
    this.nonces.set(key, n);
    return n;
  }

  async findActive(wallet: string, nonce: string): Promise<Nonce | null> {
    const key = `${wallet}_${nonce}`;
    const found = this.nonces.get(key);
    if (!found || found.usedAt || found.expiresAt < new Date()) {
      return null;
    }
    return found;
  }

  async markUsed(wallet: string, nonce: string, usedAt: Date): Promise<boolean> {
    const key = `${wallet}_${nonce}`;
    const found = this.nonces.get(key);
    if (!found) return false;
    
    const updated = { ...found, usedAt };
    this.nonces.set(key, updated);
    return true;
  }

  async purgeExpired(now: Date): Promise<number> {
    let count = 0;
    for (const [key, nonce] of this.nonces.entries()) {
      if (nonce.expiresAt < now) {
        this.nonces.delete(key);
        count++;
      }
    }
    return count;
  }
}

/**
 * In-memory MintRequestRepository stub
 */
class StubMintRequestRepository implements MintRequestRepository {
  private requests = new Map<string, MintRequest>();
  private nextId = 1;

  async save(req: MintRequest): Promise<MintRequest> {
    const id = `mint_${this.nextId++}`;
    const saved = { ...req, id } as MintRequest;
    this.requests.set(id, saved);
    return saved;
  }

  async update(req: MintRequest): Promise<MintRequest> {
    if (!req.id || !this.requests.has(req.id)) {
      throw new Error('MintRequest not found');
    }
    this.requests.set(req.id, req);
    return req;
  }

  async findById(id: string): Promise<MintRequest | null> {
    return this.requests.get(id) || null;
  }

  async findByWalletAndNonce(wallet: string, nonce: string): Promise<MintRequest | null> {
    for (const req of this.requests.values()) {
      if ((req as any).wallet === wallet && (req as any).nonce === nonce) {
        return req;
      }
    }
    return null;
  }

  async markUsed(id: string, usedAt: Date): Promise<boolean> {
    const req = this.requests.get(id);
    if (!req) return false;
    
    const updated = { ...req, usedAt };
    this.requests.set(id, updated);
    return true;
  }

  async expireOlderThan(now: Date): Promise<number> {
    let count = 0;
    for (const [id, req] of this.requests.entries()) {
      if ((req as any).expiresAt && (req as any).expiresAt < now) {
        this.requests.delete(id);
        count++;
      }
    }
    return count;
  }
}

/**
 * In-memory SignatureService stub
 */
class StubSignatureService implements SignatureService {
  private readonly signerAddress = '0x1234567890123456789012345678901234567890';

  async getAddress(): Promise<string> {
    return this.signerAddress;
  }

  async signTypedData(td: TypedData<MintPermission>): Promise<string> {
    // Generate a dummy signature (0x + 130 hex chars)
    const dummySig = '0x' + 'a'.repeat(130);
    return dummySig;
  }

  async verifyTypedDataSignature(
    td: TypedData<MintPermission>,
    signature: string,
    expectedSigner: string
  ): Promise<boolean> {
    return expectedSigner === this.signerAddress;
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

describe('POST /nft/mint/prepare E2E', () => {
  test('should prepare mint successfully with valid parameters', async (t) => {
    // Setup stubs
    const allowlistService = new StubAllowlistService();
    const nonceRepo = new StubNonceRepository();
    const mintRequestRepo = new StubMintRequestRepository();
    const signatureService = new StubSignatureService();
    const clock = new SystemClock();
    
    // Create context
    const ctx: AppContext = {
      container: {
        allowlist: allowlistService,
        nonceRepo,
        mintRequestRepo,
        signer: signatureService,
        clock
      } as any,
      log: createLogger('test')
    };
    
    // Create Express app
    const app = express();
    app.use(express.json());
    app.use('/nft', buildMintRouter(ctx));
    app.use(errorHandler);
    
    // Start server
    const { url, close } = await makeServer(app);
    
    try {
      const now = Math.floor(Date.now() / 1000);
      
      // Test successful mint preparation
      const response = await httpJson(`${url}/nft/mint/prepare`, 'POST', {
        wallet: '0x1234567890123456789012345678901234567890',
        qty: 2,
        proof: [],
        expiresInSec: 300
      });
      
      // Assertions
      assert.strictEqual(response.status, 200);
      assert.ok(response.json.signature);
      assert.ok(response.json.nonce);
      assert.ok(response.json.expiresAt);
      assert.ok(response.json.domain);
      assert.ok(response.json.types);
      assert.ok(response.json.value);
      
      // Verify signature format (0x + hex)
      assert.ok(response.json.signature.startsWith('0x'));
      assert.strictEqual(response.json.signature.length, 132); // 0x + 130 chars
      
      // Verify nonce format (bytes32)
      assert.strictEqual(response.json.nonce.length, 66); // 0x + 64 chars
      
      // Verify expiration is in the future
      assert.ok(response.json.expiresAt > now);
      
      // Verify domain structure
      assert.strictEqual(response.json.domain.name, 'MintAuth');
      
      // Verify types structure
      assert.ok(response.json.types.MintPermission);
      
      // Verify value structure
      assert.strictEqual(response.json.value.minter, '0x1234567890123456789012345678901234567890');
      assert.strictEqual(response.json.value.qty, 2);
    } finally {
      await close();
    }
  });
  
  test('should return 400 for invalid quantity (too high)', async (t) => {
    // Setup stubs
    const allowlistService = new StubAllowlistService();
    const nonceRepo = new StubNonceRepository();
    const mintRequestRepo = new StubMintRequestRepository();
    const signatureService = new StubSignatureService();
    const clock = new SystemClock();
    
    // Create context
    const ctx: AppContext = {
      container: {
        allowlist: allowlistService,
        nonceRepo,
        mintRequestRepo,
        signer: signatureService,
        clock
      } as any,
      log: createLogger('test')
    };
    
    // Create Express app
    const app = express();
    app.use(express.json());
    app.use('/nft', buildMintRouter(ctx));
    app.use(errorHandler);
    
    // Start server
    const { url, close } = await makeServer(app);
    
    try {
      // Test error case with excessive quantity
      const response = await httpJson(`${url}/nft/mint/prepare`, 'POST', {
        wallet: '0x1234567890123456789012345678901234567890',
        qty: 999
      });
      
      // Assertions
      assert.strictEqual(response.status, 400);
      assert.ok(response.json.error);
    } finally {
      await close();
    }
  });
  
  test('should persist nonce after successful preparation', async (t) => {
    // Setup stubs
    const allowlistService = new StubAllowlistService();
    const nonceRepo = new StubNonceRepository();
    const mintRequestRepo = new StubMintRequestRepository();
    const signatureService = new StubSignatureService();
    const clock = new SystemClock();
    
    // Create context
    const ctx: AppContext = {
      container: {
        allowlist: allowlistService,
        nonceRepo,
        mintRequestRepo,
        signer: signatureService,
        clock
      } as any,
      log: createLogger('test')
    };
    
    // Create Express app
    const app = express();
    app.use(express.json());
    app.use('/nft', buildMintRouter(ctx));
    app.use(errorHandler);
    
    // Start server
    const { url, close } = await makeServer(app);
    
    try {
      const wallet = '0x1234567890123456789012345678901234567890';
      
      // Make request
      const response = await httpJson(`${url}/nft/mint/prepare`, 'POST', {
        wallet,
        qty: 1,
        proof: []
      });
      
      assert.strictEqual(response.status, 200);
      
      // Verify nonce was persisted by checking if it can be found
      const nonce = response.json.nonce;
      const foundNonce = await nonceRepo.findActive(wallet, nonce);
      assert.ok(foundNonce, 'Nonce should be persisted in repository');
    } finally {
      await close();
    }
  });
});