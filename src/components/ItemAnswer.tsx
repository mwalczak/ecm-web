import { useState } from 'react';
import type { Item } from '../api/client';
import { t } from '../i18n';

/** One item to answer: options to pick, a gap to fill, or a free answer. */
export function ItemAnswer({
  item,
  index,
  value,
  onChange,
  selected,
  onSelect,
}: {
  item: Item;
  index: number;
  value: string;
  onChange: (value: string) => void;
  /** The gap the word bank fills when a word is tapped. */
  selected?: boolean;
  onSelect?: () => void;
}) {
  const [showHint, setShowHint] = useState(false);
  const id = `item-${item.id}`;
  return (
    <div className="item" id={id}>
      <div className="item-head">
        <span className="item-no">{index + 1}</span>
        <p className="prompt" id={`${id}-prompt`}>
          {item.prompt}
        </p>
      </div>
      <div className="item-body">
        {item.type === 'multiple_choice' && (
          <div className="options" role="radiogroup" aria-labelledby={`${id}-prompt`}>
            {(item.options ?? []).map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={value === o.id}
                className={`option${value === o.id ? ' selected' : ''}`}
                onClick={() => onChange(o.id)}
              >
                <span className="key">{o.id}</span>
                {o.text}
              </button>
            ))}
          </div>
        )}
        {item.type === 'gap_fill' && (
          <input
            type="text"
            aria-labelledby={`${id}-prompt`}
            placeholder={t('Your answer')}
            autoComplete="off"
            spellCheck={false}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={onSelect}
            onDrop={(e) => {
              const word = e.dataTransfer.getData('text/plain').trim();
              if (!word) return;
              e.preventDefault();
              onChange(word);
            }}
            data-gap={item.id}
            className={selected ? 'gap-selected' : undefined}
            style={{ maxWidth: 420 }}
          />
        )}
        {item.type === 'open' && (
          <textarea
            aria-labelledby={`${id}-prompt`}
            placeholder={t('Write your answer')}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        )}
        {item.hint &&
          (showHint ? (
            <div className="hint-box">💡 {item.hint}</div>
          ) : (
            <button
              type="button"
              className="link-btn small"
              onClick={() => setShowHint(true)}
              style={{ justifySelf: 'start' }}
            >
              {t('Show a hint')}
            </button>
          ))}
      </div>
    </div>
  );
}
