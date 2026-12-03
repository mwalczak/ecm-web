import type { Level } from './api/client';
import { locale, t, tn } from './i18n';

const formats = new Map<string, Intl.DateTimeFormat>();
function dateFormat(withYear: boolean): Intl.DateTimeFormat {
  const key = `${locale()} ${withYear}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale(), {
      day: 'numeric',
      month: 'short',
      ...(withYear && { year: 'numeric' }),
    });
    formats.set(key, format);
  }
  return format;
}

/** "2 Dec 2026"; this year's dates without the year. */
export function formatDate(iso: string, now = new Date()): string {
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return dateFormat(date.getFullYear() !== now.getFullYear()).format(date);
}

/** "C1" or "C1–C2". */
export function levelRange(level: Level, max?: Level | null): string {
  return max && max !== level ? `${level}–${max}` : level;
}

/** 0.67 → "67%"; null → "–". */
export function percent(value: number | null | undefined): string {
  return value == null ? '–' : `${Math.round(value * 100)}%`;
}

/** A due date relative to today: "due today", "due in 3 days", "2 days overdue". */
export function dueLabel(dueOn: string, now = new Date()): { text: string; overdue: boolean } {
  const due = new Date(`${dueOn}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (days === 0) return { text: t('due today'), overdue: false };
  if (days === 1) return { text: t('due tomorrow'), overdue: false };
  if (days > 1) {
    const text =
      days <= 14 ? tn(days, 'due in {n} day', 'due in {n} days') : t('due {date}', { date: formatDate(dueOn, now) });
    return { text, overdue: false };
  }
  return { text: tn(-days, '{n} day overdue', '{n} days overdue'), overdue: true };
}

/** "mixed-conditional" → "Mixed conditional". */
export function skillName(skill: string): string {
  const words = skill.replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A display name. E-mail addresses are never shown in its place. */
export function displayName(user: { name?: string | null }): string {
  return user.name || t('No name');
}
