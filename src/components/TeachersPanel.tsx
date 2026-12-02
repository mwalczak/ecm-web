import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap, type Schemas } from '../api/client';
import { displayName, formatDate } from '../format';
import { useMe } from '../session';
import { useToast } from './Toast';
import { Loaded } from './ui';

type Teacher = Schemas['Teacher'];

/** The teachers, with a way to make one a student again. */
export function TeachersPanel() {
  const me = useMe().data;
  const toast = useToast();
  const client = useQueryClient();
  const teachers = useQuery({ queryKey: ['teachers'], queryFn: () => unwrap(api.GET('/v1/teachers')) });
  const demote = useMutation({
    mutationFn: (t: Teacher) =>
      unwrap(api.PUT('/v1/users/{id}/role', { params: { path: { id: t.id } }, body: { role: 'student' } })),
    onSuccess: (user) => {
      client.invalidateQueries();
      toast.ok(`${displayName(user)} is a student again`);
    },
    onError: toast.fail,
  });
  return (
    <section className="card" id="teachers">
      <div className="card-head">
        <h2>Teachers</h2>
        <span className="small muted">To add one, open a student's page → Profile & keys → Make teacher.</span>
      </div>
      <Loaded query={teachers}>
        {(list) => (
          <ul className="list">
            {list.map((t) => (
              <li key={t.id} className="row">
                <div style={{ flex: 1, minWidth: 200 }}>
                  <b>{displayName(t)}</b>
                  {t.id === me?.id && (
                    <span className="badge grey" style={{ marginLeft: 8 }}>
                      you
                    </span>
                  )}
                  <div className="small muted">
                    {t.email} · since {formatDate(t.created_at)}
                  </div>
                </div>
                {t.from_config ? (
                  <span className="small muted" title="Set by the server's TEACHER_EMAILS setting">
                    set by the server
                  </span>
                ) : (
                  t.id !== me?.id && (
                    <button
                      className="btn danger small"
                      disabled={demote.isPending}
                      onClick={() => confirm(`Make ${displayName(t)} a student again?`) && demote.mutate(t)}
                    >
                      Make student
                    </button>
                  )
                )}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </section>
  );
}
