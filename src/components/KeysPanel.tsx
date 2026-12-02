import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, unwrap, type ApiKey, type NewApiKey } from '../api/client';
import { formatDate } from '../format';
import { useToast } from './Toast';
import { Loaded } from './ui';

/** API keys: one per AI agent or device. A new key is shown once. */
export function KeysPanel({ studentId }: { studentId?: string }) {
  const toast = useToast();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [created, setCreated] = useState<NewApiKey | null>(null);
  const queryKey = ['keys', studentId ?? 'me'];
  const keys = useQuery({
    queryKey,
    queryFn: () =>
      studentId
        ? unwrap(api.GET('/v1/students/{id}/keys', { params: { path: { id: studentId } } }))
        : unwrap(api.GET('/v1/me/keys')),
  });
  const create = useMutation({
    mutationFn: () =>
      studentId
        ? unwrap(
            api.POST('/v1/students/{id}/keys', { params: { path: { id: studentId } }, body: { name: name || null } }),
          )
        : unwrap(api.POST('/v1/me/keys', { body: { name: name || null } })),
    onSuccess: (key) => {
      setCreated(key);
      setName('');
      client.invalidateQueries({ queryKey });
    },
    onError: toast.fail,
  });
  const revoke = useMutation({
    mutationFn: (key: ApiKey) => unwrap(api.DELETE('/v1/keys/{id}', { params: { path: { id: key.id } } })),
    onSuccess: () => {
      client.invalidateQueries({ queryKey });
      toast.ok('Key revoked');
    },
    onError: toast.fail,
  });
  return (
    <section className="card">
      <h3>API keys</h3>
      <p className="small muted" style={{ marginBottom: 12 }}>
        Give a key to an AI agent so it can read {studentId ? 'the student’s' : 'your'} history and prepare exercises.
        Agents read <a href="/api/skills/ecm-lesson-prep/SKILL.md">the lesson-prep guide</a>. Use one key per agent and
        revoke any you no longer use.
      </p>
      {created && (
        <div className="stack" style={{ gap: 8, marginBottom: 14 }}>
          <p className="small">
            <b>Copy the new key now</b>: it won’t be shown again.
          </p>
          <code className="secret">{created.key}</code>
          <div className="row">
            <button
              className="btn small"
              onClick={() => navigator.clipboard.writeText(created.key).then(() => toast.ok('Copied'), toast.fail)}
            >
              Copy
            </button>
            <button className="btn ghost small" onClick={() => setCreated(null)}>
              Done
            </button>
          </div>
        </div>
      )}
      <Loaded query={keys}>
        {(list) => (
          <ul className="list">
            {list.map((k) => (
              <li key={k.id} className="row">
                <div style={{ flex: 1 }}>
                  <b>{k.name ?? 'Unnamed key'}</b> <code className="muted">{k.prefix}…</code>
                  <div className="small muted">
                    Created {formatDate(k.created_at)}
                    {k.last_used_at && ` · last used ${formatDate(k.last_used_at)}`}
                    {k.revoked_at && ` · revoked ${formatDate(k.revoked_at)}`}
                  </div>
                </div>
                {!k.revoked_at && (
                  <button
                    className="btn danger small"
                    onClick={() =>
                      confirm(`Revoke "${k.name ?? k.prefix}"? Anything using it stops working.`) && revoke.mutate(k)
                    }
                  >
                    Revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
      <form
        className="row"
        style={{ marginTop: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <input
          type="text"
          placeholder="What it's for, e.g. Claude agent"
          aria-label="Key name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ flex: 1, minWidth: 200 }}
        />
        <button className="btn" disabled={create.isPending}>
          New key
        </button>
      </form>
    </section>
  );
}
