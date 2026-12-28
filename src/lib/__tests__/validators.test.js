import { describe, it, expect } from 'vitest';
import {
  sanitizeText,
  validateAmount,
  validateDate,
  validateEmail,
  validateTransfer,
} from '@/lib/validators';

describe('validators', () => {
  describe('sanitizeText', () => {
    it('trims whitespace, removes control characters and enforces lengths', () => {
      expect(sanitizeText('  Salario\u0000 mensual  ')).toEqual({
        isValid: true,
        value: 'Salario mensual',
        error: null,
      });
      expect(sanitizeText('   ').isValid).toBe(false);
      expect(sanitizeText('abcdef', { maxLen: 5 }).isValid).toBe(false);
    });
  });

  describe('validateAmount', () => {
    it('supports Spanish comma decimals, mixed thousands separators and numeric inputs', () => {
      expect(validateAmount('10,50')).toEqual({ isValid: true, value: 10.5, error: null });
      expect(validateAmount('10,5')).toEqual({ isValid: true, value: 10.5, error: null });
      expect(validateAmount('1.250,50')).toEqual({ isValid: true, value: 1250.5, error: null });
      expect(validateAmount('1,250.50')).toEqual({ isValid: true, value: 1250.5, error: null });
      expect(validateAmount('1,000')).toEqual({ isValid: true, value: 1000, error: null });
      expect(validateAmount('1.000.000')).toEqual({ isValid: true, value: 1000000, error: null });
      expect(validateAmount(42.126)).toEqual({ isValid: true, value: 42.13, error: null });
    });

    it('rejects trailing garbage, invalid separator combinations and out-of-range values', () => {
      expect(validateAmount('123abc').isValid).toBe(false);
      expect(validateAmount('10,,5').isValid).toBe(false);
      expect(validateAmount('1.2.3').isValid).toBe(false);
      expect(validateAmount('').isValid).toBe(false);
      expect(validateAmount(0).isValid).toBe(false);
      expect(validateAmount(0, { allowZero: true }).isValid).toBe(true);
      expect(validateAmount(-50).isValid).toBe(false);
      expect(validateAmount(-50, { allowNegative: true }).isValid).toBe(true);
      expect(validateAmount(1000000000).isValid).toBe(false);
    });
  });

  describe('validateDate', () => {
    it('rejects nonexistent calendar dates instead of rolling over', () => {
      expect(validateDate('2026-02-31').isValid).toBe(false);
      expect(validateDate('2025-02-29').isValid).toBe(false);
      expect(validateDate('2026-04-31').isValid).toBe(false);
      expect(validateDate('2024-02-29')).toEqual({
        isValid: true,
        value: '2024-02-29',
        error: null,
      });
      expect(validateDate('1969-12-31').isValid).toBe(false);
      expect(validateDate('2040-01-01').isValid).toBe(false);
    });
  });

  describe('validateTransfer', () => {
    it('blocks same-account and cross-currency transfers', () => {
      expect(validateTransfer('acc-1', 'acc-1', 'USD', 'USD').isValid).toBe(false);
      expect(validateTransfer('acc-1', 'acc-2', 'USD', 'COP').isValid).toBe(false);
      expect(validateTransfer('acc-1', 'acc-2', 'USD', 'USD').isValid).toBe(true);
      expect(validateTransfer('acc-1', '').isValid).toBe(false);
    });
  });

  describe('validateEmail', () => {
    it('normalizes valid emails and rejects malformed ones', () => {
      expect(validateEmail('  USER@Example.COM ')).toEqual({
        isValid: true,
        value: 'user@example.com',
        error: null,
      });
      expect(validateEmail('bad-email').isValid).toBe(false);
      expect(validateEmail('').isValid).toBe(false);
    });
  });
});
