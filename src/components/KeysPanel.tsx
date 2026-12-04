import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, unwrap, type ApiKey, type NewApiKey } from '../api/client';
import { formatDate } from '../format';
import { useToast } from './Toast';
import { Loaded } from './ui';
import { t } from '../i18n';
import { useIsTeacher } from '../session';

/** API keys: one per AI agent or device. A new key is shown once. */
export function KeysPanel({ studentId }: { studentId?: string }) {
  const toast = useToast();
  const client = useQueryClient();
  const teacher = useIsTeacher();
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
      toast.ok(t('Key revoked'));
    },
    onError: toast.fail,
  });
  return (
    <section className="card">
      <h3>{t('API keys')}</h3>
      <p className="small muted" style={{ marginBottom: 12 }}>
        {studentId
          ? 'Give a key to an AI agent so it can read the student’s history and prepare exercises.'
          : t('Give a key to an AI agent so it can read your history and prepare exercises.')}{' '}
        {studentId || !teacher ? (
          <>
            {t('Agents read')} <a href="/api/skills/ecm-student/SKILL.md">{t('the student guide')}</a>.{' '}
          </>
        ) : (
          <>
            Agents read <a href="/api/skills/ecm-teacher/SKILL.md">the teacher guide</a>.{' '}
          </>
        )}
        {t('Use one key per agent and revoke any you no longer use.')}
      </p>
      {created && (
        <div className="stack" style={{ gap: 8, marginBottom: 14 }}>
          <p className="small">
            <b>{t('Copy the new key now')}</b>: {t('it won’t be shown again.')}
          </p>
          <code className="secret">{created.key}</code>
          <div className="row">
            <button
              className="btn small"
              onClick={() => navigator.clipboard.writeText(created.key).then(() => toast.ok(t('Copied')), toast.fail)}
            >
              {t('Copy')}
            </button>
            <button className="btn ghost small" onClick={() => setCreated(null)}>
              {t('Done')}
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
                  <b>{k.name ?? t('Unnamed key')}</b> <code className="muted">{k.prefix}…</code>
                  <div className="small muted">
                    {t('Created {date}', { date: formatDate(k.created_at) })}
                    {k.last_used_at && ` · ${t('last used {date}', { date: formatDate(k.last_used_at) })}`}
                    {k.revoked_at && ` · ${t('revoked {date}', { date: formatDate(k.revoked_at) })}`}
                  </div>
                </div>
                {!k.revoked_at && (
                  <button
                    className="btn danger small"
                    onClick={() =>
                      confirm(t('Revoke “{name}”? Anything using it stops working.', { name: k.name ?? k.prefix })) &&
                      revoke.mutate(k)
                    }
                  >
                    {t('Revoke')}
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
          placeholder={t("What it's for, e.g. Claude agent")}
          aria-label={t('Key name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ flex: 1, minWidth: 200 }}
        />
        <button className="btn" disabled={create.isPending}>
          {t('New key')}
        </button>
      </form>
    </section>
  );
}
