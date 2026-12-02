import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, LEVELS, unwrap, type Exercise, type Level, type QuizFile } from '../api/client';
import { CategorySelect } from '../components/CategorySelect';
import { useToast } from '../components/Toast';
import { CategoryPath, Empty, LevelBadge, Loaded, PageHead } from '../components/ui';
import { formatDate } from '../format';
import { useIsTeacher } from '../session';

export function ExercisesPage() {
  const teacher = useIsTeacher();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const level = (params.get('level') ?? '') as Level | '';
  const q = params.get('q') ?? '';
  const [limit, setLimit] = useState(50);
  const [importing, setImporting] = useState(false);
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const exercises = useQuery({
    queryKey: ['exercises', { category, level, q, limit }],
    queryFn: () =>
      unwrap(
        api.GET('/v1/exercises', {
          params: { query: { category: category || undefined, level: level || undefined, q: q || undefined, limit } },
        }),
      ),
    placeholderData: (previous) => previous,
  });
  return (
    <div className="stack">
      <PageHead
        title="Exercises"
        sub={teacher ? 'Your library. Agents add to it too.' : 'Exercises from your teacher and the ones you made.'}
        actions={
          teacher && (
            <>
              <button className="btn ghost" onClick={() => setImporting((i) => !i)}>
                {importing ? 'Close import' : 'Import quizzes'}
              </button>
              <Link className="btn accent" to="/exercises/new">
                New exercise
              </Link>
            </>
          )
        }
      />
      {importing && <ImportPanel onDone={() => setImporting(false)} />}
      <div className="row">
        <input
          type="search"
          placeholder="Search titles"
          value={q}
          onChange={(e) => set('q', e.target.value)}
          style={{ maxWidth: 260 }}
        />
        <div style={{ width: 280 }}>
          <CategorySelect value={category} onChange={(v) => set('category', v)} empty="All categories" />
        </div>
        <select value={level} onChange={(e) => set('level', e.target.value)} style={{ width: 'auto' }}>
          <option value="">All levels</option>
          {LEVELS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </div>
      <Loaded query={exercises}>
        {(page) =>
          page.items.length === 0 ? (
            <Empty>
              {category || level || q
                ? 'No exercises match.'
                : teacher
                  ? 'No exercises yet. Create one, import a quiz file, or let an agent prepare some.'
                  : 'No exercises yet.'}
            </Empty>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {page.items.map((e) => (
                <ExerciseRow key={e.id} exercise={e} />
              ))}
              {page.next_offset != null && (
                <button className="btn ghost" onClick={() => setLimit((l) => l + 50)}>
                  Show more
                </button>
              )}
            </div>
          )
        }
      </Loaded>
    </div>
  );
}

function ExerciseRow({ exercise: e }: { exercise: Exercise }) {
  const skills = [...new Set(e.items.map((i) => i.skill).filter(Boolean))];
  return (
    <Link
      to={`/exercises/${e.id}`}
      className="card row"
      style={{ color: 'inherit', textDecoration: 'none', padding: 16 }}
    >
      <div style={{ flex: 1, minWidth: 240 }}>
        <div className="row" style={{ gap: 8 }}>
          <b style={{ fontSize: '1.05rem', color: 'var(--blue)' }}>{e.title}</b>
          <LevelBadge level={e.level} max={e.level_max} />
        </div>
        <div className="small" style={{ marginTop: 4 }}>
          <CategoryPath category={e.category} />
          <span className="muted">
            {' '}
            · {e.items.length} questions{e.author?.name && ` · ${e.author.name}`} · {formatDate(e.created_at)}
          </span>
        </div>
        {skills.length > 0 && (
          <div className="row" style={{ gap: 6, marginTop: 8 }}>
            {skills.slice(0, 6).map((s) => (
              <span key={s} className="badge grey">
                {s}
              </span>
            ))}
            {skills.length > 6 && <span className="small muted">+{skills.length - 6}</span>}
          </div>
        )}
      </div>
    </Link>
  );
}

/** Imports a quiz file (quizzes.json) as exercises. */
function ImportPanel({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const client = useQueryClient();
  const [file, setFile] = useState<{ name: string; data: QuizFile } | null>(null);
  const [parent, setParent] = useState('');
  const run = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/exercises/import', { params: { query: { parent: parent || undefined } }, body: file!.data }),
      ),
    onSuccess: (result) => {
      client.invalidateQueries();
      const parts = [
        result.created.length && `${result.created.length} created`,
        result.updated.length && `${result.updated.length} updated`,
        result.categories_created.length && `new categories: ${result.categories_created.join(', ')}`,
      ].filter(Boolean);
      toast.ok(`Imported: ${parts.join(' · ')}`);
      onDone();
    },
    onError: toast.fail,
  });
  async function pick(f: File | undefined) {
    if (!f) return setFile(null);
    try {
      const data = JSON.parse(await f.text()) as QuizFile;
      if (!Array.isArray(data.quizzes)) throw new Error('This file has no "quizzes" list.');
      setFile({ name: f.name, data });
    } catch (err) {
      setFile(null);
      toast.fail(err instanceof SyntaxError ? new Error('This is not a JSON file.') : err);
    }
  }
  return (
    <section className="card stack" style={{ gap: 12 }}>
      <h2>Import quizzes</h2>
      <p className="small muted">
        A quiz file (<code>quizzes.json</code>) with{' '}
        <code>
          quizzes: [{'{'}id, title, topic, level, questions{'}'}]
        </code>
        . Each quiz becomes an exercise in the category named by its <code>topic</code>; missing categories are created.
        Importing the same file again updates the exercises.
      </p>
      <div className="form-grid">
        <label className="field">
          <span>File</span>
          <input type="file" accept="application/json,.json" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        <label className="field">
          <span>New topic categories go into</span>
          <CategorySelect value={parent} onChange={setParent} empty="(top level)" />
        </label>
      </div>
      {file && (
        <ul className="list small">
          {file.data.quizzes.map((quiz) => (
            <li key={quiz.id} className="row">
              <b>{quiz.title}</b>
              <span className="muted">
                {quiz.topic} · {quiz.level} · {quiz.questions.length} questions
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button className="btn" disabled={!file || run.isPending} onClick={() => run.mutate()}>
          {run.isPending ? 'Importing…' : file ? `Import ${file.data.quizzes.length} quizzes` : 'Import'}
        </button>
      </div>
    </section>
  );
}
