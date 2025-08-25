/**
 * Pruebas unitarias para NoncePolicy y entidad Nonce
 * 
 * Ejecutar con:
 * - npx tsx --test test/unit/NoncePolicy.spec.ts
 * - node --test dist/test/unit/NoncePolicy.spec.js (tras compilar)
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { applyTestEnv } from '../setup.js';
import {
  normalizeTtl,
  isUsable,
  nextExpiry,
  assertFreshPair,
  MIN_TTL_SEC,
  MAX_TTL_SEC,
  DEFAULT_TTL_SEC
} from '../../src/domain/policies/NoncePolicy.js';
import { Nonce } from '../../src/domain/entities/Nonce.js';

// Configurar entorno de test
applyTestEnv();

describe('NoncePolicy', () => {
  describe('normalizeTtl', () => {
    test('debe devolver DEFAULT_TTL_SEC sin valor', () => {
      const result = normalizeTtl();
      
      assert.ok(result.isSuccess(), 'expected normalizeTtl to succeed without value');
      assert.strictEqual(result.getValue(), DEFAULT_TTL_SEC, 'expected default TTL');
    });

    test('debe clampear por debajo de MIN_TTL_SEC', () => {
      const result = normalizeTtl(30); // Menor que MIN_TTL_SEC (60)
      
      assert.ok(result.isSuccess(), 'expected normalizeTtl to succeed with low value');
      assert.strictEqual(result.getValue(), MIN_TTL_SEC, 'expected clamped to MIN_TTL_SEC');
    });

    test('debe clampear por encima de MAX_TTL_SEC', () => {
      const result = normalizeTtl(3600); // Mayor que MAX_TTL_SEC (1800)
      
      assert.ok(result.isSuccess(), 'expected normalizeTtl to succeed with high value');
      assert.strictEqual(result.getValue(), MAX_TTL_SEC, 'expected clamped to MAX_TTL_SEC');
    });

    test('debe mantener valor dentro del rango', () => {
      const ttl = 120;
      const result = normalizeTtl(ttl);
      
      assert.ok(result.isSuccess(), 'expected normalizeTtl to succeed with valid value');
      assert.strictEqual(result.getValue(), ttl, 'expected TTL to remain unchanged');
    });

    test('debe fallar con valor no entero', () => {
      const result = normalizeTtl(120.5);
      
      assert.ok(result.isFailure(), 'expected normalizeTtl to fail with non-integer');
      assert.ok(result.error.includes('entero'), 'expected error to mention integer');
    });

    test('debe fallar con valor negativo', () => {
      const result = normalizeTtl(-10);
      
      assert.ok(result.isFailure(), 'expected normalizeTtl to fail with negative value');
      assert.ok(result.error.includes('negativo'), 'expected error to mention negative');
    });
  });

  describe('nextExpiry', () => {
    test('debe devolver now + ttl', () => {
      const now = Math.floor(Date.now() / 1000);
      const ttl = 300;
      
      const expiry = nextExpiry(now, ttl);
      
      assert.strictEqual(expiry, now + ttl, 'expected expiry to be now + ttl');
    });

    test('debe usar DEFAULT_TTL_SEC sin ttl especificado', () => {
      const now = Math.floor(Date.now() / 1000);
      
      const expiry = nextExpiry(now);
      
      assert.strictEqual(expiry, now + DEFAULT_TTL_SEC, 'expected expiry to use default TTL');
    });
  });

  describe('Nonce.generate', () => {
    test('debe generar nonce válido con wallet y ttlSec >= 60', () => {
      const wallet = '0x' + '1'.repeat(40);
      const ttlSec = 120;
      
      const result = Nonce.generate({
        wallet,
        purpose: 'mint',
        ttlSec
      });
      
      assert.ok(result.isSuccess(), 'expected Nonce.generate to succeed');
      const nonce = result.getValue();
      
      assert.strictEqual(nonce.wallet, wallet, 'expected wallet to match');
      assert.strictEqual(nonce.purpose, 'mint', 'expected purpose to be mint');
      
      // Verificar formato bytes32 del nonce
      assert.ok(nonce.nonce.startsWith('0x'), 'expected nonce to start with 0x');
      assert.strictEqual(nonce.nonce.length, 66, 'expected nonce to be 66 chars (0x + 64 hex)');
      
      // Verificar expiración futura
      const now = new Date();
      assert.ok(nonce.expiresAt > now, 'expected expiration to be in the future');
    });

    test('debe fallar con wallet inválido', () => {
      const result = Nonce.generate({
        wallet: '0xinvalid',
        purpose: 'mint',
        ttlSec: 120
      });
      
      assert.ok(result.isFailure(), 'expected Nonce.generate to fail with invalid wallet');
      assert.ok(result.error.includes('wallet') || result.error.includes('dirección'), 'expected error to mention wallet');
    });

    test('debe fallar con ttlSec < 60', () => {
      const result = Nonce.generate({
        wallet: '0x' + '1'.repeat(40),
        purpose: 'mint',
        ttlSec: 30
      });
      
      assert.ok(result.isFailure(), 'expected Nonce.generate to fail with low TTL');
      assert.ok(result.error.includes('TTL') || result.error.includes('tiempo'), 'expected error to mention TTL');
    });
  });

  describe('isUsable', () => {
    test('debe devolver ok para nonce recién generado', () => {
      const wallet = '0x' + '1'.repeat(40);
      const nonceResult = Nonce.generate({
        wallet,
        purpose: 'mint',
        ttlSec: 300
      });
      
      assert.ok(nonceResult.isSuccess(), 'expected nonce generation to succeed');
      const nonce = nonceResult.getValue();
      
      const result = isUsable(nonce);
      
      assert.ok(result.isSuccess(), 'expected isUsable to succeed for fresh nonce');
      assert.strictEqual(result.getValue(), true, 'expected result value to be true');
    });

    test('debe devolver error para nonce expirado', () => {
      const wallet = '0x' + '1'.repeat(40);
      const pastDate = new Date(Date.now() - 1000); // 1 segundo en el pasado
      
      const nonceResult = Nonce.create({
        wallet,
        nonce: '0x' + 'a'.repeat(64),
        purpose: 'mint',
        expiresAt: pastDate
      });
      
      assert.ok(nonceResult.isSuccess(), 'expected nonce creation to succeed');
      const nonce = nonceResult.getValue();
      
      const result = isUsable(nonce);
      
      assert.ok(result.isFailure(), 'expected isUsable to fail for expired nonce');
      assert.ok(result.error.includes('expir') || result.error.includes('vencid'), 'expected error to mention expiration');
    });
  });

  describe('assertFreshPair', () => {
    test('debe rechazar knownUsed=true', () => {
      const result = assertFreshPair({
        wallet: '0x' + '1'.repeat(40),
        nonceHex: '0x' + 'a'.repeat(64),
        knownUsed: true
      });
      
      assert.ok(result.isFailure(), 'expected assertFreshPair to fail with knownUsed=true');
      assert.ok(result.error.includes('usado') || result.error.includes('used'), 'expected error to mention used');
    });

    test('debe rechazar expiresAtSec <= now', () => {
      const now = Math.floor(Date.now() / 1000);
      const result = assertFreshPair({
        wallet: '0x' + '1'.repeat(40),
        nonceHex: '0x' + 'a'.repeat(64),
        nowSec: now,
        expiresAtSec: now - 10 // En el pasado
      });
      
      assert.ok(result.isFailure(), 'expected assertFreshPair to fail with past expiration');
      assert.ok(result.error.includes('expir') || result.error.includes('vencid'), 'expected error to mention expiration');
    });

    test('debe rechazar wallet con formato inválido', () => {
      const result = assertFreshPair({
        wallet: '0xinvalid',
        nonceHex: '0x' + 'a'.repeat(64)
      });
      
      assert.ok(result.isFailure(), 'expected assertFreshPair to fail with invalid wallet');
      assert.ok(result.error.includes('wallet') || result.error.includes('dirección'), 'expected error to mention wallet');
    });

    test('debe rechazar nonce con formato inválido', () => {
      const result = assertFreshPair({
        wallet: '0x' + '1'.repeat(40),
        nonceHex: '0xinvalid'
      });
      
      assert.ok(result.isFailure(), 'expected assertFreshPair to fail with invalid nonce');
      assert.ok(result.error.includes('nonce'), 'expected error to mention nonce');
    });

    test('debe aceptar valores correctos', () => {
      const now = Math.floor(Date.now() / 1000);
      const result = assertFreshPair({
        wallet: '0x' + '1'.repeat(40),
        nonceHex: '0x' + 'a'.repeat(64),
        knownUsed: false,
        nowSec: now,
        expiresAtSec: now + 300
      });
      
      assert.ok(result.isSuccess(), 'expected assertFreshPair to succeed with valid values');
      assert.strictEqual(result.getValue(), true, 'expected result value to be true');
    });
  });
});