/**
 * Pruebas unitarias para Eip712Policy
 * 
 * Ejecutar con:
 * - npx tsx --test test/unit/Eip712Policy.spec.ts
 * - node --test dist/test/unit/Eip712Policy.spec.js (tras compilar)
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { applyTestEnv } from '../setup.js';
import {
  buildDomain,
  buildMintPermission,
  buildTypedData,
  validateExpiry,
  validateQty,
  DOMAIN_NAME,
  DOMAIN_VERSION,
  type Eip712Domain,
  type MintPermission
} from '../../src/domain/policies/Eip712Policy.js';

// Configurar entorno de test
applyTestEnv();

describe('Eip712Policy', () => {
  describe('buildDomain', () => {
    test('debe crear dominio válido con chainId y verifyingContract correctos', () => {
      const chainId = 11155111; // Sepolia
      const verifyingContract = '0x' + 'a'.repeat(40);
      
      const result = buildDomain(chainId, verifyingContract);
      
      assert.ok(result.isSuccess(), 'expected buildDomain to succeed');
      const domain = result.getValue();
      
      assert.strictEqual(domain.name, 'MintAuth', 'expected domain name to be MintAuth');
      assert.strictEqual(domain.version, '1', 'expected domain version to be 1');
      assert.strictEqual(domain.chainId, chainId, 'expected chainId to match');
      assert.strictEqual(domain.verifyingContract, verifyingContract, 'expected verifyingContract to match');
    });

    test('debe fallar con chainId inválido (0)', () => {
      const result = buildDomain(0, '0x' + 'a'.repeat(40));
      
      assert.ok(result.isFailure(), 'expected buildDomain to fail with chainId 0');
      assert.ok(result.error.includes('chainId'), 'expected error to mention chainId');
    });

    test('debe fallar con dirección malformada', () => {
      const result = buildDomain(11155111, '0xinvalid');
      
      assert.ok(result.isFailure(), 'expected buildDomain to fail with malformed address');
      assert.ok(result.error.includes('verifyingContract') || result.error.includes('dirección'), 'expected error to mention verifyingContract');
    });
  });

  describe('buildMintPermission', () => {
    test('debe crear permiso válido con parámetros correctos', () => {
      const now = Math.floor(Date.now() / 1000);
      const permission: MintPermission = {
        minter: '0x' + '1'.repeat(40),
        qty: 2,
        nonce: '0x' + 'a'.repeat(64),
        expiresAt: now + 300,
        priceWei: '0'
      };
      
      const result = buildMintPermission(permission);
      
      assert.ok(result.isSuccess(), 'expected buildMintPermission to succeed');
      const built = result.getValue();
      
      assert.strictEqual(built.minter, permission.minter, 'expected minter to match');
      assert.strictEqual(built.qty, permission.qty, 'expected qty to match');
      assert.strictEqual(built.nonce, permission.nonce, 'expected nonce to match');
      assert.strictEqual(built.expiresAt, permission.expiresAt, 'expected expiresAt to match');
      assert.strictEqual(built.priceWei, permission.priceWei, 'expected priceWei to match');
    });

    test('debe crear permiso válido con priceWei en wei', () => {
      const now = Math.floor(Date.now() / 1000);
      const permission: MintPermission = {
        minter: '0x' + '1'.repeat(40),
        qty: 1,
        nonce: '0x' + 'b'.repeat(64),
        expiresAt: now + 300,
        priceWei: '1000000000000000' // 0.001 ETH
      };
      
      const result = buildMintPermission(permission);
      
      assert.ok(result.isSuccess(), 'expected buildMintPermission to succeed with priceWei');
      assert.strictEqual(result.getValue().priceWei, permission.priceWei, 'expected priceWei to match');
    });

    test('debe fallar con qty 0', () => {
      const now = Math.floor(Date.now() / 1000);
      const permission: MintPermission = {
        minter: '0x' + '1'.repeat(40),
        qty: 0,
        nonce: '0x' + 'a'.repeat(64),
        expiresAt: now + 300,
        priceWei: '0'
      };
      
      const result = buildMintPermission(permission);
      
      assert.ok(result.isFailure(), 'expected buildMintPermission to fail with qty 0');
      assert.ok(result.error.includes('qty') || result.error.includes('cantidad'), 'expected error to mention qty');
    });

    test('debe fallar con nonce no-bytes32', () => {
      const now = Math.floor(Date.now() / 1000);
      const permission: MintPermission = {
        minter: '0x' + '1'.repeat(40),
        qty: 1,
        nonce: '0xinvalid',
        expiresAt: now + 300,
        priceWei: '0'
      };
      
      const result = buildMintPermission(permission);
      
      assert.ok(result.isFailure(), 'expected buildMintPermission to fail with invalid nonce');
      assert.ok(result.error.includes('nonce'), 'expected error to mention nonce');
    });

    test('debe fallar con expiración en el pasado', () => {
      const now = Math.floor(Date.now() / 1000);
      const permission: MintPermission = {
        minter: '0x' + '1'.repeat(40),
        qty: 1,
        nonce: '0x' + 'a'.repeat(64),
        expiresAt: now - 100, // En el pasado
        priceWei: '0'
      };
      
      const result = buildMintPermission(permission);
      
      assert.ok(result.isFailure(), 'expected buildMintPermission to fail with past expiration');
      assert.ok(result.error.includes('expir') || result.error.includes('vencid'), 'expected error to mention expiration');
    });

    test('debe fallar con priceWei vacío', () => {
      const now = Math.floor(Date.now() / 1000);
      const permission: MintPermission = {
        minter: '0x' + '1'.repeat(40),
        qty: 1,
        nonce: '0x' + 'a'.repeat(64),
        expiresAt: now + 300,
        priceWei: ''
      };
      
      const result = buildMintPermission(permission);
      
      assert.ok(result.isFailure(), 'expected buildMintPermission to fail with empty priceWei');
      assert.ok(result.error.includes('price') || result.error.includes('precio'), 'expected error to mention price');
    });
  });

  describe('buildTypedData', () => {
    test('debe producir TypedData con estructura correcta', () => {
      const domain: Eip712Domain = {
        name: 'MintAuth',
        version: '1',
        chainId: 11155111,
        verifyingContract: '0x' + 'a'.repeat(40)
      };
      
      const permission: MintPermission = {
        minter: '0x' + '1'.repeat(40),
        qty: 1,
        nonce: '0x' + 'b'.repeat(64),
        expiresAt: Math.floor(Date.now() / 1000) + 300,
        priceWei: '0'
      };
      
      const typedData = buildTypedData(domain, permission);
      
      assert.strictEqual(typedData.primaryType, 'MintPermission', 'expected primaryType to be MintPermission');
      assert.ok(typedData.types.MintPermission, 'expected MintPermission type definition');
      assert.ok(Array.isArray(typedData.types.MintPermission), 'expected MintPermission to be array');
      
      // Verificar campos esperados en MintPermission
      const mintPermissionFields = typedData.types.MintPermission.map(f => f.name);
      assert.ok(mintPermissionFields.includes('minter'), 'expected minter field');
      assert.ok(mintPermissionFields.includes('qty'), 'expected qty field');
      assert.ok(mintPermissionFields.includes('nonce'), 'expected nonce field');
      assert.ok(mintPermissionFields.includes('expiresAt'), 'expected expiresAt field');
      assert.ok(mintPermissionFields.includes('priceWei'), 'expected priceWei field');
      
      // Verificar que message es igual al permiso
      assert.deepStrictEqual(typedData.message, permission, 'expected message to equal permission');
      assert.deepStrictEqual(typedData.domain, domain, 'expected domain to match');
    });
  });

  describe('validateExpiry', () => {
    test('debe fallar con timestamp en el pasado', () => {
      const now = Math.floor(Date.now() / 1000);
      const pastTime = now - 100;
      
      const result = validateExpiry(pastTime, now);
      
      assert.ok(result.isFailure(), 'expected validateExpiry to fail with past timestamp');
      assert.ok(result.error.includes('expir') || result.error.includes('vencid'), 'expected error to mention expiration');
    });

    test('debe pasar con timestamp futuro', () => {
      const now = Math.floor(Date.now() / 1000);
      const futureTime = now + 300;
      
      const result = validateExpiry(futureTime, now);
      
      assert.ok(result.isSuccess(), 'expected validateExpiry to succeed with future timestamp');
      assert.strictEqual(result.getValue(), true, 'expected result value to be true');
    });
  });

  describe('validateQty', () => {
    test('debe fallar con qty fuera de rango (mayor al máximo)', () => {
      const result = validateQty(25, 20); // qty > maxQty
      
      assert.ok(result.isFailure(), 'expected validateQty to fail with qty > max');
      assert.ok(result.error.includes('qty') || result.error.includes('cantidad'), 'expected error to mention qty');
    });

    test('debe pasar con qty dentro del rango', () => {
      const result = validateQty(5, 20);
      
      assert.ok(result.isSuccess(), 'expected validateQty to succeed with qty within range');
      assert.strictEqual(result.getValue(), true, 'expected result value to be true');
    });

    test('debe pasar con qty igual al máximo', () => {
      const result = validateQty(20, 20);
      
      assert.ok(result.isSuccess(), 'expected validateQty to succeed with qty equal to max');
      assert.strictEqual(result.getValue(), true, 'expected result value to be true');
    });
  });
});