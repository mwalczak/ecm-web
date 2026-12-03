import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { setLang, t, tn } from './i18n';
import { PL } from './pl';

/** Every `t('…')` and `tn(n, '…', '…')` text in the source. */
function texts(): { single: Set<string>; plural: Set<string> } {
  const single = new Set<string>();
  const plural = new Set<string>();
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const path = join(dir, f);
      return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(f) && !f.endsWith('.test.ts') ? [path] : [];
    });
  const str = String.raw`(?:'([^'\n]*)'|"([^"\n]*)")`;
  for (const file of files('src')) {
    const source = readFileSync(file, 'utf8');
    for (const m of source.matchAll(new RegExp(String.raw`\bt\(\s*${str}`, 'g'))) single.add(m[1] ?? m[2]!);
    for (const m of source.matchAll(new RegExp(String.raw`\btn\(\s*[^,]+,\s*${str},\s*${str}`, 'g')))
      plural.add(m[3] ?? m[4]!);
  }
  return { single, plural };
}

describe('i18n', () => {
  it('has Polish for every text, and nothing else', () => {
    const { single, plural } = texts();
    expect(single.size).toBeGreaterThan(50);
    const missing = [...single].filter((s) => typeof PL[s] !== 'string');
    const missingPlural = [...plural].filter((s) => !Array.isArray(PL[s]));
    const unused = Object.keys(PL).filter((k) => !single.has(k) && !plural.has(k));
    expect({ missing, missingPlural, unused }).toEqual({ missing: [], missingPlural: [], unused: [] });
  });

  it('keeps placeholders', () => {
    for (const [en, pl] of Object.entries(PL)) {
      const want = [...en.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
      for (const form of Array.isArray(pl) ? pl : [pl]) {
        expect([...form.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort(), en).toEqual(want);
      }
    }
  });

  it('translates and declines', () => {
    setLang('pl');
    expect(t('Sign out')).toBe('Wyloguj się');
    expect([1, 2, 5, 12, 22].map((n) => tn(n, '{n} answer', '{n} answers'))).toEqual([
      '1 odpowiedź',
      '2 odpowiedzi',
      '5 odpowiedzi',
      '12 odpowiedzi',
      '22 odpowiedzi',
    ]);
    expect([1, 3, 5, 24].map((n) => tn(n, '{n} question', '{n} questions'))).toEqual([
      '1 pytanie',
      '3 pytania',
      '5 pytań',
      '24 pytania',
    ]);
    setLang('en');
    expect(t('Sign out')).toBe('Sign out');
    expect(tn(2, '{n} answer', '{n} answers')).toBe('2 answers');
  });
});
