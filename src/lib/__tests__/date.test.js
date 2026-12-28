import { describe, it, expect } from 'vitest';
import {
  formatShortDate,
  getLocalDateISO,
  getMonthDateRange,
  getMonthName,
} from '@/lib/date';

describe('date utils', () => {
  it('formats local date ISO without UTC day-rollover bug', () => {
    // 23:45 hora local del 18 de diciembre de 2026
    const lateNight = new Date(2026, 11, 18, 23, 45, 0);
    expect(getLocalDateISO(lateNight)).toBe('2026-12-18');

    const janFirst = new Date(2026, 0, 1, 0, 5, 0);
    expect(getLocalDateISO(janFirst)).toBe('2026-01-01');
  });

  it('computes exact month date ranges including leap years', () => {
    expect(getMonthDateRange(2024, 2)).toEqual({
      startDate: '2024-02-01',
      endDate: '2024-02-29',
    });
    expect(getMonthDateRange(2026, 2)).toEqual({
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    });
    expect(getMonthDateRange(2026, 4)).toEqual({
      startDate: '2026-04-01',
      endDate: '2026-04-30',
    });
  });

  it('returns Spanish month names and formats short dates safely', () => {
    expect(getMonthName(1)).toBe('Enero');
    expect(getMonthName(12)).toBe('Diciembre');
    expect(getMonthName(99)).toBe('');

    expect(formatShortDate('2026-12-18')).toContain('18');
    expect(formatShortDate('')).toBe('');
    expect(formatShortDate(null)).toBe('');
  });
});
