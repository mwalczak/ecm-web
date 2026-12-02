import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, LEVELS, unwrap, type Level, type Student, type StudentContext } from '../api/client';
import { KeysPanel } from '../components/KeysPanel';
import { MistakeList, ProgressSummary } from '../components/StudentProgress';
import { useToast } from '../components/Toast';
import { BackLink, DueBadge, LevelBadge, Loaded, PageHead, ScoreText, StatusBadge } from '../components/ui';
import { displayName, formatDate } from '../format';

export function StudentPage() {
  const { id = '' } = useParams();
  const context = useQuery({
    queryKey: ['context', id],
    queryFn: () => unwrap(api.GET('/v1/students/{id}/context', { params: { path: { id }, query: { mistakes: 0 } } })),
  });
  return <Loaded query={context}>{(c) => <StudentView context={c} />}</Loaded>;
}

function StudentView({ context }: { context: StudentContext }) {
  const s = context.student;
  const [tab, setTab] = useState<'overview' | 'mistakes' | 'profile'>('overview');
  return (
    <div className="stack">
      <div>
        <BackLink to="/students">Students</BackLink>
        <PageHead
          title={
            <span className="row" style={{ gap: 12 }}>
              {displayName(s)} <LevelBadge level={s.level} />
            </span>
          }
          sub={[s.email, s.native_language && `native: ${s.native_language}`, s.goals].filter(Boolean).join(' · ')}
          actions={
            <div className="row" role="tablist">
              {(['overview', 'mistakes', 'profile'] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  className={`btn small ${tab === t ? '' : 'ghost'}`}
                  onClick={() => setTab(t)}
                >
                  {t === 'overview' ? 'Overview' : t === 'mistakes' ? 'Mistakes' : 'Profile & keys'}
                </button>
              ))}
            </div>
          }
        />
        <StudentGroups studentId={s.id} />
        {s.notes && tab === 'overview' && (
          <div className="note feedback">
            <b>Your notes</b>
            {s.notes}
          </div>
        )}
      </div>
      {tab === 'overview' && <Overview context={context} />}
      {tab === 'mistakes' && <MistakeList studentId={s.id} />}
      {tab === 'profile' && (
        <div className="grid-2">
          <ProfileForm student={s} />
          <div className="stack">
            <KeysPanel studentId={s.id} />
            <MakeTeacher student={s} />
            <DeleteStudent student={s} />
          </div>
        </div>
      )}
    </div>
  );
}

function Overview({ context }: { context: StudentContext }) {
  return (
    <div className="stack">
      <ProgressSummary progress={context.progress} />
      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h3>Open assignments</h3>
            <Link to="/exercises" className="small">
              Assign more
            </Link>
          </div>
          {context.open_assignments.length === 0 ? (
            <p className="muted">Nothing open.</p>
          ) : (
            <ul className="list">
              {context.open_assignments.map((a) => (
                <li key={a.id}>
                  <Link to={`/exercises/${a.exercise.id}`} style={{ fontWeight: 700 }}>
                    {a.exercise.title}
                  </Link>
                  <div className="row small" style={{ gap: 6, marginTop: 4 }}>
                    <StatusBadge status={a.status} />
                    <DueBadge dueOn={a.due_on} />
                    <span className="path">{a.exercise.category.path}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <h3>Recent attempts</h3>
          {context.recent_attempts.length === 0 ? (
            <p className="muted">No attempts yet.</p>
          ) : (
            <ul className="list">
              {context.recent_attempts.map((a) => (
                <li key={a.attempt_id} className="row">
                  <div style={{ flex: 1 }}>
                    <Link to={`/attempts/${a.attempt_id}`} style={{ fontWeight: 700 }}>
                      {a.exercise.title}
                    </Link>
                    <div className="small muted">{formatDate(a.at)}</div>
                  </div>
                  <ScoreText score={a.score} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function ProfileForm({ student }: { student: Student }) {
  const toast = useToast();
  const client = useQueryClient();
  const [form, setForm] = useState({
    name: student.name ?? '',
    level: (student.level ?? '') as Level | '',
    native_language: student.native_language ?? '',
    goals: student.goals ?? '',
    notes: student.notes ?? '',
  });
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/v1/students/{id}', {
          params: { path: { id: student.id } },
          body: { ...form, level: form.level || null },
        }),
      ),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['context', student.id] });
      client.invalidateQueries({ queryKey: ['students'] });
      toast.ok('Saved');
    },
    onError: toast.fail,
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }
  return (
    <form className="card" onSubmit={submit}>
      <h3>Profile</h3>
      <div className="stack" style={{ gap: 12 }}>
        <div className="form-grid">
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
            <span>Native language</span>
            <input type="text" value={form.native_language} onChange={set('native_language')} placeholder="pl" />
          </label>
        </div>
        <label className="field">
          <span>Goals</span>
          <textarea value={form.goals} onChange={set('goals')} />
        </label>
        <label className="field">
          <span>
            Your notes <span className="hint">only you and your agents see these</span>
          </span>
          <textarea value={form.notes} onChange={set('notes')} />
        </label>
      </div>
      <div className="form-actions">
        <button className="btn" disabled={save.isPending}>
          Save
        </button>
      </div>
    </form>
  );
}

function MakeTeacher({ student }: { student: Student }) {
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const promote = useMutation({
    mutationFn: () =>
      unwrap(api.PUT('/v1/users/{id}/role', { params: { path: { id: student.id } }, body: { role: 'teacher' } })),
    onSuccess: () => {
      client.invalidateQueries();
      toast.ok(`${displayName(student)} is now a teacher`);
      navigate('/students?tab=teachers');
    },
    onError: toast.fail,
  });
  return (
    <section className="card">
      <h3>Make teacher</h3>
      <p className="small muted" style={{ marginBottom: 12 }}>
        Teachers see every student, category and exercise, review answers and can change roles too. Their answers so far
        are kept, and you can make them a student again later.
      </p>
      <button
        className="btn ghost"
        disabled={promote.isPending}
        onClick={() => confirm(`Make ${displayName(student)} a teacher?`) && promote.mutate()}
      >
        Make {displayName(student)} a teacher
      </button>
    </section>
  );
}

function DeleteStudent({ student }: { student: Student }) {
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/students/{id}', { params: { path: { id: student.id } } })),
    onSuccess: () => {
      client.invalidateQueries();
      toast.ok('Student removed');
      navigate('/students');
    },
    onError: toast.fail,
  });
  return (
    <section className="card">
      <h3>Remove student</h3>
      <p className="small muted" style={{ marginBottom: 12 }}>
        Deletes the account with its keys, assignments and answers. Exercises they made stay.
      </p>
      <button
        className="btn danger"
        disabled={remove.isPending}
        onClick={() =>
          prompt(`Type ${student.email} to remove ${displayName(student)} and all their work.`) === student.email &&
          remove.mutate()
        }
      >
        Remove {displayName(student)}
      </button>
    </section>
  );
}

/** The groups a student is in, with their pause. */
function StudentGroups({ studentId }: { studentId: string }) {
  const groups = useQuery({
    queryKey: ['groups', { student: studentId }],
    queryFn: () => unwrap(api.GET('/v1/groups', { params: { query: { student: studentId } } })),
  });
  const list = groups.data ?? [];
  if (list.length === 0) return null;
  return (
    <div className="row small" style={{ gap: 6, marginBottom: 12 }}>
      <span className="muted">Groups:</span>
      {list.map((g) => {
        const me = g.members.find((m) => m.id === studentId);
        return (
          <Link key={g.id} to={`/groups/${g.id}`} className={`badge ${me?.paused ? 'amber' : ''}`}>
            {g.name}
            {me?.paused && ` · paused${me.paused_until ? ` until ${formatDate(me.paused_until)}` : ''}`}
          </Link>
        );
      })}
    </div>
  );
}
