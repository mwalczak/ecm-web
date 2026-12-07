import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { t } from '../i18n';

type Drag = { word: string; x: number; y: number; startX: number; startY: number; moved: boolean; pointer: number };

/** The gap under a point on the screen, if any. */
function gapAt(x: number, y: number): string | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-gap]');
  return el?.dataset.gap ?? null;
}

/**
 * Words to drag into the gaps (mouse or finger), or tap to put into the selected gap.
 * A word already used in a gap is greyed out; the student can still type their own answer.
 */
export function WordBank({
  words,
  used,
  onPlace,
  onTap,
}: {
  words: string[];
  used: string[];
  onPlace: (gap: string, word: string) => void;
  onTap: (word: string) => void;
}) {
  const [drag, setDrag] = useState<Drag | null>(null);
  // Stay just below the sticky header, whose height changes with the screen width.
  const [top, setTop] = useState(0);
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.header');
    if (!header) return;
    const observer = new ResizeObserver(() => setTop(header.offsetHeight));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  const over = useRef<string | null>(null);
  // Each copy of a word in the bank is used up by one gap holding it.
  const left = new Map<string, number>();
  for (const u of used) left.set(u.toLowerCase(), (left.get(u.toLowerCase()) ?? 0) + 1);
  const taken = words.map((w) => {
    const k = w.toLowerCase();
    const n = left.get(k) ?? 0;
    if (n > 0) left.set(k, n - 1);
    return n > 0;
  });

  const highlight = (gap: string | null) => {
    if (over.current === gap) return;
    if (over.current) document.querySelector(`[data-gap="${over.current}"]`)?.classList.remove('drop-over');
    if (gap) document.querySelector(`[data-gap="${gap}"]`)?.classList.add('drop-over');
    over.current = gap;
  };

  const down = (word: string) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      word,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      pointer: e.pointerId,
    });
  };
  const move = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const moved = drag.moved || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6;
    setDrag({ ...drag, x: e.clientX, y: e.clientY, moved });
    if (moved) highlight(gapAt(e.clientX, e.clientY));
  };
  const up = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    if (drag.moved) {
      const gap = gapAt(e.clientX, e.clientY);
      if (gap) onPlace(gap, drag.word);
    } else {
      onTap(drag.word);
    }
    highlight(null);
    setDrag(null);
  };
  const cancel = () => {
    highlight(null);
    setDrag(null);
  };

  return (
    <section className="word-bank" aria-label={t('Word bank')} style={{ top: top + 8 }}>
      <span className="muted small">{t('Drag a word into a gap, or tap it:')}</span>
      <div className="chips">
        {words.map((w, i) => (
          <button
            key={`${w}-${i}`}
            type="button"
            className={`chip${taken[i] ? ' used' : ''}${drag?.moved && drag.word === w ? ' dragging' : ''}`}
            onPointerDown={down(w)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onTap(w);
              }
            }}
          >
            {w}
          </button>
        ))}
      </div>
      {drag?.moved && (
        <span className="chip ghost-chip" style={{ left: drag.x, top: drag.y }} aria-hidden>
          {drag.word}
        </span>
      )}
    </section>
  );
}
