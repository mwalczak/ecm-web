import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, LEVELS, unwrap, type Level, type Schemas } from '../api/client';
import { StudentPicker } from '../components/StudentPicker';
import { useToast } from '../components/Toast';
import { BackLink, LevelBadge, Loaded, PageHead } from '../components/ui';
import { displayName, formatDate } from '../format';

type Group = Schemas['Group'];
type Member = Schemas['Member'];

export function GroupPage() {
  const { id = '' } = useParams();
  const group = useQuery({
    queryKey: ['groups', id],
    queryFn: () => unwrap(api.GET('/v1/groups/{id}', { params: { path: { id } } })),
  });
  return <Loaded query={group}>{(g) => <GroupView group={g} />}</Loaded>;
}

/** Every change answers with the updated group: show it and refresh the lists that depend on it. */
function useGroupMutation<T>(group: Group, fn: (arg: T) => Promise<Group>, done: string) {
  const toast = useToast();
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (g) => {
      client.setQueryData(['groups', group.id], g);
      client.invalidateQueries({ queryKey: ['groups'], exact: true });
      toast.ok(done);
    },
    onError: toast.fail,
  });
}

function GroupView({ group }: { group: Group }) {
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState<string[]>([]);
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const add = useGroupMutation(
    group,
    (ids: string[]) =>
      unwrap(api.POST('/v1/groups/{id}/members', { params: { path: { id: group.id } }, body: { student_ids: ids } })),
    'Students added',
  );
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/groups/{id}', { params: { path: { id: group.id } } })),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['groups'] });
      toast.ok('Group deleted');
      navigate('/students?tab=groups');
    },
    onError: toast.fail,
  });
  const members = new Set(group.members.map((m) => m.id));
  const paused = group.members.length - group.active;
  return (
    <div className="stack">
      <div>
        <BackLink to="/students?tab=groups">Groups</BackLink>
        <PageHead
          title={
            <span className="row" style={{ gap: 12 }}>
              {group.name} {group.level && <LevelBadge level={group.level} />}
            </span>
          }
          sub={[group.description, `${group.active} active`, paused > 0 && `${paused} paused`]
            .filter(Boolean)
            .join(' · ')}
          actions={
            <button className="btn ghost" onClick={() => setEditing((e) => !e)}>
              {editing ? 'Close' : 'Edit'}
            </button>
          }
        />
      </div>
      {editing && <EditGroup group={group} onDone={() => setEditing(false)} />}
      <div className="layout main-side">
        <section className="card">
          <h3>Students</h3>
          {group.members.length === 0 ? (
            <p className="muted">No students yet. Add some on the right.</p>
          ) : (
            <ul className="list">
              {group.members.map((m) => (
                <MemberRow key={m.id} group={group} member={m} />
              ))}
            </ul>
          )}
        </section>
        <div className="stack">
          <section className="card stack" style={{ gap: 10 }}>
            <h3>Share with this group</h3>
            <p className="small muted">
              Open an exercise and choose the group under Assign, or share a link with “Selected students” and tick the
              group. Students on a pause are skipped.
            </p>
            <div className="row">
              <Link className="btn small" to="/exercises">
                Exercises
              </Link>
              <Link className="btn ghost small" to="/links">
                Links
              </Link>
            </div>
          </section>
          <section className="card stack" style={{ gap: 10 }}>
            <h3>Add students</h3>
            <StudentPicker value={adding} onChange={(ids) => setAdding(ids.filter((i) => !members.has(i)))} />
            <button
              className="btn"
              disabled={adding.length === 0 || add.isPending}
              onClick={() => add.mutate(adding, { onSuccess: () => setAdding([]) })}
            >
              Add{adding.length > 0 && ` ${adding.length}`}
            </button>
          </section>
          <section className="card">
            <h3>Delete group</h3>
            <p className="small muted" style={{ marginBottom: 12 }}>
              Students keep everything already shared with them.
            </p>
            <button
              className="btn danger"
              disabled={remove.isPending}
              onClick={() => confirm(`Delete ${group.name}?`) && remove.mutate()}
            >
              Delete {group.name}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

function MemberRow({ group, member }: { group: Group; member: Member }) {
  const [pausing, setPausing] = useState(false);
  const [until, setUntil] = useState('');
  const name = displayName(member);
  const path = { params: { path: { id: group.id, student_id: member.id } } };
  const setPause = useGroupMutation(
    group,
    (body: { paused: boolean; paused_until: string | null }) =>
      unwrap(api.PATCH('/v1/groups/{id}/members/{student_id}', { ...path, body })),
    member.paused ? `${name} is back` : `${name} is paused`,
  );
  const remove = useGroupMutation(
    group,
    () => unwrap(api.DELETE('/v1/groups/{id}/members/{student_id}', path)),
    `${name} removed from the group`,
  );
  const today = new Date().toISOString().slice(0, 10);
  return (
    <li className="stack" style={{ gap: 8 }}>
      <div className="row">
        <div style={{ flex: 1, minWidth: 180 }}>
          <Link to={`/students/${member.id}`} style={{ fontWeight: 700 }}>
            {name}
          </Link>{' '}
          <LevelBadge level={member.level} />
          <div className="small" style={{ marginTop: 4 }}>
            {member.paused ? (
              <span className="badge amber">
                Paused{member.paused_until ? ` until ${formatDate(member.paused_until)}` : ''}
              </span>
            ) : (
              <span className="badge green">Active</span>
            )}
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {member.paused ? (
            <button
              className="btn small"
              disabled={setPause.isPending}
              onClick={() => setPause.mutate({ paused: false, paused_until: null })}
            >
              Resume
            </button>
          ) : (
            <button className="btn ghost small" onClick={() => setPausing((p) => !p)}>
              Pause
            </button>
          )}
          <button
            className="btn danger small"
            disabled={remove.isPending}
            onClick={() => confirm(`Remove ${name} from ${group.name}?`) && remove.mutate(undefined)}
          >
            Remove
          </button>
        </div>
      </div>
      {pausing && !member.paused && (
        <form
          className="row pause-form"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            setPause.mutate({ paused: true, paused_until: until || null }, { onSuccess: () => setPausing(false) });
          }}
        >
          <label className="row small" style={{ gap: 8 }}>
            Until (optional)
            <input
              type="date"
              min={today}
              value={until}
              onChange={(e) => setUntil(e.target.value)}
              style={{ width: 'auto' }}
            />
          </label>
          <button className="btn small" disabled={setPause.isPending}>
            Pause {name}
          </button>
          <span className="small muted">{until ? 'Active again the day after.' : 'Until you resume them.'}</span>
        </form>
      )}
    </li>
  );
}

function EditGroup({ group, onDone }: { group: Group; onDone: () => void }) {
  const [form, setForm] = useState({
    name: group.name,
    description: group.description ?? '',
    level: (group.level ?? '') as Level | '',
  });
  const save = useGroupMutation(
    group,
    () =>
      unwrap(
        api.PATCH('/v1/groups/{id}', {
          params: { path: { id: group.id } },
          body: { ...form, level: form.level || null },
        }),
      ),
    'Saved',
  );
  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate(undefined, { onSuccess: onDone });
  }
  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={submit}>
      <div className="form-grid">
        <label className="field">
          <span>Name</span>
          <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="field">
          <span>Level</span>
          <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as Level | '' })}>
            <option value="">–</option>
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Description</span>
        <input
          type="text"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </label>
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button type="button" className="btn ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn" disabled={save.isPending}>
          Save
        </button>
      </div>
    </form>
  );
}
