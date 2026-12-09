import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, unwrap, type Student } from '../api/client';
import { KeysPanel } from '../components/KeysPanel';
import { AgentKeyCard } from '../components/AgentKeyCard';
import { useToast } from '../components/Toast';
import { LevelBadge, Loaded, PageHead } from '../components/ui';
import { useMe } from '../session';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { t } from '../i18n';

export function ProfilePage() {
  const me = useMe().data;
  const student = useQuery({
    queryKey: ['student', 'me'],
    queryFn: () => unwrap(api.GET('/v1/students/{id}', { params: { path: { id: 'me' } } })),
    enabled: me?.role === 'student',
  });
  return (
    <div className="stack">
      <PageHead title={t('Profile')} sub={me?.email} />
      <div className="grid-2">
        {me?.role === 'student' ? (
          <div className="stack">
            <section className="card stack" style={{ gap: 10 }}>
              <h3>{t('Language')}</h3>
              <p className="muted small" style={{ margin: 0 }}>
                {t('The language of menus and buttons. Exercises stay in English.')}
              </p>
              <LanguageSwitch save />
            </section>
            <Loaded query={student}>{(s) => <StudentProfile student={s} />}</Loaded>
          </div>
        ) : (
          <TeacherProfile name={me?.name ?? ''} />
        )}
        {me?.role === 'student' ? <AgentKeyCard /> : <KeysPanel />}
      </div>
    </div>
  );
}

function StudentProfile({ student }: { student: Student }) {
  const toast = useToast();
  const client = useQueryClient();
  const [form, setForm] = useState({
    name: student.name ?? '',
    native_language: student.native_language ?? '',
    goals: student.goals ?? '',
  });
  const save = useMutation({
    mutationFn: () => unwrap(api.PATCH('/v1/students/{id}', { params: { path: { id: 'me' } }, body: form })),
    onSuccess: () => {
      client.invalidateQueries();
      toast.ok(t('Saved'));
    },
    onError: toast.fail,
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }
  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={submit}>
      <div className="card-head" style={{ margin: 0 }}>
        <h3>{t('About you')}</h3>
        <span className="row small muted">
          {t('Level')} <LevelBadge level={student.level} />
        </span>
      </div>
      <label className="field">
        <span>{t('Name')}</span>
        <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label className="field">
        <span>
          {t('Native language')} <span className="hint">{t('code, e.g. pl')}</span>
        </span>
        <input
          type="text"
          value={form.native_language}
          onChange={(e) => setForm({ ...form, native_language: e.target.value })}
        />
      </label>
      <label className="field">
        <span>
          {t('Your goals')}{' '}
          <span className="hint">{t('what you need English for; exercises are made with this in mind')}</span>
        </span>
        <textarea value={form.goals} onChange={(e) => setForm({ ...form, goals: e.target.value })} />
      </label>
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button className="btn" disabled={save.isPending}>
          {t('Save')}
        </button>
      </div>
    </form>
  );
}

/** A teacher's name, shown to students on links they share. */
function TeacherProfile({ name: initial }: { name: string }) {
  const toast = useToast();
  const client = useQueryClient();
  const [name, setName] = useState(initial);
  const save = useMutation({
    mutationFn: () => unwrap(api.PATCH('/v1/me', { body: { name } })),
    onSuccess: () => {
      client.invalidateQueries();
      toast.ok('Saved');
    },
    onError: toast.fail,
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }
  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={submit}>
      <h3>Teacher</h3>
      <p className="muted" style={{ margin: 0 }}>
        You manage students, categories and exercises. Give an AI agent a key below to prepare and assign exercises for
        you.
      </p>
      <label className="field">
        <span>
          Name <span className="hint">students see it on links you share</span>
        </span>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button className="btn" disabled={save.isPending}>
          Save
        </button>
      </div>
    </form>
  );
}
