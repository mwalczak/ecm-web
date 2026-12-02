import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, unwrap, type Assignment } from '../api/client';
import { ProgressSummary } from '../components/StudentProgress';
import { CategoryPath, DueBadge, Empty, LevelBadge, Loaded, PageHead, StatusBadge } from '../components/ui';
import { formatDate } from '../format';
import { useMe } from '../session';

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
  const progress = useQuery({
    queryKey: ['progress', 'me'],
    queryFn: () => unwrap(api.GET('/v1/students/{id}/progress', { params: { path: { id: 'me' } } })),
  });
  return (
    <div className="stack">
      <PageHead
        title={`Hello${me?.name ? `, ${me.name.split(' ')[0]}` : ''}!`}
        sub="Your exercises, soonest due first."
        actions={<LevelBadge level={me?.level} />}
      />
      <section className="card">
        <div className="card-head">
          <h2>To do</h2>
        </div>
        <Loaded query={open}>
          {(page) =>
            page.items.length === 0 ? (
              <Empty>Nothing to do right now. Your teacher will add exercises soon.</Empty>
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
      <section>
        <h2 style={{ marginBottom: 12 }}>Your progress</h2>
        <Loaded query={progress}>{(p) => <ProgressSummary progress={p} />}</Loaded>
      </section>
      <section className="card">
        <h2>Recently done</h2>
        <Loaded query={done}>
          {(page) =>
            page.items.length === 0 ? (
              <p className="muted">Nothing finished yet.</p>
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
  const action = a.status === 'assigned' ? 'Start' : 'Open';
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
          {a.last_attempt_at && <span className="muted">last tried {formatDate(a.last_attempt_at)}</span>}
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
