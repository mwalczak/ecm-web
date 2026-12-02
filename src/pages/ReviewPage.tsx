import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, unwrap } from '../api/client';
import { Empty, Loaded, PageHead, ScoreText } from '../components/ui';
import { formatDate } from '../format';

/** Attempts with open answers waiting for the teacher. */
export function ReviewPage() {
  const pending = useQuery({
    queryKey: ['attempts', { pending: true }],
    queryFn: () => unwrap(api.GET('/v1/attempts', { params: { query: { pending: true, limit: 100 } } })),
  });
  return (
    <div className="stack">
      <PageHead
        title="Review"
        sub="Open answers to grade. You can also accept answers the automatic check marked wrong, from any result."
      />
      <Loaded query={pending}>
        {(page) =>
          page.items.length === 0 ? (
            <Empty>All caught up. Nothing waits for review.</Empty>
          ) : (
            <section className="card">
              <ul className="list">
                {page.items.map((a) => {
                  const open = a.answers.filter((x) => x.correct == null);
                  return (
                    <li key={a.id} className="row">
                      <div style={{ flex: 1, minWidth: 220 }}>
                        <Link to={`/attempts/${a.id}`} style={{ fontWeight: 800 }}>
                          {a.student.name ?? 'Student'}: {a.exercise_title}
                        </Link>
                        <div className="small muted">
                          {formatDate(a.created_at)} · {open.length} open {open.length === 1 ? 'answer' : 'answers'}
                        </div>
                        <p className="small" style={{ marginTop: 4 }}>
                          “{open[0]?.given.slice(0, 140)}
                          {(open[0]?.given.length ?? 0) > 140 ? '…' : ''}”
                        </p>
                      </div>
                      <ScoreText score={a.score} />
                      <Link className="btn small" to={`/attempts/${a.id}`}>
                        Review
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )
        }
      </Loaded>
    </div>
  );
}
