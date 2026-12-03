import { useSyncExternalStore } from 'react';
import { PL } from './pl';

/**
 * The interface language. Text is written in English in the code and wrapped in `t()`; the Polish is in `pl.ts`,
 * keyed by the English (a test checks every key has its translation). Exercise content stays as written: it is
 * English practice.
 */
export type Lang = 'en' | 'pl';
export const LANGS: { value: Lang; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'pl', label: 'Polski' },
];

const STORAGE_KEY = 'ecm.lang';
const listeners = new Set<() => void>();

function stored(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'pl' ? 'pl' : 'en';
  } catch {
    return 'en';
  }
}

let current: Lang = stored();

export function getLang(): Lang {
  return current;
}

/** Switches the interface language (remembered on this device, for the sign-in page). */
export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Private mode: the language still applies until the page is reloaded.
  }
  document.documentElement.lang = lang;
  listeners.forEach((l) => l());
}

/** The language, re-rendering when it changes. */
export function useLang(): Lang {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getLang,
    () => 'en' as Lang,
  );
}

type Vars = Record<string, string | number>;

function fill(text: string, vars?: Vars): string {
  return vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;
}

/** `t('Submitted {date}', { date })`: the text in the current language. */
export function t(en: string, vars?: Vars): string {
  const pl = current === 'pl' ? PL[en] : undefined;
  return fill(typeof pl === 'string' ? pl : en, vars);
}

/**
 * A count with its noun: `tn(3, '{n} answer', '{n} answers')`. Polish has three forms (1, 2–4, 5+), given in
 * `pl.ts` under the English plural as `[one, few, many]`.
 */
export function tn(n: number, one: string, other: string, vars?: Vars): string {
  const all = { n, ...vars };
  if (current === 'pl') {
    const forms = PL[other];
    if (Array.isArray(forms)) return fill(forms[polishForm(n)], all);
  }
  return fill(n === 1 ? one : other, all);
}

function polishForm(n: number): 0 | 1 | 2 {
  if (n === 1) return 0;
  const tens = n % 100;
  return n % 10 >= 2 && n % 10 <= 4 && (tens < 12 || tens > 14) ? 1 : 2;
}

/** The locale for dates and language names. */
export function locale(): string {
  return current === 'pl' ? 'pl-PL' : 'en-GB';
}
