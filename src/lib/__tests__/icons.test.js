import { describe, it, expect } from 'vitest';
import {
  ACCOUNT_ICON_KEYS,
  EXPENSE_ICON_KEYS,
  GOAL_ICON_KEYS,
  INCOME_ICON_KEYS,
  VALID_ICON_KEYS,
  getIconLabel,
  resolveIconKey,
} from '@/lib/icons';

describe('monochrome icon registry', () => {
  it('maps legacy database emojis to monochrome Lucide icon keys', () => {
    expect(resolveIconKey('🏦')).toBe('landmark');
    expect(resolveIconKey('💵')).toBe('banknote');
    expect(resolveIconKey('💳')).toBe('credit-card');
    expect(resolveIconKey('🍔')).toBe('utensils');
    expect(resolveIconKey('🚗')).toBe('car');
    expect(resolveIconKey('🛡️')).toBe('shield');
    expect(resolveIconKey('🎯')).toBe('target');
  });

  it('returns valid Lucide icon keys as-is and falls back cleanly on unknown values', () => {
    expect(resolveIconKey('wallet')).toBe('wallet');
    expect(resolveIconKey('  utensils  ')).toBe('utensils');
    expect(resolveIconKey('unknown-icon', 'wallet')).toBe('wallet');
    expect(resolveIconKey(null, 'target')).toBe('target');
  });

  it('provides non-empty icon catalogs and Spanish labels for every valid icon', () => {
    expect(ACCOUNT_ICON_KEYS.length).toBeGreaterThan(0);
    expect(INCOME_ICON_KEYS.length).toBeGreaterThan(0);
    expect(EXPENSE_ICON_KEYS.length).toBeGreaterThan(0);
    expect(GOAL_ICON_KEYS.length).toBeGreaterThan(0);

    for (const key of VALID_ICON_KEYS) {
      const label = getIconLabel(key);
      expect(label).toBeTruthy();
      expect(label).not.toBe('Icono');
    }
    expect(getIconLabel('landmark')).toBe('Banco');
    expect(getIconLabel('utensils')).toBe('Alimentación');
  });
});
