import { describe, expect, it } from 'vitest';
import { sentenceWith, splitPassage } from './components/Passage';
import { parseKeyWords } from './pages/ExerciseFormPage';

describe('key words', () => {
  it('finds whole words, ignoring case, longest first', () => {
    const parts = splitPassage('Miners look forward to Barbórka. A miner looks…', [
      { word: 'miner', meaning: 'górnik' },
      { word: 'look forward to', meaning: null },
      { word: 'Barbórka', meaning: 'St Barbara’s Day' },
    ]);
    expect(parts.map((p) => (typeof p === 'string' ? p : `[${p.word}]`)).join('')).toBe(
      'Miners [look forward to] [Barbórka]. A [miner] looks…',
    );
  });

  it('takes the sentence a word is in as an example', () => {
    expect(sentenceWith('It was cold. She was reluctant to go out! Then…', 'reluctant')).toBe(
      'She was reluctant to go out!',
    );
  });

  it('reads "word — meaning" lines', () => {
    expect(parseKeyWords('reluctant — not wanting\nthrive: grow well\n\nwell-known\nshaft - a deep hole')).toEqual([
      { word: 'reluctant', meaning: 'not wanting' },
      { word: 'thrive', meaning: 'grow well' },
      { word: 'well-known', meaning: null },
      { word: 'shaft', meaning: 'a deep hole' },
    ]);
  });
});
