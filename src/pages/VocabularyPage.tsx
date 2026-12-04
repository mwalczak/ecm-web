import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, api, unwrap, type Schemas } from '../api/client';
import { useToast } from '../components/Toast';
import { Empty, Loaded, PageHead } from '../components/ui';
import { formatDate } from '../format';
import { t, tn } from '../i18n';
import { useIsTeacher } from '../session';

type Word = Schemas['VocabularyWord'];

/** A student's words; `me` for the signed-in student. */
function useWords(studentId: string, limit: number) {
  return useQuery({
    queryKey: ['vocabulary', studentId, 'all', limit],
    queryFn: () =>
      unwrap(api.GET('/v1/students/{id}/vocabulary', { params: { path: { id: studentId }, query: { limit } } })),
    placeholderData: (previous) => previous,
  });
}

function useDue(studentId: string) {
  return useQuery({
    queryKey: ['vocabulary', studentId, 'due'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/students/{id}/vocabulary', {
          params: { path: { id: studentId }, query: { due: true, limit: 50 } },
        }),
      ),
  });
}

/** The student's own list, and practising it. */
export function VocabularyPage() {
  const [practising, setPractising] = useState(false);
  const due = useDue('me');
  if (practising && due.data) return <Practice words={due.data.items} onDone={() => setPractising(false)} />;
  const count = due.data?.items.length ?? 0;
  return (
    <div className="stack">
      <PageHead title={t('Vocabulary')} sub={t('Words you want to remember. Practise a few every day.')} />
      <section className="card row" style={{ gap: 16 }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <h3>{t('Practice')}</h3>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            {count > 0
              ? tn(count, '{n} word to practise today.', '{n} words to practise today.')
              : t('Nothing to practise today. Add words from readings, or below.')}
          </p>
        </div>
        {count > 0 && (
          <button className="btn accent" onClick={() => setPractising(true)}>
            {t('Practise now')}
          </button>
        )}
      </section>
      <VocabularyQuiz studentId="me" />
      <VocabularyList studentId="me" />
    </div>
  );
}

function AddWord({ studentId }: { studentId: string }) {
  const toast = useToast();
  const client = useQueryClient();
  const blank = { word: '', meaning: '', example: '' };
  const [form, setForm] = useState(blank);
  const [open, setOpen] = useState(false);
  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/students/{id}/vocabulary', {
          params: { path: { id: studentId } },
          body: { word: form.word, meaning: form.meaning || null, example: form.example || null },
        }),
      ),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['vocabulary'] });
      setForm(blank);
      toast.ok(studentId === 'me' ? t('Added to your vocabulary') : 'Word added');
    },
    onError: (err) =>
      toast.fail(err instanceof ApiError && err.status === 409 ? new Error(t('Already in your vocabulary')) : err),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate();
  }
  if (!open) {
    return (
      <div>
        <button className="btn ghost" onClick={() => setOpen(true)}>
          + {t('Add a word')}
        </button>
      </div>
    );
  }
  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={submit}>
      <h3>{t('Add a word')}</h3>
      <div className="grid-2" style={{ gap: 12 }}>
        <label className="field">
          <span>{t('Word or phrase')}</span>
          <input type="text" required value={form.word} onChange={(e) => setForm({ ...form, word: e.target.value })} />
        </label>
        <label className="field">
          <span>{t('Meaning')}</span>
          <input type="text" value={form.meaning} onChange={(e) => setForm({ ...form, meaning: e.target.value })} />
        </label>
      </div>
      <label className="field">
        <span>
          {t('Example')} <span className="hint">{t('a sentence with the word')}</span>
        </span>
        <input type="text" value={form.example} onChange={(e) => setForm({ ...form, example: e.target.value })} />
      </label>
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button className="btn" disabled={add.isPending || !form.word.trim()}>
          {t('Add')}
        </button>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
          {t('Close')}
        </button>
      </div>
    </form>
  );
}

/** A student's words, newest first, to edit or remove. Teachers see it on the student's page. */
export function VocabularyList({ studentId }: { studentId: string }) {
  const [limit, setLimit] = useState(50);
  const words = useWords(studentId, limit);
  const teacher = useIsTeacher();
  return (
    <div className="stack" style={{ gap: 10 }}>
      <AddWord studentId={studentId} />
      <Loaded query={words}>
        {(page) =>
          page.items.length === 0 ? (
            <Empty>
              {teacher ? 'No words yet.' : t('No words yet. Tap highlighted words in readings to add them.')}
            </Empty>
          ) : (
            <>
              <ul className="list card">
                {page.items.map((w) => (
                  <WordRow key={w.id} word={w} />
                ))}
              </ul>
              {page.next_offset != null && (
                <button className="btn ghost" onClick={() => setLimit((l) => l + 50)}>
                  {t('Show more')}
                </button>
              )}
            </>
          )
        }
      </Loaded>
    </div>
  );
}

/**
 * Makes an exercise from the words practised least so far: the student does it at once; a teacher's is assigned to
 * the student.
 */
export function VocabularyQuiz({ studentId }: { studentId: string }) {
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const words = useWords(studentId, 50);
  const [count, setCount] = useState(10);
  const total = words.data?.items.length ?? 0;
  const max = Math.min(30, words.data?.next_offset == null ? total : 30);
  const make = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/students/{id}/vocabulary/exercises', {
          params: { path: { id: studentId } },
          body: { count: Math.min(count, max) },
        }),
      ),
    onSuccess: (exercise) => {
      client.invalidateQueries();
      if (studentId === 'me') navigate(`/exercises/${exercise.id}`);
      else toast.ok(`Assigned “${exercise.title}”`);
    },
    onError: toast.fail,
  });
  if (!words.data || words.data.items.length === 0) return null;
  return (
    <section className="card row vocab-quiz" style={{ gap: 12 }}>
      <div style={{ flex: '1 1 220px' }}>
        <h3>{studentId === 'me' ? t('Test yourself') : 'Vocabulary exercise'}</h3>
        <p className="muted small" style={{ margin: '4px 0 0' }}>
          {studentId === 'me'
            ? t('An exercise with the words you have practised least so far.')
            : 'An exercise with the words the student has practised least so far, assigned to them.'}
        </p>
      </div>
      <form
        className="row"
        style={{ gap: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          make.mutate();
        }}
      >
        <label className="row small" style={{ gap: 6 }}>
          {t('Words')}
          <input
            type="number"
            min={1}
            max={max}
            value={Math.min(count, max)}
            onChange={(e) => setCount(Math.max(1, Math.min(max, Number(e.target.value) || 1)))}
            style={{ width: 72 }}
          />
        </label>
        <button className="btn" disabled={make.isPending}>
          {studentId === 'me' ? t('Start') : 'Make and assign'}
        </button>
      </form>
    </section>
  );
}

/** How well a word is known: five dots. */
export function Stage({ stage }: { stage: number }) {
  return (
    <span
      className="stage"
      title={t('Known: {stage} of 5', { stage })}
      aria-label={t('Known: {stage} of 5', { stage })}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={i <= stage ? 'on' : ''} />
      ))}
    </span>
  );
}

function WordRow({ word: w }: { word: Word }) {
  const [editing, setEditing] = useState(false);
  const toast = useToast();
  const client = useQueryClient();
  const [form, setForm] = useState({ word: w.word, meaning: w.meaning ?? '', example: w.example ?? '' });
  const save = useMutation({
    mutationFn: () => unwrap(api.PATCH('/v1/vocabulary/{id}', { params: { path: { id: w.id } }, body: form })),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['vocabulary'] });
      setEditing(false);
    },
    onError: toast.fail,
  });
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/vocabulary/{id}', { params: { path: { id: w.id } } })),
    onSuccess: () => client.invalidateQueries({ queryKey: ['vocabulary'] }),
    onError: toast.fail,
  });
  const today = new Date().toISOString().slice(0, 10);
  if (editing) {
    return (
      <li>
        <form
          className="stack"
          style={{ gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <input
            type="text"
            aria-label={t('Word or phrase')}
            required
            value={form.word}
            onChange={(e) => setForm({ ...form, word: e.target.value })}
          />
          <input
            type="text"
            aria-label={t('Meaning')}
            placeholder={t('Meaning')}
            value={form.meaning}
            onChange={(e) => setForm({ ...form, meaning: e.target.value })}
          />
          <input
            type="text"
            aria-label={t('Example')}
            placeholder={t('Example')}
            value={form.example}
            onChange={(e) => setForm({ ...form, example: e.target.value })}
          />
          <div className="row" style={{ gap: 6 }}>
            <button className="btn small" disabled={save.isPending}>
              {t('Save')}
            </button>
            <button type="button" className="btn ghost small" onClick={() => setEditing(false)}>
              {t('Cancel')}
            </button>
          </div>
        </form>
      </li>
    );
  }
  return (
    <li className="row" style={{ alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row" style={{ gap: 8 }}>
          <b className="word">{w.word}</b>
          <Stage stage={w.stage} />
          {w.due_on <= today && <span className="badge amber">{t('to practise')}</span>}
        </div>
        {w.meaning && <div>{w.meaning}</div>}
        {w.example && <div className="small muted example">“{w.example}”</div>}
        <div className="small muted" style={{ marginTop: 2 }}>
          {w.exercise_id && w.exercise_title && (
            <>
              <Link to={`/exercises/${w.exercise_id}`}>{w.exercise_title}</Link> ·{' '}
            </>
          )}
          {t('added {date}', { date: formatDate(w.created_at) })}
          {w.lapses > 0 && ` · ${tn(w.lapses, 'forgotten {n} time', 'forgotten {n} times')}`}
        </div>
      </div>
      <div className="row" style={{ gap: 6 }}>
        <button className="btn ghost small" onClick={() => setEditing(true)}>
          {t('Edit')}
        </button>
        <button
          className="btn danger small"
          disabled={remove.isPending}
          onClick={() => confirm(t('Remove “{word}”?', { word: w.word })) && remove.mutate()}
        >
          {t('Remove')}
        </button>
      </div>
    </li>
  );
}

/** Flash cards: the word, then its meaning; "Not yet" brings it back later in the session. */
function Practice({ words, onDone }: { words: Word[]; onDone: () => void }) {
  const client = useQueryClient();
  const toast = useToast();
  const [queue, setQueue] = useState(words);
  const [shown, setShown] = useState(false);
  const [remembered, setRemembered] = useState(0);
  const [requeued, setRequeued] = useState<Set<string>>(new Set());
  const review = useMutation({
    mutationFn: ({ id, ok }: { id: string; ok: boolean }) =>
      unwrap(api.POST('/v1/vocabulary/{id}/reviews', { params: { path: { id } }, body: { remembered: ok } })),
    onError: toast.fail,
  });
  const word = queue[0];
  const done = words.length - new Set(queue.map((w) => w.id)).size;

  function answer(ok: boolean) {
    if (!word) return;
    // A word forgotten once comes back at the end of this session; the review counts only the first answer.
    if (!requeued.has(word.id)) review.mutate({ id: word.id, ok });
    if (ok && !requeued.has(word.id)) setRemembered((n) => n + 1);
    const rest = queue.slice(1);
    if (!ok && !requeued.has(word.id)) {
      setRequeued(new Set(requeued).add(word.id));
      rest.push(word);
    }
    setQueue(rest);
    setShown(false);
  }

  function finish() {
    client.invalidateQueries({ queryKey: ['vocabulary'] });
    onDone();
  }

  if (!word) {
    return (
      <div className="stack">
        <PageHead title={t('Practice')} />
        <section className="card stack" style={{ gap: 12, textAlign: 'center' }}>
          <h2>{t('Done for today!')}</h2>
          <p className="muted">
            {t('You remembered {remembered} of {total}.', { remembered, total: words.length })}{' '}
            {remembered < words.length && t('The others come back tomorrow.')}
          </p>
          <div>
            <button className="btn" onClick={finish}>
              {t('Back to my vocabulary')}
            </button>
          </div>
        </section>
      </div>
    );
  }
  return (
    <div className="stack">
      <PageHead
        title={t('Practice')}
        sub={t('{done} of {total} done', { done, total: words.length })}
        actions={
          <button className="btn ghost small" onClick={finish}>
            {t('Stop')}
          </button>
        }
      />
      <section className="card flashcard" aria-live="polite">
        <b className="word">{word.word}</b>
        {word.example && <p className="example muted">“{word.example}”</p>}
        {shown ? (
          <>
            <p className="meaning">{word.meaning ?? t('No meaning saved. Do you remember what it means?')}</p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <button className="btn ghost" onClick={() => answer(false)}>
                {t('Not yet')}
              </button>
              <button className="btn accent" onClick={() => answer(true)}>
                {t('I remembered')}
              </button>
            </div>
          </>
        ) : (
          <div>
            <p className="muted small">{t('Do you remember what it means? Think first, then check.')}</p>
            <button className="btn" onClick={() => setShown(true)}>
              {t('Show the meaning')}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
