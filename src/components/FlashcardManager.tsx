import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, LEVELS, unwrap, type Level } from '../api/client';
import { parseCards, type FlashcardTopic } from '../flashcards';
import { useToast } from './Toast';
import { Empty, Loaded } from './ui';

/** Teachers: add cards by pasting a list, and look through or remove the ones there are. */
export function FlashcardManager({ topics }: { topics: FlashcardTopic[] }) {
  const names = [...new Set(topics.map((r) => r.topic))];
  return (
    <>
      <AddCards names={names} />
      {names.length > 0 && <CardList names={names} />}
    </>
  );
}

function AddCards({ names }: { names: string[] }) {
  const client = useQueryClient();
  const toast = useToast();
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState<Level | ''>('');
  const [text, setText] = useState('');
  const { cards, bad } = parseCards(text);
  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/flashcards', { body: { cards: cards.map((c) => ({ ...c, topic, level: level || null })) } }),
      ),
    onSuccess: ({ created, updated }) => {
      client.invalidateQueries({ queryKey: ['flashcards'] });
      setText('');
      toast.ok(`${created} added${updated ? `, ${updated} updated` : ''}`);
    },
    onError: toast.fail,
  });
  return (
    <form
      className="card stack"
      style={{ gap: 12 }}
      onSubmit={(e) => {
        e.preventDefault();
        add.mutate();
      }}
    >
      <h2 style={{ margin: 0 }}>Add cards</h2>
      <p className="muted small">
        Every student sees them. A card with the same topic and English side is updated, not added twice.
      </p>
      <div className="form-grid">
        <label className="field">
          <span>Topic</span>
          <input
            type="text"
            required
            maxLength={60}
            list="flashcard-topics"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <datalist id="flashcard-topics">
            {names.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>Level</span>
          <select value={level} onChange={(e) => setLevel(e.target.value as Level | '')}>
            <option value="">No level</option>
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>
          Cards{' '}
          <span className="hint">
            one per line: English | translation | example (optional), or columns pasted from a spreadsheet
          </span>
        </span>
        <textarea
          rows={6}
          placeholder={'boarding pass | karta pokładowa | Have your boarding pass ready.\ndelay | opóźnienie'}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      {bad.length > 0 && <div className="error-box">Both sides are needed. Check line {bad.join(', ')}.</div>}
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button className="btn" disabled={add.isPending || !topic.trim() || cards.length === 0 || bad.length > 0}>
          {cards.length > 0 ? `Add ${cards.length} ${cards.length === 1 ? 'card' : 'cards'}` : 'Add cards'}
        </button>
      </div>
    </form>
  );
}

function CardList({ names }: { names: string[] }) {
  const client = useQueryClient();
  const toast = useToast();
  const [topic, setTopic] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(50);
  const cards = useQuery({
    queryKey: ['flashcards', 'list', topic, q, limit],
    queryFn: () =>
      unwrap(api.GET('/v1/flashcards', { params: { query: { topic: topic || undefined, q: q || undefined, limit } } })),
    placeholderData: (previous) => previous,
  });
  const remove = useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/v1/flashcards/{id}', { params: { path: { id } } })),
    onSuccess: () => client.invalidateQueries({ queryKey: ['flashcards'] }),
    onError: toast.fail,
  });
  return (
    <section className="card stack" style={{ gap: 12 }}>
      <h2 style={{ margin: 0 }}>All cards</h2>
      <div className="filters">
        <input
          type="search"
          aria-label="Search cards"
          placeholder="Search cards"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label="Topic of the cards" value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="">All topics</option>
          {names.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      <Loaded query={cards}>
        {(page) =>
          page.items.length === 0 ? (
            <Empty>No cards match.</Empty>
          ) : (
            <>
              <ul className="list">
                {page.items.map((c) => (
                  <li key={c.id} className="row">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b>{c.front}</b> – {c.back}
                      {c.example && <div className="small muted example">“{c.example}”</div>}
                      <div className="path">
                        {c.topic}
                        {c.level && ` · ${c.level}`}
                      </div>
                    </div>
                    <button
                      className="btn danger small"
                      disabled={remove.isPending}
                      onClick={() =>
                        confirm(`Remove “${c.front}” for everyone, with their progress on it?`) && remove.mutate(c.id)
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
              {/* The API returns at most 200 at once; beyond that, searching narrows the list. */}
              {page.next_offset != null &&
                (limit < 200 ? (
                  <button className="btn ghost" onClick={() => setLimit((l) => l + 50)}>
                    Show more
                  </button>
                ) : (
                  <p className="muted small">Showing the first 200. Search or choose a topic to see others.</p>
                ))}
            </>
          )
        }
      </Loaded>
    </section>
  );
}
