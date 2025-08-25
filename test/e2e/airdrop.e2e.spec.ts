/**
 * E2E tests for POST /nft/airdrop endpoint.
 * Tests admin airdrop with idempotency and queue integration.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert';
import express from 'express';
import http from 'node:http';
import { buildAirdropRouter } from '../../src/infrastructure/web/controllers/AirdropController';
import { errorHandler } from '../../src/infrastructure/web/middlewares/errorHandler';
import { extractIdempotencyKey, shortCircuitIfStored } from '../../src/infrastructure/web/middlewares/idempotency';
import { requireAdminApiKey } from '../../src/infrastructure/web/middlewares/adminAuth';
import { applyTestEnv } from '../setup';
import type { QueueService, AirdropItem } from '../../src/ports/QueueService';
import type { IdempotencyStore } from '../../src/ports/IdempotencyStore';
import type { AppContext } from '../../src/application';
import { createLogger } from '../../src/config/logger';

// Apply test environment
applyTestEnv();

/**
 * In-memory QueueService stub
 */
class StubQueueService implements QueueService {
  async enqueueAirdrop(
    items: AirdropItem[],
    opts?: { jobId?: string; delayMs?: number }
  ): Promise<{ jobId: string; accepted: number }> {
    const jobId = opts?.jobId ?? `job_${Date.now()}`;
    return {
      jobId,
      accepted: items.length
    };
  }

  async scheduleReveal(
    at: Date,
    opts?: { jobId?: string }
  ): Promise<{ jobId: string }> {
    const jobId = opts?.jobId ?? `reveal_${Date.now()}`;
    return { jobId };
  }

  async health?(): Promise<{ ok: boolean; info?: Record<string, unknown> }> {
    return { ok: true };
  }
}

/**
 * In-memory IdempotencyStore stub
 */
class StubIdempotencyStore implements IdempotencyStore {
  private store = new Map<string, { value: unknown; expiresAt: number }>();

  async putIfAbsent(
    key: string,
    value: unknown,
    ttlSec: number
  ): Promise<{ created: boolean; storedValue?: unknown }> {
    const now = Date.now();
    const existing = this.store.get(key);
    
    // Check if existing value is expired
    if (existing && existing.expiresAt > now) {
      return {
        created: false,
        storedValue: existing.value
      };
    }
    
    // Store new value
    this.store.set(key, {
      value,
      expiresAt: now + (ttlSec * 1000)
    });
    
    return { created: true };
  }

  async get(key: string): Promise<unknown | undefined> {
    const entry = this.store.get(key);
    if (!entry || entry.expiresAt <= Date.now()) {
      return undefined;
    }
    return entry.value;
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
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
 * Helper to make HTTP JSON requests with headers
 */
function httpJson(
  url: string,
  method: string,
  body?: unknown,
  headers?: Record<string, string>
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
        ...headers,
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

describe('POST /nft/airdrop E2E', () => {
  test('should process airdrop successfully with valid API key', async (t) => {
    // Setup stubs
    const queueService = new StubQueueService();
    const idempotencyStore = new StubIdempotencyStore();
    
    // Create context
    const ctx: AppContext & { idp: IdempotencyStore } = {
      container: {
        queue: queueService
      } as any,
      log: createLogger('test'),
      idp: idempotencyStore
    };
    
    // Create Express app
    const app = express();
    app.use(express.json());
    app.use('/nft', buildAirdropRouter(ctx));
    app.use(errorHandler);
    
    // Start server
    const { url, close } = await makeServer(app);
    
    try {
      // Test successful airdrop
      const response = await httpJson(
        `${url}/nft/airdrop`,
        'POST',
        {
          items: [
            { wallet: '0x1111111111111111111111111111111111111111', qty: 1 },
            { wallet: '0x2222222222222222222222222222222222222222', qty: 1 },
            { wallet: '0x1111111111111111111111111111111111111111', qty: 1 } // duplicate
          ]
        },
        {
          'x-api-key': process.env.ADMIN_API_KEY || 'test-admin-key',
          'Idempotency-Key': 'abc-123'
        }
      );
      
      // Assertions
      assert.strictEqual(response.status, 202);
      assert.ok(response.json.jobId);
      assert.strictEqual(response.json.accepted, 3);
      assert.strictEqual(response.json.duplicates, 1);
    } finally {
      await close();
    }
  });
  
  test('should return same response for duplicate idempotency key', async (t) => {
    // Setup stubs
    const queueService = new StubQueueService();
    const idempotencyStore = new StubIdempotencyStore();
    
    // Create context
    const ctx: AppContext & { idp: IdempotencyStore } = {
      container: {
        queue: queueService
      } as any,
      log: createLogger('test'),
      idp: idempotencyStore
    };
    
    // Create Express app
    const app = express();
    app.use(express.json());
    app.use('/nft', buildAirdropRouter(ctx));
    app.use(errorHandler);
    
    // Start server
    const { url, close } = await makeServer(app);
    
    try {
      const headers = {
        'x-api-key': process.env.ADMIN_API_KEY || 'test-admin-key',
        'Idempotency-Key': 'duplicate-test-123'
      };
      
      const requestBody = {
        items: [
          { wallet: '0x3333333333333333333333333333333333333333', qty: 2 }
        ]
      };
      
      // First request
      const response1 = await httpJson(
        `${url}/nft/airdrop`,
        'POST',
        requestBody,
        headers
      );
      
      assert.strictEqual(response1.status, 202);
      const firstJobId = response1.json.jobId;
      
      // Second request with same idempotency key
      const response2 = await httpJson(
        `${url}/nft/airdrop`,
        'POST',
        requestBody,
        headers
      );
      
      // Should return same response
      assert.strictEqual(response2.status, 202);
      assert.strictEqual(response2.json.jobId, firstJobId);
    } finally {
      await close();
    }
  });
  
  test('should return 401 without valid API key', async (t) => {
    // Setup stubs
    const queueService = new StubQueueService();
    const idempotencyStore = new StubIdempotencyStore();
    
    // Create context
    const ctx: AppContext & { idp: IdempotencyStore } = {
      container: {
        queue: queueService
      } as any,
      log: createLogger('test'),
      idp: idempotencyStore
    };
    
    // Create Express app
    const app = express();
    app.use(express.json());
    app.use('/nft', buildAirdropRouter(ctx));
    app.use(errorHandler);
    
    // Start server
    const { url, close } = await makeServer(app);
    
    try {
      // Test without API key
      const response = await httpJson(
        `${url}/nft/airdrop`,
        'POST',
        {
          items: [
            { wallet: '0x4444444444444444444444444444444444444444', qty: 1 }
          ]
        },
        {
          'Idempotency-Key': 'no-auth-test'
        }
      );
      
      // Assertions
      assert.strictEqual(response.status, 401);
      assert.strictEqual(response.json.error, 'unauthorized');
    } finally {
      await close();
    }
  });
});