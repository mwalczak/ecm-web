import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, unwrap, type Schemas } from '../api/client';
import { useToast } from '../components/Toast';
import { Empty, Loaded, PageHead } from '../components/ui';
import { formatDate } from '../format';

type Link = Schemas['Link'];

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Web pages teachers share with each other, by section. */
export function LinksPage() {
  const [q, setQ] = useState('');
  const [section, setSection] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const all = useQuery({ queryKey: ['links'], queryFn: () => unwrap(api.GET('/v1/links')) });
  const links = all.data ?? [];
  const sections = [...new Set(links.map((l) => l.section))].sort((a, b) => a.localeCompare(b));
  const needle = q.trim().toLowerCase();
  const shown = links.filter(
    (l) =>
      (!section || l.section === section) &&
      (!needle || [l.title, l.description ?? '', l.url].some((t) => t.toLowerCase().includes(needle))),
  );
  const grouped = sections
    .map((s) => ({ section: s, links: shown.filter((l) => l.section === s) }))
    .filter((g) => g.links.length > 0);

  return (
    <div className="stack">
      <PageHead
        title="Links"
        sub="Useful pages teachers share with each other: dictionaries, listening, videos, games."
        actions={
          <button className="btn accent" onClick={() => setAdding((a) => !a)}>
            {adding ? 'Close' : 'Share a link'}
          </button>
        }
      />
      {adding && <LinkForm sections={sections} onDone={() => setAdding(false)} />}
      <div className="row">
        <input
          type="search"
          placeholder="Search titles, descriptions, addresses"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ maxWidth: 340 }}
        />
        <div className="row" style={{ gap: 6 }} role="group" aria-label="Sections">
          <button className={`btn small ${section ? 'ghost' : ''}`} onClick={() => setSection(null)}>
            All
          </button>
          {sections.map((s) => (
            <button key={s} className={`btn small ${section === s ? '' : 'ghost'}`} onClick={() => setSection(s)}>
              {s} <span className="muted">{links.filter((l) => l.section === s).length}</span>
            </button>
          ))}
        </div>
      </div>
      <Loaded query={all}>
        {() =>
          grouped.length === 0 ? (
            <Empty>{links.length === 0 ? 'Nothing shared yet. Share the first useful page.' : 'No links match.'}</Empty>
          ) : (
            grouped.map((g) => (
              <section key={g.section} className="stack" style={{ gap: 10 }}>
                <h2>{g.section}</h2>
                {g.links.map((l) => (
                  <LinkCard key={l.id} link={l} sections={sections} />
                ))}
              </section>
            ))
          )
        }
      </Loaded>
    </div>
  );
}

function LinkCard({ link, sections }: { link: Link; sections: string[] }) {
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
  if (editing) return <LinkForm link={link} sections={sections} onDone={() => setEditing(false)} />;
  return (
    <article className="card row" style={{ padding: 16, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <a href={link.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 800, fontSize: '1.05rem' }}>
          {link.title} ↗
        </a>
        <div className="small muted">{host(link.url)}</div>
        {link.description && <p style={{ marginTop: 6 }}>{link.description}</p>}
        <div className="small muted" style={{ marginTop: 6 }}>
          Shared{link.shared_by?.name && ` by ${link.shared_by.name}`} · {formatDate(link.created_at)}
        </div>
      </div>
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
    </article>
  );
}

function LinkForm({ link, sections, onDone }: { link?: Link; sections: string[]; onDone: () => void }) {
  const toast = useToast();
  const client = useQueryClient();
  const [form, setForm] = useState({
    url: link?.url ?? '',
    title: link?.title ?? '',
    section: link?.section ?? '',
    description: link?.description ?? '',
  });
  const save = useMutation({
    mutationFn: () =>
      link
        ? unwrap(api.PATCH('/v1/links/{id}', { params: { path: { id: link.id } }, body: form }))
        : unwrap(api.POST('/v1/links', { body: { ...form, description: form.description || null } })),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['links'] });
      toast.ok(link ? 'Saved' : 'Link shared');
      onDone();
    },
    onError: toast.fail,
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }
  return (
    <form className="card stack" style={{ gap: 12 }} onSubmit={submit}>
      <h3>{link ? 'Edit link' : 'Share a link'}</h3>
      <div className="form-grid">
        <label className="field" style={{ gridColumn: '1 / -1' }}>
          <span>Address</span>
          <input type="url" required placeholder="https://…" value={form.url} onChange={set('url')} autoFocus={!link} />
        </label>
        <label className="field">
          <span>Title</span>
          <input type="text" required value={form.title} onChange={set('title')} />
        </label>
        <label className="field">
          <span>
            Section <span className="hint">choose or type a new one</span>
          </span>
          <input
            type="text"
            required
            list="link-sections"
            placeholder="e.g. Listening"
            value={form.section}
            onChange={set('section')}
          />
          <datalist id="link-sections">
            {sections.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
      </div>
      <label className="field">
        <span>
          Description <span className="hint">what it's good for, which level</span>
        </span>
        <textarea rows={2} value={form.description} onChange={set('description')} />
      </label>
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
