import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, api, unwrap, type Schemas } from '../api/client';
import { t } from '../i18n';
import { useToast } from './Toast';

type KeyWord = Schemas['KeyWord'];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The passage cut into plain text and key words (whole words only, ignoring case; longer phrases win). */
export function splitPassage(text: string, keyWords: KeyWord[]): (string | KeyWord)[] {
  const words = keyWords.filter((k) => k.word.trim()).sort((a, b) => b.word.length - a.word.length);
  if (words.length === 0) return [text];
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${words.map((k) => escape(k.word)).join('|')})(?![\\p{L}\\p{N}])`,
    'giu',
  );
  const parts: (string | KeyWord)[] = [];
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    const at = m.index;
    if (at > last) parts.push(text.slice(last, at));
    const key = words.find((k) => k.word.toLowerCase() === m[0].toLowerCase())!;
    parts.push({ ...key, word: m[0] });
    last = at + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** The sentence of the passage a word first appears in, as an example. */
export function sentenceWith(text: string, word: string): string | null {
  const lower = word.toLowerCase();
  const sentence = text
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    .find((s) => s.toLowerCase().includes(lower));
  return sentence && sentence.length <= 300 ? sentence : null;
}

/** A selection worth adding: a word or short phrase. */
function selectedPhrase(box: HTMLElement | null): string | null {
  const selection = document.getSelection();
  if (!box || !selection || selection.isCollapsed || !box.contains(selection.anchorNode)) return null;
  const text = selection
    .toString()
    .trim()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  return text && text.length <= 60 && text.split(/\s+/).length <= 5 ? text : null;
}

/**
 * A reading text with its key words highlighted. Tapping one shows what it means; students can add it, or any word
 * they select, to their vocabulary list.
 */
export function Passage({
  text,
  keyWords,
  exerciseId,
  canAdd,
}: {
  text: string;
  keyWords: KeyWord[];
  exerciseId: string;
  canAdd: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<KeyWord | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const parts = useMemo(() => splitPassage(text, keyWords), [text, keyWords]);

  useEffect(() => {
    if (!canAdd) return;
    const onChange = () => {
      const phrase = selectedPhrase(box.current);
      if (phrase) setSelected(phrase);
    };
    document.addEventListener('selectionchange', onChange);
    return () => document.removeEventListener('selectionchange', onChange);
  }, [canAdd]);

  const card: KeyWord | null = selected ? { word: selected, meaning: matchingMeaning(selected, keyWords) } : open;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="passage" ref={box}>
        {parts.map((p, i) =>
          typeof p === 'string' ? (
            p
          ) : (
            <button
              key={i}
              type="button"
              className={`kw${open?.word.toLowerCase() === p.word.toLowerCase() ? ' open' : ''}`}
              aria-expanded={open?.word.toLowerCase() === p.word.toLowerCase()}
              onClick={() => {
                setSelected(null);
                setOpen((o) => (o?.word.toLowerCase() === p.word.toLowerCase() ? null : p));
              }}
            >
              {p.word}
            </button>
          ),
        )}
      </div>
      {keyWords.length > 0 && !card && (
        <p className="small muted" style={{ margin: 0 }}>
          {canAdd
            ? t(
                'Highlighted words are worth learning at this level. Tap one to see what it means, or select any word to add it to your vocabulary.',
              )
            : 'Highlighted: the key words. Students tap them to see the meaning and add them to their vocabulary.'}
        </p>
      )}
      {card && (
        <WordCard
          word={card}
          example={sentenceWith(text, card.word)}
          exerciseId={exerciseId}
          canAdd={canAdd}
          onClose={() => {
            setOpen(null);
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}

function matchingMeaning(phrase: string, keyWords: KeyWord[]): string | null {
  return keyWords.find((k) => k.word.toLowerCase() === phrase.toLowerCase())?.meaning ?? null;
}

/** The student's words, to show which ones are already on the list. */
export function useMyWords(enabled: boolean) {
  return useQuery({
    queryKey: ['vocabulary', 'me', 'all'],
    queryFn: () =>
      unwrap(api.GET('/v1/students/{id}/vocabulary', { params: { path: { id: 'me' }, query: { limit: 200 } } })),
    enabled,
  });
}

function WordCard({
  word,
  example,
  exerciseId,
  canAdd,
  onClose,
}: {
  word: KeyWord;
  example: string | null;
  exerciseId: string;
  canAdd: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const client = useQueryClient();
  const mine = useMyWords(canAdd);
  const saved = (mine.data?.items ?? []).some((w) => w.word.toLowerCase() === word.word.toLowerCase());
  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/students/{id}/vocabulary', {
          params: { path: { id: 'me' } },
          body: { word: word.word, meaning: word.meaning ?? null, example, exercise_id: exerciseId },
        }),
      ),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['vocabulary'] });
      toast.ok(t('Added to your vocabulary'));
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        client.invalidateQueries({ queryKey: ['vocabulary'] });
        toast.ok(t('Already in your vocabulary'));
      } else toast.fail(err);
    },
  });
  return (
    <div className="card word-card" role="dialog" aria-label={word.word}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b className="word">{word.word}</b>
          {word.meaning && <p style={{ margin: '4px 0 0' }}>{word.meaning}</p>}
        </div>
        <button type="button" className="link-btn small" onClick={onClose} aria-label={t('Close')}>
          ✕
        </button>
      </div>
      {canAdd &&
        (saved ? (
          <span className="badge green">✓ {t('In your vocabulary')}</span>
        ) : (
          <button
            type="button"
            className="btn small"
            disabled={add.isPending || mine.isPending}
            onClick={() => add.mutate()}
          >
            + {t('Add to my vocabulary')}
          </button>
        ))}
    </div>
  );
}
