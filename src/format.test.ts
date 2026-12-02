import { describe, expect, it } from 'vitest';
import { dueLabel, formatDate, levelRange, percent, skillName } from './format';

describe('format', () => {
  const now = new Date('2026-12-02T10:00:00');

  it('formats dates, dropping this year', () => {
    expect(formatDate('2026-12-10', now)).toBe('10 Dec');
    expect(formatDate('2025-01-05T12:00:00Z', now)).toBe('5 Jan 2025');
  });

  it('describes due dates', () => {
    expect(dueLabel('2026-12-02', now)).toEqual({ text: 'due today', overdue: false });
    expect(dueLabel('2026-12-03', now)).toEqual({ text: 'due tomorrow', overdue: false });
    expect(dueLabel('2026-12-07', now)).toEqual({ text: 'due in 5 days', overdue: false });
    expect(dueLabel('2026-11-30', now)).toEqual({ text: '2 days overdue', overdue: true });
  });

  it('formats levels, percentages and skills', () => {
    expect(levelRange('C1', 'C2')).toBe('C1–C2');
    expect(levelRange('B2', null)).toBe('B2');
    expect(percent(0.666)).toBe('67%');
    expect(percent(null)).toBe('–');
    expect(skillName('mixed-conditional')).toBe('Mixed conditional');
  });
});
