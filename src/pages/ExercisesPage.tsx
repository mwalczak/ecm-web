import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, LEVELS, unwrap, type Assignment, type Exercise, type Level } from '../api/client';
import { CategorySelect } from '../components/CategorySelect';
import { CategoryPath, DueBadge, Empty, LevelBadge, Loaded, PageHead, StatusBadge } from '../components/ui';
import { formatDate } from '../format';
import { useIsTeacher } from '../session';
import { t, tn } from '../i18n';

export function ExercisesPage() {
  const teacher = useIsTeacher();
  const [params, setParams] = useSearchParams();
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  return (
    <div className="stack">
      <PageHead
        title={t('Exercises')}
        sub={
          teacher
            ? 'Your library. Students can do any exercise in it; private ones only the students they are assigned to.'
            : t('Choose any exercise to practise. Your teacher sees how it went.')
        }
        actions={
          teacher && (
            <Link className="btn accent" to="/exercises/new">
              New exercise
            </Link>
          )
        }
      />
      <ExerciseBrowser
        filters={{
          category: params.get('category') ?? '',
          level: (params.get('level') ?? '') as Level | '',
          q: params.get('q') ?? '',
          mine: params.get('mine') ?? '',
        }}
        set={set}
        tabs={!teacher}
      />
    </div>
  );
}

export type ExerciseFilters = { category: string; level: Level | ''; q: string; mine: string };

/** Filters and the list of exercises: for students the library, with where they are with each one. */
export function ExerciseBrowser({
  filters: { category, level, q, mine: mineTab },
  set,
  tabs,
}: {
  filters: ExerciseFilters;
  set: (key: keyof ExerciseFilters, value: string) => void;
  /** Students: tabs for the whole library and only their own exercises. */
  tabs?: boolean;
}) {
  const teacher = useIsTeacher();
  // Students: everything in the library, or only what was assigned to them and what they made.
  const onlyMine = !teacher && mineTab === '1';
  const [limit, setLimit] = useState(50);
  // Students: where they are with each exercise (to do, waiting for review, done).
  const mine = useQuery({
    queryKey: ['assignments', 'me', 'all'],
    queryFn: () => unwrap(api.GET('/v1/assignments', { params: { query: { student: 'me', limit: 200 } } })),
    enabled: !teacher,
  });
  const byExercise = new Map((mine.data?.items ?? []).map((a) => [a.exercise.id, a]));
  const exercises = useQuery({
    queryKey: ['exercises', { category, level, q, limit, onlyMine }],
    queryFn: () =>
      unwrap(
        api.GET('/v1/exercises', {
          params: {
            query: {
              category: category || undefined,
              level: level || undefined,
              q: q || undefined,
              mine: onlyMine || undefined,
              limit,
            },
          },
        }),
      ),
    placeholderData: (previous) => previous,
  });
  return (
    <>
      {tabs && (
        <div className="row" role="tablist">
          {(
            [
              ['', t('All exercises')],
              ['1', t('Mine')],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              role="tab"
              aria-selected={mineTab === value}
              className={`btn small ${mineTab === value ? '' : 'ghost'}`}
              onClick={() => set('mine', value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="filters">
        <input
          type="search"
          placeholder={t('Search titles')}
          aria-label={t('Search titles')}
          value={q}
          onChange={(e) => set('q', e.target.value)}
        />
        <CategorySelect value={category} onChange={(v) => set('category', v)} empty={t('All categories')} filter />
        <select aria-label={t('Level')} value={level} onChange={(e) => set('level', e.target.value)}>
          <option value="">{t('All levels')}</option>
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
                ? t('No exercises match.')
                : teacher
                  ? 'No exercises yet. Create one, or let an agent prepare some.'
                  : t('No exercises yet.')}
            </Empty>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {page.items.map((e) => (
                <ExerciseRow key={e.id} exercise={e} assignment={byExercise.get(e.id)} />
              ))}
              {page.next_offset != null && (
                <button className="btn ghost" onClick={() => setLimit((l) => l + 50)}>
                  {t('Show more')}
                </button>
              )}
            </div>
          )
        }
      </Loaded>
    </>
  );
}

function ExerciseRow({ exercise: e, assignment: a }: { exercise: Exercise; assignment?: Assignment }) {
  const teacher = useIsTeacher();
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
          {a && <StatusBadge status={a.status} />}
          {teacher && !e.shared && <span className="badge grey">Private</span>}
          {a && a.status !== 'completed' && <DueBadge dueOn={a.due_on} />}
          {a && a.attempts > 1 && <span className="small muted">{tn(a.attempts, '{n} attempt', '{n} attempts')}</span>}
        </div>
        <div className="small" style={{ marginTop: 4 }}>
          <CategoryPath category={e.category} />
          <span className="muted">
            {' '}
            · {tn(e.items.length, '{n} question', '{n} questions')}
            {e.author?.name && ` · ${e.author.name}`} · {formatDate(e.created_at)}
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
