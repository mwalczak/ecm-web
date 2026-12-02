import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, LEVELS, unwrap, type Category } from '../api/client';
import { useToast } from '../components/Toast';
import { Empty, Loaded, PageHead } from '../components/ui';

function flatten(tree: Category[], depth = 0): { category: Category; depth: number }[] {
  return tree.flatMap((c) => [{ category: c, depth }, ...flatten(c.children ?? [], depth + 1)]);
}

function subtreeIds(c: Category): string[] {
  return [c.id, ...(c.children ?? []).flatMap(subtreeIds)];
}

/** The teacher's tree of what there is to learn, each category described per level. */
export function CategoriesPage() {
  const tree = useQuery({ queryKey: ['categories', 'tree'], queryFn: () => unwrap(api.GET('/v1/categories')) });
  const [selected, setSelected] = useState<string | 'new' | null>(null);
  const all = flatten(tree.data ?? []);
  const current = all.find((n) => n.category.id === selected)?.category;
  return (
    <div className="stack">
      <PageHead
        title="Categories"
        sub="What there is to learn. Describe each category per level so you and the agents know what to practise."
        actions={
          <button className="btn accent" onClick={() => setSelected('new')}>
            New category
          </button>
        }
      />
      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(260px, 1fr) minmax(0, 1.4fr)' }}>
        <section className="card">
          <Loaded query={tree}>
            {(roots) =>
              roots.length === 0 ? (
                <Empty>
                  No categories yet. Start with the big areas: Grammar, Vocabulary, Listening, Reading, Writing,
                  Speaking.
                </Empty>
              ) : (
                <Tree nodes={roots} selected={selected} onSelect={setSelected} />
              )
            }
          </Loaded>
        </section>
        {selected === 'new' && <CategoryForm key="new" all={all.map((n) => n.category)} onDone={setSelected} />}
        {current && (
          <CategoryForm key={current.id} category={current} all={all.map((n) => n.category)} onDone={setSelected} />
        )}
        {!selected && <div className="empty">Choose a category to edit it, or add a new one.</div>}
      </div>
    </div>
  );
}

function Tree({
  nodes,
  selected,
  onSelect,
}: {
  nodes: Category[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="tree">
      {nodes.map((c) => (
        <li key={c.id}>
          <div
            className={`tree-node${selected === c.id ? ' selected' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => onSelect(c.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(c.id)}
          >
            <b style={{ flex: 1 }}>{c.name}</b>
            {Object.keys(c.levels).length > 0 && <span className="small muted">{Object.keys(c.levels).join(' ')}</span>}
            {c.exercises > 0 && (
              <Link
                className="badge"
                to={`/exercises?category=${c.slug}`}
                onClick={(e) => e.stopPropagation()}
                title="Exercises in this category"
              >
                {c.exercises}
              </Link>
            )}
          </div>
          {c.children && c.children.length > 0 && <Tree nodes={c.children} selected={selected} onSelect={onSelect} />}
        </li>
      ))}
    </ul>
  );
}

function CategoryForm({
  category,
  all,
  onDone,
}: {
  category?: Category;
  all: Category[];
  onDone: (id: string | null) => void;
}) {
  const toast = useToast();
  const client = useQueryClient();
  const [form, setForm] = useState({
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    parent: category?.parent_id ?? '',
    description: category?.description ?? '',
    position: category?.position ?? 0,
    levels: { ...(category?.levels ?? {}) } as Record<string, string>,
  });
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  // A category can't move under itself or its subcategories.
  const blocked = new Set(category ? subtreeIds(category) : []);
  const refresh = () => client.invalidateQueries({ queryKey: ['categories'] });
  const save = useMutation({
    mutationFn: () => {
      const levels = Object.fromEntries(Object.entries(form.levels).filter(([, v]) => v.trim()));
      if (category) {
        return unwrap(
          api.PATCH('/v1/categories/{id}', {
            params: { path: { id: category.id } },
            body: {
              name: form.name,
              slug: form.slug || undefined,
              parent: form.parent || null,
              description: form.description,
              position: form.position,
              levels,
            },
          }),
        );
      }
      return unwrap(
        api.POST('/v1/categories', {
          body: {
            name: form.name,
            slug: form.slug || null,
            parent: form.parent || null,
            description: form.description || null,
            position: form.position,
            levels,
          },
        }),
      );
    },
    onSuccess: (saved) => {
      refresh();
      toast.ok(category ? 'Saved' : `${saved.name} added`);
      onDone(saved.id);
    },
    onError: toast.fail,
  });
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/categories/{id}', { params: { path: { id: category!.id } } })),
    onSuccess: () => {
      refresh();
      toast.ok('Category deleted');
      onDone(null);
    },
    onError: toast.fail,
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }
  return (
    <form className="card stack" style={{ gap: 14 }} onSubmit={submit}>
      <div className="card-head" style={{ margin: 0 }}>
        <h2>{category ? category.name : 'New category'}</h2>
        {category && category.path !== category.name && <span className="path">{category.path}</span>}
      </div>
      <div className="form-grid">
        <label className="field">
          <span>Name</span>
          <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="field">
          <span>
            Short name <span className="hint">for agents and imports</span>
          </span>
          <input
            type="text"
            className="mono"
            placeholder="made from the name"
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
          />
        </label>
        <label className="field">
          <span>Inside</span>
          <select value={form.parent} onChange={(e) => setForm({ ...form, parent: e.target.value })}>
            <option value="">(top level)</option>
            {all
              .filter((c) => !blocked.has(c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.path}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          <span>
            Order <span className="hint">lower first</span>
          </span>
          <input
            type="number"
            value={form.position}
            onChange={(e) => setForm({ ...form, position: Number(e.target.value) || 0 })}
          />
        </label>
      </div>
      <label className="field">
        <span>Description</span>
        <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </label>
      <div className="field">
        <span>
          By level{' '}
          <span className="hint">what this category covers at each level; leave empty where it doesn’t apply</span>
        </span>
        <div className="levels-table">
          {LEVELS.map((l) => (
            <label key={l} style={{ display: 'contents' }}>
              <span className="badge level" style={{ justifySelf: 'start', marginTop: 8 }}>
                {l}
              </span>
              <input
                type="text"
                value={form.levels[l] ?? ''}
                onChange={(e) => setForm({ ...form, levels: { ...form.levels, [l]: e.target.value } })}
                aria-label={`What ${form.name || 'this category'} covers at ${l}`}
              />
            </label>
          ))}
        </div>
      </div>
      <div className="form-actions">
        {category && (
          <button
            type="button"
            className="btn danger"
            style={{ marginRight: 'auto' }}
            disabled={remove.isPending}
            onClick={() => confirm(`Delete ${category.name}? Only empty categories can be deleted.`) && remove.mutate()}
          >
            Delete
          </button>
        )}
        <button type="button" className="btn ghost" onClick={() => onDone(null)}>
          Cancel
        </button>
        <button className="btn" disabled={save.isPending}>
          {category ? 'Save' : 'Add category'}
        </button>
      </div>
    </form>
  );
}
