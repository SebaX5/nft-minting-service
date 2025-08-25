/**
 * Pruebas unitarias para AllowlistPolicy y MerkleProof
 * 
 * Ejecutar con:
 * - npx tsx --test test/unit/AllowlistPolicy.spec.ts
 * - node --test dist/test/unit/AllowlistPolicy.spec.js (tras compilar)
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { applyTestEnv } from '../setup.js';
import {
  validateProofShape,
  canMintWithAllowlist,
  normalizeWalletForLeaf,
  deriveLeafInput
} from '../../src/domain/policies/AllowlistPolicy.js';
import { MerkleProof } from '../../src/domain/value-objects/MerkleProof.js';
import { WalletAddress } from '../../src/domain/value-objects/WalletAddress.js';

// Configurar entorno de test
applyTestEnv();

describe('AllowlistPolicy', () => {
  describe('MerkleProof.create', () => {
    test('debe crear MerkleProof válido con root bytes32 y proof vacío', () => {
      const result = MerkleProof.create({
        root: '0x' + 'a'.repeat(64),
        proof: []
      });
      
      assert.ok(result.isSuccess(), 'expected MerkleProof.create to succeed with empty proof');
      const merkleProof = result.getValue();
      
      assert.strictEqual(merkleProof.getRoot(), '0x' + 'a'.repeat(64), 'expected root to match');
      assert.strictEqual(merkleProof.size(), 0, 'expected proof size to be 0');
      assert.ok(merkleProof.isEmpty(), 'expected proof to be empty');
    });

    test('debe crear MerkleProof válido con proof no vacío', () => {
      const proof = [
        '0x' + 'b'.repeat(64),
        '0x' + 'c'.repeat(64)
      ];
      
      const result = MerkleProof.create({
        root: '0x' + 'a'.repeat(64),
        proof
      });
      
      assert.ok(result.isSuccess(), 'expected MerkleProof.create to succeed with non-empty proof');
      const merkleProof = result.getValue();
      
      assert.strictEqual(merkleProof.size(), 2, 'expected proof size to be 2');
      assert.ok(!merkleProof.isEmpty(), 'expected proof to not be empty');
    });

    test('debe fallar con elemento no-bytes32 en proof', () => {
      const result = MerkleProof.create({
        root: '0x' + 'a'.repeat(64),
        proof: ['0xinvalid']
      });
      
      assert.ok(result.isFailure(), 'expected MerkleProof.create to fail with invalid proof element');
      assert.ok(result.error.includes('bytes32') || result.error.includes('formato'), 'expected error to mention format');
    });

    test('debe fallar con root inválido', () => {
      const result = MerkleProof.create({
        root: '0xinvalid',
        proof: []
      });
      
      assert.ok(result.isFailure(), 'expected MerkleProof.create to fail with invalid root');
      assert.ok(result.error.includes('root') || result.error.includes('bytes32'), 'expected error to mention root or format');
    });
  });

  describe('validateProofShape', () => {
    test('debe validar VO válido', () => {
      const merkleProofResult = MerkleProof.create({
        root: '0x' + 'a'.repeat(64),
        proof: ['0x' + 'b'.repeat(64)]
      });
      
      assert.ok(merkleProofResult.isSuccess(), 'expected MerkleProof creation to succeed');
      const merkleProof = merkleProofResult.getValue();
      
      const result = validateProofShape(merkleProof);
      
      assert.ok(result.isSuccess(), 'expected validateProofShape to succeed with valid VO');
      assert.strictEqual(result.getValue(), true, 'expected result value to be true');
    });

    test('debe fallar con proof vacío (para allowlist)', () => {
      const merkleProofResult = MerkleProof.create({
        root: '0x' + 'a'.repeat(64),
        proof: []
      });
      
      assert.ok(merkleProofResult.isSuccess(), 'expected MerkleProof creation to succeed');
      const merkleProof = merkleProofResult.getValue();
      
      const result = validateProofShape(merkleProof);
      
      assert.ok(result.isFailure(), 'expected validateProofShape to fail with empty proof');
      assert.ok(result.error.includes('vacía') || result.error.includes('empty'), 'expected error to mention empty');
    });
  });

  describe('normalizeWalletForLeaf', () => {
    test('debe convertir dirección mayúsculas a minúsculas', () => {
      const upperCaseAddress = '0x' + 'A'.repeat(40);
      const result = normalizeWalletForLeaf(upperCaseAddress);
      
      assert.ok(result.isSuccess(), 'expected normalizeWalletForLeaf to succeed');
      const normalized = result.getValue();
      
      assert.strictEqual(normalized, upperCaseAddress.toLowerCase(), 'expected address to be lowercase');
      assert.ok(normalized.startsWith('0x'), 'expected normalized address to start with 0x');
    });

    test('debe mantener dirección ya en minúsculas', () => {
      const lowerCaseAddress = '0x' + 'a'.repeat(40);
      const result = normalizeWalletForLeaf(lowerCaseAddress);
      
      assert.ok(result.isSuccess(), 'expected normalizeWalletForLeaf to succeed');
      assert.strictEqual(result.getValue(), lowerCaseAddress, 'expected address to remain unchanged');
    });

    test('debe fallar con string inválido', () => {
      const result = normalizeWalletForLeaf('0xinvalid');
      
      assert.ok(result.isFailure(), 'expected normalizeWalletForLeaf to fail with invalid address');
      assert.ok(result.error.includes('dirección') || result.error.includes('address'), 'expected error to mention address');
    });
  });

  describe('deriveLeafInput', () => {
    test('debe devolver cadena base esperada (dirección en minúsculas)', () => {
      const walletResult = WalletAddress.create('0x' + 'A'.repeat(40));
      assert.ok(walletResult.isSuccess(), 'expected WalletAddress creation to succeed');
      
      const wallet = walletResult.getValue();
      const leafInput = deriveLeafInput(wallet);
      
      assert.strictEqual(leafInput, ('0x' + 'A'.repeat(40)).toLowerCase(), 'expected leaf input to be lowercase address');
      assert.ok(leafInput.startsWith('0x'), 'expected leaf input to start with 0x');
    });
  });

  describe('canMintWithAllowlist', () => {
    test('debe devolver ok cuando enabled=false aunque hasValidProof=false', () => {
      const result = canMintWithAllowlist({
        cfg: { enabled: false },
        hasValidProof: false
      });
      
      assert.ok(result.isSuccess(), 'expected canMintWithAllowlist to succeed when disabled');
      assert.strictEqual(result.getValue(), true, 'expected result value to be true');
    });

    test('debe devolver error cuando enabled=true y hasValidProof=false', () => {
      const result = canMintWithAllowlist({
        cfg: { enabled: true },
        hasValidProof: false
      });
      
      assert.ok(result.isFailure(), 'expected canMintWithAllowlist to fail when enabled but no valid proof');
      assert.ok(result.error.includes('allowlist') || result.error.includes('prueba'), 'expected error to mention allowlist or proof');
    });

    test('debe devolver ok cuando enabled=true y hasValidProof=true', () => {
      const result = canMintWithAllowlist({
        cfg: { enabled: true },
        hasValidProof: true
      });
      
      assert.ok(result.isSuccess(), 'expected canMintWithAllowlist to succeed when enabled and valid proof');
      assert.strictEqual(result.getValue(), true, 'expected result value to be true');
    });

    test('debe usar configuración por defecto (enabled=true) sin cfg', () => {
      const result = canMintWithAllowlist({
        hasValidProof: true
      });
      
      assert.ok(result.isSuccess(), 'expected canMintWithAllowlist to succeed with default config and valid proof');
      assert.strictEqual(result.getValue(), true, 'expected result value to be true');
    });

    test('debe fallar con configuración por defecto y hasValidProof=false', () => {
      const result = canMintWithAllowlist({
        hasValidProof: false
      });
      
      assert.ok(result.isFailure(), 'expected canMintWithAllowlist to fail with default config and no valid proof');
      assert.ok(result.error.includes('allowlist') || result.error.includes('prueba'), 'expected error to mention allowlist or proof');
    });
  });
});