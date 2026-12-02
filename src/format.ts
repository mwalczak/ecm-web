import type { Level } from './api/client';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** "2 Dec 2026"; this year's dates without the year. */
export function formatDate(iso: string, now = new Date()): string {
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return date.getFullYear() === now.getFullYear() ? shortDate.format(date) : dateFormat.format(date);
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
  if (days === 0) return { text: 'due today', overdue: false };
  if (days === 1) return { text: 'due tomorrow', overdue: false };
  if (days > 1) return { text: days <= 14 ? `due in ${days} days` : `due ${formatDate(dueOn, now)}`, overdue: false };
  return { text: days === -1 ? '1 day overdue' : `${-days} days overdue`, overdue: true };
}

/** "mixed-conditional" → "Mixed conditional". */
export function skillName(skill: string): string {
  const words = skill.replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A display name: the name, or the e-mail's local part. */
export function displayName(user: { name?: string | null; email?: string }): string {
  return user.name || user.email?.split('@')[0] || 'Unnamed';
}
