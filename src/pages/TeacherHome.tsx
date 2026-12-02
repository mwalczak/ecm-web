import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, unwrap } from '../api/client';
import { DueBadge, Empty, LevelBadge, Loaded, PageHead, ScoreText, StatusBadge } from '../components/ui';
import { formatDate } from '../format';
import { useMe } from '../session';

export function TeacherHome() {
  const me = useMe().data;
  const pending = useQuery({
    queryKey: ['attempts', { pending: true }],
    queryFn: () => unwrap(api.GET('/v1/attempts', { params: { query: { pending: true, limit: 100 } } })),
  });
  const open = useQuery({
    queryKey: ['assignments', 'open'],
    queryFn: () => unwrap(api.GET('/v1/assignments', { params: { query: { status: 'open', limit: 50 } } })),
  });
  const recent = useQuery({
    queryKey: ['attempts', 'recent'],
    queryFn: () => unwrap(api.GET('/v1/attempts', { params: { query: { limit: 10 } } })),
  });
  return (
    <div className="stack">
      <PageHead
        title={`Hello${me?.name ? `, ${me.name.split(' ')[0]}` : ''}!`}
        sub="What your students are doing."
        actions={
          <>
            <Link className="btn ghost" to="/students">
              Add a student
            </Link>
            <Link className="btn accent" to="/exercises/new">
              New exercise
            </Link>
          </>
        }
      />
      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h2>To review</h2>
            <Link to="/review" className="small">
              All
            </Link>
          </div>
          <Loaded query={pending}>
            {(page) =>
              page.items.length === 0 ? (
                <p className="muted">Nothing waiting. Open answers show up here.</p>
              ) : (
                <ul className="list">
                  {page.items.slice(0, 6).map((a) => (
                    <li key={a.id} className="row">
                      <div style={{ flex: 1 }}>
                        <Link to={`/attempts/${a.id}`} style={{ fontWeight: 700 }}>
                          {a.student.name ?? 'Student'}: {a.exercise_title}
                        </Link>
                        <div className="small muted">{formatDate(a.created_at)}</div>
                      </div>
                      <ScoreText score={a.score} />
                    </li>
                  ))}
                </ul>
              )
            }
          </Loaded>
        </section>
        <section className="card">
          <h2>Latest results</h2>
          <Loaded query={recent}>
            {(page) =>
              page.items.length === 0 ? (
                <p className="muted">No attempts yet.</p>
              ) : (
                <ul className="list">
                  {page.items.map((a) => (
                    <li key={a.id} className="row">
                      <div style={{ flex: 1 }}>
                        <Link to={`/attempts/${a.id}`} style={{ fontWeight: 700 }}>
                          {a.exercise_title}
                        </Link>
                        <div className="small muted">
                          {a.student.name ?? 'Student'} · {formatDate(a.created_at)}
                        </div>
                      </div>
                      <ScoreText score={a.score} />
                    </li>
                  ))}
                </ul>
              )
            }
          </Loaded>
        </section>
      </div>
      <section className="card">
        <h2>Open assignments</h2>
        <Loaded query={open}>
          {(page) =>
            page.items.length === 0 ? (
              <Empty>
                No open assignments. Open an <Link to="/exercises">exercise</Link> to assign it.
              </Empty>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Exercise</th>
                      <th className="hide-sm">Status</th>
                      <th>Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.items.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <Link to={`/students/${a.student.id}`}>{a.student.name ?? 'Unnamed'}</Link>
                        </td>
                        <td>
                          <Link to={`/exercises/${a.exercise.id}`}>{a.exercise.title}</Link>{' '}
                          <LevelBadge level={a.exercise.level} max={a.exercise.level_max} />
                        </td>
                        <td className="hide-sm">
                          <StatusBadge status={a.status} />
                        </td>
                        <td>{a.due_on ? <DueBadge dueOn={a.due_on} /> : <span className="muted">–</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        </Loaded>
      </section>
    </div>
  );
}
