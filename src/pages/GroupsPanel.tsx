import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, LEVELS, unwrap, type Level } from '../api/client';
import { StudentPicker } from '../components/StudentPicker';
import { useToast } from '../components/Toast';
import { Empty, LevelBadge, Loaded } from '../components/ui';
import { displayName } from '../format';

/** The list of groups and a form for a new one. */
export function GroupsPanel() {
  const [adding, setAdding] = useState(false);
  const groups = useQuery({ queryKey: ['groups'], queryFn: () => unwrap(api.GET('/v1/groups')) });
  return (
    <div className="stack">
      <div className="row">
        <p className="muted" style={{ flex: 1, minWidth: 220 }}>
          Share exercises and links with a whole group at once. Pause students who are away: they get nothing shared
          with the group until they're back.
        </p>
        <button className="btn accent" onClick={() => setAdding((a) => !a)}>
          {adding ? 'Close' : 'New group'}
        </button>
      </div>
      {adding && <NewGroup onDone={() => setAdding(false)} />}
      <Loaded query={groups}>
        {(list) =>
          list.length === 0 ? (
            <Empty>No groups yet. Create one for a class or a course.</Empty>
          ) : (
            <div className="grid-2">
              {list.map((g) => {
                const paused = g.members.length - g.active;
                return (
                  <Link
                    key={g.id}
                    to={`/groups/${g.id}`}
                    className="card"
                    style={{ color: 'inherit', textDecoration: 'none' }}
                  >
                    <div className="row" style={{ gap: 8 }}>
                      <b style={{ fontSize: '1.1rem', color: 'var(--blue)' }}>{g.name}</b>
                      {g.level && <LevelBadge level={g.level} />}
                    </div>
                    {g.description && (
                      <p className="small muted" style={{ marginTop: 4 }}>
                        {g.description}
                      </p>
                    )}
                    <div className="row small" style={{ gap: 6, marginTop: 10 }}>
                      <span className="badge green">{g.active} active</span>
                      {paused > 0 && <span className="badge amber">{paused} paused</span>}
                    </div>
                    <p className="small muted" style={{ marginTop: 8 }}>
                      {g.members.map((m) => displayName(m)).join(', ') || 'No students yet'}
                    </p>
                  </Link>
                );
              })}
            </div>
          )
        }
      </Loaded>
    </div>
  );
}

function NewGroup({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', description: '', level: '' as Level | '', student_ids: [] as string[] });
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/groups', {
          body: { ...form, description: form.description || null, level: form.level || null },
        }),
      ),
    onSuccess: (g) => {
      client.invalidateQueries({ queryKey: ['groups'] });
      toast.ok(`${g.name} created`);
      onDone();
      navigate(`/groups/${g.id}`);
    },
    onError: toast.fail,
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate();
  }
  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={submit}>
      <h3>New group</h3>
      <div className="form-grid">
        <label className="field">
          <span>Name</span>
          <input
            type="text"
            required
            placeholder="e.g. Tuesday B2"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            autoFocus
          />
        </label>
        <label className="field">
          <span>
            Level <span className="hint">optional</span>
          </span>
          <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as Level | '' })}>
            <option value="">–</option>
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>
          Description <span className="hint">optional, e.g. when they meet</span>
        </span>
        <input
          type="text"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </label>
      <div className="field">
        <span>Students</span>
        <StudentPicker value={form.student_ids} onChange={(student_ids) => setForm({ ...form, student_ids })} />
      </div>
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button type="button" className="btn ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn" disabled={create.isPending}>
          Create group
        </button>
      </div>
    </form>
  );
}
