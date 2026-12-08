import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, unwrap, type Assignment, type Level } from '../api/client';
import { ExerciseBrowser, type ExerciseFilters } from './ExercisesPage';
import { CategoryPath, DueBadge, Empty, LevelBadge, Loaded, PageHead, StatusBadge } from '../components/ui';
import { formatDate } from '../format';
import { useMe } from '../session';
import { t } from '../i18n';

/** Answers the teacher marked wrong that the student can write again. */
function ToRewrite() {
  const attempts = useQuery({
    queryKey: ['attempts', 'me', 'recent'],
    queryFn: () => unwrap(api.GET('/v1/attempts', { params: { query: { student: 'me', limit: 50 } } })),
  });
  const items = (attempts.data?.items ?? []).flatMap((a) =>
    a.answers.filter((x) => x.can_retry).map((x) => ({ attempt: a, answer: x })),
  );
  if (items.length === 0) return null;
  return (
    <section className="card">
      <h2>{t('Rewrite your answers')}</h2>
      <p className="muted small">{t('Your teacher marked these wrong. Read the comment and try again.')}</p>
      <ul className="list">
        {items.map(({ attempt, answer }) => (
          <li key={`${attempt.id}-${answer.item_id}`}>
            <Link to={`/attempts/${attempt.id}`}>
              <b>{attempt.exercise_title}</b>
            </Link>
            <div className="small">{answer.prompt}</div>
            {answer.feedback && <div className="small muted">{answer.feedback}</div>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StudentHome() {
  const me = useMe().data;
  const open = useQuery({
    queryKey: ['assignments', 'me', 'open'],
    queryFn: () =>
      unwrap(api.GET('/v1/assignments', { params: { query: { student: 'me', status: 'open', limit: 100 } } })),
  });
  const done = useQuery({
    queryKey: ['assignments', 'me', 'completed'],
    queryFn: () =>
      unwrap(api.GET('/v1/assignments', { params: { query: { student: 'me', status: 'completed', limit: 10 } } })),
  });
  return (
    <div className="stack">
      <PageHead
        title={me?.name ? t('Hello, {name}!', { name: me.name.split(' ')[0] ?? me.name }) : t('Hello!')}
        sub={t('Your exercises, soonest due first.')}
        actions={<LevelBadge level={me?.level} />}
      />
      <ToRewrite />
      <section className="card">
        <div className="card-head">
          <h2>{t('To do')}</h2>
          {open.data?.items.length !== 0 && (
            <Link className="btn ghost small" to={me?.level ? `/exercises?level=${me.level}` : '/exercises'}>
              {t('Choose an exercise')}
            </Link>
          )}
        </div>
        <Loaded query={open}>
          {(page) =>
            page.items.length === 0 ? (
              <Empty>{t('Nothing assigned right now. Choose any exercise below to practise.')}</Empty>
            ) : (
              <ul className="list">
                {page.items.map((a) => (
                  <AssignmentRow key={a.id} assignment={a} />
                ))}
              </ul>
            )
          }
        </Loaded>
      </section>
      {open.data?.items.length === 0 && <Library level={me?.level ?? ''} />}
      <section className="card">
        <h2>{t('Recently done')}</h2>
        <Loaded query={done}>
          {(page) =>
            page.items.length === 0 ? (
              <p className="muted">{t('Nothing finished yet.')}</p>
            ) : (
              <ul className="list">
                {page.items.map((a) => (
                  <AssignmentRow key={a.id} assignment={a} />
                ))}
              </ul>
            )
          }
        </Loaded>
      </section>
    </div>
  );
}

function AssignmentRow({ assignment: a }: { assignment: Assignment }) {
  const action = a.status === 'assigned' ? t('Start') : t('Open');
  return (
    <li className="row">
      <div style={{ flex: 1, minWidth: 220 }}>
        <Link to={`/exercises/${a.exercise.id}`} style={{ fontWeight: 800, fontSize: '1.05rem' }}>
          {a.exercise.title}
        </Link>
        <div className="row small" style={{ marginTop: 4, gap: 8 }}>
          <CategoryPath category={a.exercise.category} />
          <LevelBadge level={a.exercise.level} max={a.exercise.level_max} />
          <StatusBadge status={a.status} />
          {a.status !== 'completed' && <DueBadge dueOn={a.due_on} />}
          {a.last_attempt_at && (
            <span className="muted">{t('last tried {date}', { date: formatDate(a.last_attempt_at) })}</span>
          )}
        </div>
        {a.note && (
          <p className="small muted" style={{ marginTop: 4 }}>
            “{a.note}”{a.assigned_by?.name && ` – ${a.assigned_by.name}`}
          </p>
        )}
      </div>
      <Link className={`btn ${a.status === 'assigned' ? 'accent' : 'ghost'} small`} to={`/exercises/${a.exercise.id}`}>
        {action}
      </Link>
    </li>
  );
}

/** With nothing assigned, the whole library right here, starting at the student's level. */
function Library({ level }: { level: Level | '' }) {
  const [filters, setFilters] = useState<ExerciseFilters>({ category: '', level, q: '', mine: '' });
  return (
    <section className="stack" style={{ gap: 12 }}>
      <h2>{t('Choose an exercise')}</h2>
      <ExerciseBrowser filters={filters} set={(key, value) => setFilters((f) => ({ ...f, [key]: value }))} />
    </section>
  );
}
