import type { Schemas } from './api/client';

export type Flashcard = Schemas['Flashcard'];
export type FlashcardTopic = Schemas['FlashcardTopic'];
export type FlashcardInput = Schemas['FlashcardInput'];
export type TrainingSettings = Required<Schemas['TrainingSettings']>;

export const DEFAULT_SETTINGS: TrainingSettings = {
  topics: [],
  levels: [],
  cards: 'all',
  count: 20,
  direction: 'front',
  mode: 'flip',
};

/** How many cards fit each choice of `cards`, in the chosen topics and levels (none chosen means all). */
export function countCards(rows: FlashcardTopic[], { topics, levels }: Pick<TrainingSettings, 'topics' | 'levels'>) {
  const wanted = new Set(topics.map((topic) => topic.toLowerCase()));
  const total = { all: 0, new: 0, due: 0, hard: 0 };
  for (const row of rows) {
    if (wanted.size > 0 && !wanted.has(row.topic.toLowerCase())) continue;
    if (levels.length > 0 && !(row.level && levels.includes(row.level))) continue;
    total.all += row.cards;
    total.new += row.new;
    total.due += row.due;
    total.hard += row.hard;
  }
  return total;
}

/** Case, spacing, typographic quotes and punctuation at the ends don't count. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019`\u00b4]/g, "'")
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.,!?;:"\u201c\u201d\u201e]+|[\s.,!?;:"\u201c\u201d\u201e]+$/g, '');
}

/**
 * Whether a typed answer is right: the whole side of the card, or any one of the answers it lists with `;`, `/` or
 * `,`. A note in brackets and a leading "to", "a", "an" or "the" may be left out.
 */
export function accepts(expected: string, given: string): boolean {
  const bare = (s: string) => normalize(s).replace(/^(to|an?|the) (?=.)/, '');
  const answer = bare(given);
  if (!answer) return false;
  const without = expected.replace(/\([^)]*\)/g, ' ');
  return [expected, without, ...expected.split(/[;/,]/), ...without.split(/[;/,]/)].some((s) => bare(s) === answer);
}

export function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** One question: a side of the card, the other side as its answer, and options to choose from. */
export interface Question {
  card: Flashcard;
  ask: string;
  answer: string;
  /** Whether the English side is the question. */
  english: boolean;
  options: string[];
}

/** Turns drawn cards into questions. Options are other cards' answers, never two that read the same. */
export function makeQuestions(cards: Flashcard[], others: Flashcard[], settings: TrainingSettings): Question[] {
  return cards.map((card) => {
    const english = settings.direction === 'mixed' ? Math.random() < 0.5 : settings.direction === 'front';
    const [ask, answer] = english ? [card.front, card.back] : [card.back, card.front];
    const options = [answer];
    if (settings.mode === 'choose') {
      for (const other of shuffle([...cards, ...others])) {
        if (options.length === 4) break;
        const [otherAsk, text] = english ? [other.front, other.back] : [other.back, other.front];
        // A card with the same question would be a second right answer.
        if (normalize(otherAsk) === normalize(ask)) continue;
        if (options.every((o) => normalize(o) !== normalize(text))) options.push(text);
      }
    }
    return { card, ask, answer, english, options: shuffle(options) };
  });
}

/**
 * Cards from pasted lines: `front | back | example` (the example is optional), or the same columns copied from a
 * spreadsheet. `bad` has the numbers of lines without both sides.
 */
export function parseCards(text: string): {
  cards: Pick<FlashcardInput, 'front' | 'back' | 'example'>[];
  bad: number[];
} {
  const cards: Pick<FlashcardInput, 'front' | 'back' | 'example'>[] = [];
  const bad: number[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const [front, back, example] = line.split(line.includes('\t') ? '\t' : '|').map((s) => s.trim());
    if (front && back) cards.push({ front, back, example: example || null });
    else bad.push(i + 1);
  });
  return { cards, bad };
}
