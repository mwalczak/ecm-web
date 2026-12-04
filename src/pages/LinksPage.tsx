import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, LEVELS, unwrap, type Level, type Schemas } from '../api/client';
import { CategorySelect } from '../components/CategorySelect';
import { StudentPicker } from '../components/StudentPicker';
import { useToast } from '../components/Toast';
import { Empty, LevelBadge, Loaded, PageHead } from '../components/ui';
import { displayName, formatDate } from '../format';
import { useIsTeacher, useMe } from '../session';
import { t } from '../i18n';

type Link = Schemas['Link'];
type Audience = Schemas['Audience'];

const AUDIENCES: { value: Audience; label: string }[] = [
  { value: 'teachers', label: 'Teachers only' },
  { value: 'all_students', label: 'All students' },
  { value: 'selected_students', label: 'Selected students' },
];

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Links grouped by category, general links last. */
function byCategory(links: Link[]): { title: string; links: Link[] }[] {
  const groups: { title: string; links: Link[] }[] = [];
  for (const l of links) {
    const title = l.category?.path ?? t('General');
    const group = groups.find((g) => g.title === title);
    if (group) group.links.push(l);
    else groups.push({ title, links: [l] });
  }
  return groups;
}

export function LinksPage() {
  return useIsTeacher() ? <TeacherLinks /> : <StudentLinks />;
}

/** Teachers: every link, who it is shared with, and sharing new ones. */
function TeacherLinks() {
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const filters = {
    q: params.get('q') ?? '',
    category: params.get('category') ?? '',
    level: (params.get('level') ?? '') as Level | '',
    audience: (params.get('audience') ?? '') as Audience | '',
    student: params.get('student') ?? '',
  };
  const set = (key: keyof typeof filters, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const links = useQuery({
    queryKey: ['links', filters],
    queryFn: () =>
      unwrap(
        api.GET('/v1/links', {
          params: {
            query: {
              q: filters.q || undefined,
              category: filters.category || undefined,
              level: filters.level || undefined,
              audience: filters.audience || undefined,
              student: filters.student || undefined,
            },
          },
        }),
      ),
    placeholderData: (previous) => previous,
  });
  const students = useQuery({
    queryKey: ['students', 'all'],
    queryFn: () => unwrap(api.GET('/v1/students', { params: { query: { limit: 200 } } })),
  });
  const filtered = Object.values(filters).some(Boolean);
  return (
    <div className="stack">
      <PageHead
        title="Links"
        sub="Useful pages: keep them for teachers, or share them with all students or chosen ones."
        actions={
          <button className="btn accent" onClick={() => setAdding((a) => !a)}>
            {adding ? 'Close' : 'Share a link'}
          </button>
        }
      />
      {adding && <LinkForm onDone={() => setAdding(false)} />}
      <div className="filters">
        <input
          type="search"
          placeholder="Search titles, descriptions, addresses"
          aria-label="Search"
          value={filters.q}
          onChange={(e) => set('q', e.target.value)}
        />
        <CategorySelect value={filters.category} onChange={(v) => set('category', v)} empty="All categories" filter />
        <select aria-label="Level" value={filters.level} onChange={(e) => set('level', e.target.value)}>
          <option value="">All levels</option>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              For {l}
            </option>
          ))}
        </select>
        <select aria-label="Who sees it" value={filters.audience} onChange={(e) => set('audience', e.target.value)}>
          <option value="">Anyone</option>
          {AUDIENCES.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Shared with student"
          value={filters.student}
          onChange={(e) => set('student', e.target.value)}
        >
          <option value="">Any student</option>
          {(students.data?.items ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              Seen by {displayName(s)}
            </option>
          ))}
        </select>
      </div>
      <Loaded query={links}>
        {(list) =>
          list.length === 0 ? (
            <Empty>{filtered ? 'No links match.' : 'Nothing shared yet. Share the first useful page.'}</Empty>
          ) : (
            byCategory(list).map((g) => (
              <section key={g.title} className="stack" style={{ gap: 10 }}>
                <h2>{g.title}</h2>
                {g.links.map((l) => (
                  <LinkCard key={l.id} link={l} editable />
                ))}
              </section>
            ))
          )
        }
      </Loaded>
    </div>
  );
}

/** Students: the links shared with them, for their level by default. */
function StudentLinks() {
  const me = useMe().data;
  const [mine, setMine] = useState(true);
  const level = mine ? (me?.level ?? undefined) : undefined;
  const links = useQuery({
    queryKey: ['links', 'me', level ?? 'all'],
    queryFn: () => unwrap(api.GET('/v1/links', { params: { query: { level } } })),
  });
  return (
    <div className="stack">
      <PageHead
        title={t('Links')}
        sub={t('Pages your teacher recommends: reading, listening, dictionaries and more.')}
        actions={
          me?.level && (
            <div className="row" role="group" aria-label={t('Level')}>
              <button className={`btn small ${mine ? '' : 'ghost'}`} onClick={() => setMine(true)}>
                {t('For my level ({level})', { level: me.level })}
              </button>
              <button className={`btn small ${mine ? 'ghost' : ''}`} onClick={() => setMine(false)}>
                {t('All levels')}
              </button>
            </div>
          )
        }
      />
      <Loaded query={links}>
        {(list) =>
          list.length === 0 ? (
            <Empty>
              {mine && me?.level ? t('Nothing for your level yet. Try “All levels”.') : t('Nothing shared yet.')}
            </Empty>
          ) : (
            byCategory(list).map((g) => (
              <section key={g.title} className="stack" style={{ gap: 10 }}>
                <h2>{g.title}</h2>
                {g.links.map((l) => (
                  <LinkCard key={l.id} link={l} />
                ))}
              </section>
            ))
          )
        }
      </Loaded>
    </div>
  );
}

function AudienceBadge({ link }: { link: Link }) {
  if (link.audience === 'teachers') return <span className="badge grey">Teachers only</span>;
  if (link.audience === 'all_students') return <span className="badge green">All students</span>;
  const names = link.students.map((s) => displayName(s));
  return (
    <span className="badge" title={names.join(', ')}>
      {names.length <= 2 ? names.join(', ') : `${names.length} students`}
    </span>
  );
}

/** Teachers: who has read a link shared with students. */
function ReadBy({ link }: { link: Link }) {
  const names = link.read_by.map((s) => displayName(s));
  const of = link.audience === 'selected_students' ? ` of ${link.students.length}` : '';
  return (
    <span className={`badge ${names.length ? 'green' : 'grey'}`} title={names.join(', ') || 'Nobody yet'}>
      Read by {names.length}
      {of}
    </span>
  );
}

function LinkCard({ link, editable }: { link: Link; editable?: boolean }) {
  const [editing, setEditing] = useState(false);
  const toast = useToast();
  const client = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/links/{id}', { params: { path: { id: link.id } } })),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['links'] });
      toast.ok('Link deleted');
    },
    onError: toast.fail,
  });
  const setRead = useMutation({
    mutationFn: (read: boolean) =>
      read
        ? unwrap(api.PUT('/v1/links/{id}/read', { params: { path: { id: link.id } } }))
        : unwrap(api.DELETE('/v1/links/{id}/read', { params: { path: { id: link.id } } })),
    onSuccess: () => client.invalidateQueries({ queryKey: ['links'] }),
    onError: toast.fail,
  });
  if (editing) return <LinkForm link={link} onDone={() => setEditing(false)} />;
  const read = !editable && !!link.read_at;
  return (
    <article className={`card row${read ? ' link-read' : ''}`} style={{ padding: 16, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <a href={link.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 800, fontSize: '1.05rem' }}>
          {link.title} ↗
        </a>
        <div className="small muted" style={{ overflowWrap: 'anywhere' }}>
          {host(link.url)}
        </div>
        {link.description && <p style={{ marginTop: 6 }}>{link.description}</p>}
        <div className="row small" style={{ gap: 6, marginTop: 8 }}>
          {link.level ? (
            <LevelBadge level={link.level} max={link.level_max} />
          ) : (
            <span className="badge grey">{t('All levels')}</span>
          )}
          {editable && <AudienceBadge link={link} />}
          {editable && link.audience !== 'teachers' && <ReadBy link={link} />}
          <span className="muted">
            {link.shared_by?.name && `${link.shared_by.name} · `}
            {formatDate(link.created_at)}
          </span>
        </div>
      </div>
      {!editable &&
        (read ? (
          <div className="row" style={{ gap: 8 }}>
            <span className="badge green">✓ {t('Read')}</span>
            <button className="link-btn small" disabled={setRead.isPending} onClick={() => setRead.mutate(false)}>
              {t('Undo')}
            </button>
          </div>
        ) : (
          <button className="btn ghost small" disabled={setRead.isPending} onClick={() => setRead.mutate(true)}>
            {t('Mark as read')}
          </button>
        ))}
      {editable && (
        <div className="row" style={{ gap: 6 }}>
          <button className="btn ghost small" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button
            className="btn danger small"
            disabled={remove.isPending}
            onClick={() => confirm(`Delete "${link.title}"?`) && remove.mutate()}
          >
            Delete
          </button>
        </div>
      )}
    </article>
  );
}

function LinkForm({ link, onDone }: { link?: Link; onDone: () => void }) {
  const toast = useToast();
  const client = useQueryClient();
  const [form, setForm] = useState({
    url: link?.url ?? '',
    title: link?.title ?? '',
    description: link?.description ?? '',
    category: link?.category?.slug ?? '',
    level: (link?.level ?? '') as Level | '',
    level_max: (link?.level_max ?? '') as Level | '',
    audience: (link?.audience ?? 'teachers') as Audience,
    student_ids: link?.students.map((s) => s.id) ?? [],
    group_ids: [] as string[],
  });
  const save = useMutation({
    mutationFn: () => {
      const body = {
        ...form,
        category: form.category || null,
        level: form.level || null,
        level_max: (form.level && form.level_max) || null,
        student_ids: form.audience === 'selected_students' ? form.student_ids : [],
        group_ids: form.audience === 'selected_students' ? form.group_ids : [],
      };
      return link
        ? unwrap(api.PATCH('/v1/links/{id}', { params: { path: { id: link.id } }, body }))
        : unwrap(api.POST('/v1/links', { body: { ...body, description: body.description || null } }));
    },
    onSuccess: (saved) => {
      client.invalidateQueries({ queryKey: ['links'] });
      toast.ok(
        link
          ? 'Saved'
          : saved.audience === 'teachers'
            ? 'Link shared with teachers'
            : saved.audience === 'all_students'
              ? 'Link shared with all students'
              : `Link shared with ${saved.students.length} ${saved.students.length === 1 ? 'student' : 'students'}`,
      );
      onDone();
    },
    onError: toast.fail,
  });
  const set = (k: 'url' | 'title' | 'description') => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (form.audience === 'selected_students' && form.student_ids.length === 0 && form.group_ids.length === 0) {
      toast.fail(new Error('Choose at least one student, or share with all students.'));
      return;
    }
    save.mutate();
  }
  return (
    <form className="card stack" style={{ gap: 14 }} onSubmit={submit}>
      <h3>{link ? 'Edit link' : 'Share a link'}</h3>
      <label className="field">
        <span>Address</span>
        <input type="url" required placeholder="https://…" value={form.url} onChange={set('url')} autoFocus={!link} />
      </label>
      <div className="form-grid">
        <label className="field">
          <span>Title</span>
          <input type="text" required value={form.title} onChange={set('title')} />
        </label>
        <label className="field">
          <span>
            Category <span className="hint">optional</span>
          </span>
          <CategorySelect
            value={form.category}
            onChange={(category) => setForm({ ...form, category })}
            empty="No category (general)"
          />
        </label>
        <label className="field">
          <span>Level</span>
          <select
            value={form.level}
            onChange={(e) => setForm({ ...form, level: e.target.value as Level | '', level_max: '' })}
          >
            <option value="">All levels</option>
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        {form.level && (
          <label className="field">
            <span>
              Up to <span className="hint">for a range</span>
            </span>
            <select
              value={form.level_max}
              onChange={(e) => setForm({ ...form, level_max: e.target.value as Level | '' })}
            >
              <option value="">–</option>
              {LEVELS.filter((l) => l > form.level).map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label className="field">
        <span>
          Description <span className="hint">what it's good for</span>
        </span>
        <textarea rows={2} value={form.description} onChange={set('description')} />
      </label>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 6 }}>Who sees it</legend>
        <div className="row">
          {AUDIENCES.map((a) => (
            <label key={a.value} className={`choice${form.audience === a.value ? ' selected' : ''}`}>
              <input
                type="radio"
                name="audience"
                value={a.value}
                checked={form.audience === a.value}
                onChange={() => setForm({ ...form, audience: a.value })}
              />
              {a.label}
            </label>
          ))}
        </div>
        {form.audience === 'selected_students' && (
          <StudentPicker
            value={form.student_ids}
            onChange={(student_ids) => setForm({ ...form, student_ids })}
            groups={form.group_ids}
            onGroups={(group_ids) => setForm({ ...form, group_ids })}
          />
        )}
      </fieldset>
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button type="button" className="btn ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn" disabled={save.isPending}>
          {link ? 'Save' : 'Share'}
        </button>
      </div>
    </form>
  );
}
