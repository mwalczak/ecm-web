import { describe, expect, it } from 'vitest';
import {
  accepts,
  countCards,
  DEFAULT_SETTINGS,
  makeQuestions,
  parseCards,
  type Flashcard,
  type FlashcardTopic,
} from './flashcards';

function card(front: string, back: string): Flashcard {
  const at = '2026-12-27T10:00:00Z';
  return { id: front, topic: 'Travel', front, back, reviews: 0, lapses: 0, created_at: at, updated_at: at };
}

describe('flash cards', () => {
  it('counts the cards of the chosen topics and levels', () => {
    const rows: FlashcardTopic[] = [
      { topic: 'Travel', level: 'A2', cards: 5, new: 3, due: 1, hard: 1 },
      { topic: 'Travel', level: 'B1', cards: 4, new: 4, due: 0, hard: 0 },
      { topic: 'Work', level: null, cards: 2, new: 0, due: 2, hard: 0 },
    ];
    expect(countCards(rows, { topics: [], levels: [] })).toEqual({ all: 11, new: 7, due: 3, hard: 1 });
    expect(countCards(rows, { topics: ['travel'], levels: ['A2'] })).toEqual({ all: 5, new: 3, due: 1, hard: 1 });
    expect(countCards(rows, { topics: ['Work'], levels: ['A2'] }).all).toBe(0);
  });

  it('accepts typed answers', () => {
    expect(accepts('karta pokładowa', '  Karta  pokładowa. ')).toBe(true);
    expect(accepts('bilet; mandat', 'mandat')).toBe(true);
    expect(accepts('to put off (a meeting)', 'put off')).toBe(true);
    expect(accepts("don't", 'don’t')).toBe(true);
    expect(accepts('to', 'to')).toBe(true);
    expect(accepts('bilet', 'karta')).toBe(false);
    expect(accepts('bilet', ' ')).toBe(false);
    expect(accepts('bilet;', '')).toBe(false);
  });

  it('makes options from other cards, without a second right answer', () => {
    const cards = [card('ticket', 'bilet')];
    const others = [
      card('fare', 'Bilet'),
      card('ticket', 'mandat'),
      card('delay', 'opóźnienie'),
      card('gate', 'bramka'),
    ];
    const [q] = makeQuestions(cards, others, { ...DEFAULT_SETTINGS, mode: 'choose' });
    expect([...q!.options].sort()).toEqual(['bilet', 'bramka', 'opóźnienie']);
    const [back] = makeQuestions(cards, others, { ...DEFAULT_SETTINGS, direction: 'back' });
    expect([back!.ask, back!.answer, back!.english]).toEqual(['bilet', 'ticket', false]);
  });

  it('reads pasted cards', () => {
    expect(parseCards('ticket | bilet\n\ngate\tbramka\tGo to gate 5.\nonly this\n| x')).toEqual({
      cards: [
        { front: 'ticket', back: 'bilet', example: null },
        { front: 'gate', back: 'bramka', example: 'Go to gate 5.' },
      ],
      bad: [4, 5],
    });
  });
});
