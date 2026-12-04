import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, LEVELS, unwrap, type Level } from '../api/client';
import { GroupsPanel } from './GroupsPanel';
import { useToast } from '../components/Toast';
import { Empty, LevelBadge, Loaded, PageHead } from '../components/ui';
import { displayName, formatDate } from '../format';

const TABS = [
  ['students', 'Students'],
  ['groups', 'Groups'],
] as const;

/** Students and groups, as tabs (`?tab=groups`). */
export function StudentsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(([t]) => t === params.get('tab'))?.[0] ?? 'students';
  return (
    <div className="stack">
      <PageHead
        title="Students"
        actions={
          <div className="row" role="tablist">
            {TABS.map(([t, label]) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                className={`btn small ${tab === t ? '' : 'ghost'}`}
                onClick={() => setParams(t === 'students' ? {} : { tab: t }, { replace: true })}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />
      {tab === 'students' && <StudentsList />}
      {tab === 'groups' && <GroupsPanel />}
    </div>
  );
}

function StudentsList() {
  const [q, setQ] = useState('');
  const [level, setLevel] = useState<Level | ''>('');
  const [adding, setAdding] = useState(false);
  const students = useQuery({
    queryKey: ['students', { q, level }],
    queryFn: () =>
      unwrap(
        api.GET('/v1/students', { params: { query: { q: q || undefined, level: level || undefined, limit: 200 } } }),
      ),
    placeholderData: (previous) => previous,
  });
  return (
    <div className="stack">
      {adding && <AddStudent onDone={() => setAdding(false)} />}
      <div className="row">
        <input
          type="search"
          placeholder="Search by name or e-mail"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ maxWidth: 320 }}
        />
        <select value={level} onChange={(e) => setLevel(e.target.value as Level | '')} style={{ width: 'auto' }}>
          <option value="">All levels</option>
          {LEVELS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <span className="spacer" />
        <button className="btn accent" onClick={() => setAdding((a) => !a)}>
          {adding ? 'Close' : 'Add a student'}
        </button>
      </div>
      <Loaded query={students}>
        {(page) =>
          page.items.length === 0 ? (
            <Empty>{q || level ? 'No students match.' : 'No students yet. Add the first one.'}</Empty>
          ) : (
            <section className="card table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Level</th>
                    <th className="hide-sm">Native language</th>
                    <th className="hide-sm">Goals</th>
                    <th className="hide-sm">Since</th>
                  </tr>
                </thead>
                <tbody>
                  {page.items.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <Link to={`/students/${s.id}`} style={{ fontWeight: 700 }}>
                          {displayName(s)}
                        </Link>
                        <div className="small muted">{s.email}</div>
                      </td>
                      <td>
                        <LevelBadge level={s.level} />
                      </td>
                      <td className="hide-sm">{s.native_language ?? <span className="muted">–</span>}</td>
                      <td className="small hide-sm">{s.goals ?? <span className="muted">–</span>}</td>
                      <td className="small muted hide-sm">{formatDate(s.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )
        }
      </Loaded>
    </div>
  );
}

function AddStudent({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', name: '', level: '' as Level | '', native_language: 'pl', goals: '' });
  const info = useQuery({ queryKey: ['info'], queryFn: () => unwrap(api.GET('/v1/info')), staleTime: Infinity });
  const emails = info.data?.welcome_emails ?? false;
  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/students', {
          body: {
            email: form.email,
            name: form.name || null,
            level: form.level || null,
            native_language: form.native_language || null,
            goals: form.goals || null,
          },
        }),
      ),
    onSuccess: (s) => {
      client.invalidateQueries({ queryKey: ['students'] });
      toast.ok(
        emails
          ? `${displayName(s)} added. Their key is on its way by e-mail.`
          : `${displayName(s)} added. They sign in with Google using this e-mail address.`,
      );
      onDone();
      navigate(`/students/${s.id}`);
    },
    onError: toast.fail,
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate();
  }
  return (
    <form className="card" onSubmit={submit}>
      <h2>Add a student</h2>
      <div className="form-grid">
        <label className="field">
          <span>E-mail</span>
          <input type="email" required value={form.email} onChange={set('email')} autoFocus />
        </label>
        <label className="field">
          <span>Name</span>
          <input type="text" value={form.name} onChange={set('name')} />
        </label>
        <label className="field">
          <span>Level</span>
          <select value={form.level} onChange={set('level')}>
            <option value="">Not assessed yet</option>
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>
            Native language <span className="hint">code, e.g. pl</span>
          </span>
          <input type="text" value={form.native_language} onChange={set('native_language')} maxLength={8} />
        </label>
      </div>
      <label className="field" style={{ marginTop: 14 }}>
        <span>Goals</span>
        <input
          type="text"
          value={form.goals}
          onChange={set('goals')}
          placeholder="e.g. job interviews in IT, C1 Advanced in June"
        />
      </label>
      <p className="small muted" style={{ marginTop: 12 }}>
        {emails
          ? 'The student gets an e-mail with their personal key to sign in and to give to their AI agent.'
          : 'No e-mail is sent: the student signs in with Google at this address. For an AI agent, they create a key in their Profile.'}
      </p>
      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn" disabled={add.isPending}>
          {add.isPending ? 'Adding…' : 'Add student'}
        </button>
      </div>
    </form>
  );
}
