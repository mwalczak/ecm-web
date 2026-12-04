import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

/** The whole word at a text position (letters, digits, apostrophes and hyphens inside it), or null. */
export function wordAround(text: string, offset: number): { start: number; end: number } | null {
  const isWord = (ch: string | undefined) => !!ch && /[\p{L}\p{N}'’-]/u.test(ch);
  let start = offset;
  let end = offset;
  while (start > 0 && isWord(text[start - 1])) start--;
  while (end < text.length && isWord(text[end])) end++;
  // Trim apostrophes and hyphens at the edges ('tis → tis, rock- → rock).
  while (start < end && /['’-]/.test(text.charAt(start))) start++;
  while (end > start && /['’-]/.test(text.charAt(end - 1))) end--;
  return end > start && /\p{L}/u.test(text.slice(start, end)) ? { start, end } : null;
}

/** The word under a tap in the passage, with its position on screen. */
function wordAt(x: number, y: number, box: HTMLElement): { word: string; rect: DOMRect } | null {
  type CaretDoc = Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  const doc = document as CaretDoc;
  let node: Node | null = null;
  let offset = 0;
  if (doc.caretPositionFromPoint) {
    const pos = doc.caretPositionFromPoint(x, y);
    if (pos) [node, offset] = [pos.offsetNode, pos.offset];
  } else if (document.caretRangeFromPoint) {
    const range = document.caretRangeFromPoint(x, y);
    if (range) [node, offset] = [range.startContainer, range.startOffset];
  }
  if (!node || node.nodeType !== Node.TEXT_NODE || !box.contains(node)) return null;
  const text = node.textContent ?? '';
  const found = wordAround(text, offset);
  if (!found) return null;
  const range = document.createRange();
  range.setStart(node, found.start);
  range.setEnd(node, found.end);
  const rect = range.getBoundingClientRect();
  // A tap past the end of a line lands on the nearest word; ignore it unless the tap is on the word.
  if (x < rect.left - 4 || x > rect.right + 4 || y < rect.top - 4 || y > rect.bottom + 4) return null;
  return { word: text.slice(found.start, found.end), rect };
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
  const wrap = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState<{ word: KeyWord; anchor: DOMRect } | null>(null);
  const parts = useMemo(() => splitPassage(text, keyWords), [text, keyWords]);
  const close = () => setCard(null);

  useEffect(() => {
    if (!canAdd) return;
    const onChange = () => {
      const phrase = selectedPhrase(box.current);
      const range = phrase ? document.getSelection()?.getRangeAt(0) : null;
      if (phrase && range) {
        setCard({
          word: { word: phrase, meaning: matchingMeaning(phrase, keyWords) },
          anchor: range.getBoundingClientRect(),
        });
      }
    };
    document.addEventListener('selectionchange', onChange);
    return () => document.removeEventListener('selectionchange', onChange);
  }, [canAdd, keyWords]);

  const openWord = card?.word.word.toLowerCase();
  return (
    <div className="stack" style={{ gap: 10 }}>
      {keyWords.length > 0 && (
        <p className="small muted" style={{ margin: 0 }}>
          {canAdd
            ? t(
                'Highlighted words are worth learning at this level: tap one to see what it means. Tap any other word to add it to your vocabulary, or select several words to add a phrase.',
              )
            : 'Highlighted: the key words. Students tap them to see the meaning and add them to their vocabulary.'}
        </p>
      )}
      <div className="passage-wrap" ref={wrap}>
        <div
          className={`passage${canAdd ? ' tappable' : ''}`}
          ref={box}
          onClick={(e) => {
            // Any word can be tapped to add it; key words are buttons with their own handler, and a selection
            // (several words) is handled by the selectionchange listener.
            if (!canAdd || !box.current || (e.target as Element).closest('.kw')) return;
            if (!document.getSelection()?.isCollapsed) return;
            const hit = wordAt(e.clientX, e.clientY, box.current);
            setCard(
              hit && hit.word.toLowerCase() !== openWord
                ? { word: { word: hit.word, meaning: matchingMeaning(hit.word, keyWords) }, anchor: hit.rect }
                : null,
            );
          }}
        >
          {parts.map((p, i) =>
            typeof p === 'string' ? (
              p
            ) : (
              <button
                key={i}
                type="button"
                className={`kw${openWord === p.word.toLowerCase() ? ' open' : ''}`}
                aria-expanded={openWord === p.word.toLowerCase()}
                onClick={(e) =>
                  setCard(
                    openWord === p.word.toLowerCase()
                      ? null
                      : { word: p, anchor: e.currentTarget.getBoundingClientRect() },
                  )
                }
              >
                {p.word}
              </button>
            ),
          )}
        </div>
        {card && (
          <Floating anchor={card.anchor} wrap={wrap} onClose={close}>
            <WordCard
              word={card.word}
              example={sentenceWith(text, card.word.word)}
              exerciseId={exerciseId}
              canAdd={canAdd}
              onClose={close}
            />
          </Floating>
        )}
      </div>
    </div>
  );
}

/**
 * Shows its content next to a word in the passage: below it, or above it when there is no room below on the screen.
 * Closes on Escape and on a tap elsewhere.
 */
function Floating({
  anchor,
  wrap,
  onClose,
  children,
}: {
  anchor: DOMRect;
  wrap: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });

  useLayoutEffect(() => {
    const box = wrap.current?.getBoundingClientRect();
    const card = el.current;
    if (!box || !card) return;
    const width = Math.min(340, box.width);
    const height = card.offsetHeight;
    const center = anchor.left + anchor.width / 2 - box.left;
    const left = Math.max(0, Math.min(center - width / 2, box.width - width));
    // Room below, above the sticky "Check my answers" bar; otherwise above the word, below the header.
    const roomBelow = window.innerHeight - anchor.bottom - 90;
    const roomAbove = anchor.top - 120;
    const above = roomBelow < height + 8 && roomAbove > roomBelow;
    const top = above ? anchor.top - box.top - height - 8 : anchor.bottom - box.top + 8;
    setStyle({ left, top, width });
  }, [anchor, wrap]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onTap = (e: PointerEvent) => {
      const target = e.target as Element;
      // Taps on the passage itself are handled there (another word opens it, a blank spot closes it).
      if (!el.current?.contains(target) && !target.closest?.('.kw, .passage.tappable')) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onTap);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onTap);
    };
  }, [onClose]);

  return (
    <div className="floating" ref={el} style={style}>
      {children}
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
