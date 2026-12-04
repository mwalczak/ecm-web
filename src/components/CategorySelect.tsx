import { useQuery } from '@tanstack/react-query';
import { api, unwrap, type Schemas } from '../api/client';
import { t } from '../i18n';

type Category = Schemas['Category'];

const SEP = ' › ';

/** The categories split into main ones and, for each, its subcategories (at any depth), sorted by path. */
export function splitCategories(categories: Category[]) {
  const sorted = [...categories].sort((a, b) => a.path.localeCompare(b.path));
  const mains = sorted.filter((c) => !c.path.includes(SEP));
  const subsOf = (main: Category) => sorted.filter((c) => c.path.startsWith(main.path + SEP));
  const mainOf = (slug: string) => {
    const c = sorted.find((x) => x.slug === slug);
    return c ? mains.find((m) => m.path === c.path.split(SEP)[0]) : undefined;
  };
  return { mains, subsOf, mainOf };
}

/**
 * A category, valued by slug: first a main category, then, when it has any, one of its subcategories. Leaving the
 * second empty keeps the main category (a filter then covers all of it).
 */
export function CategorySelect({
  value,
  onChange,
  empty,
  required,
  filter,
}: {
  value: string;
  onChange: (slug: string) => void;
  empty?: string;
  required?: boolean;
  /** For filtering lists: the second select's empty choice reads "All in …". */
  filter?: boolean;
}) {
  const categories = useQuery({
    queryKey: ['categories', 'flat'],
    queryFn: () => unwrap(api.GET('/v1/categories', { params: { query: { format: 'flat' } } })),
  });
  const { mains, subsOf, mainOf } = splitCategories(categories.data ?? []);
  const main = value ? mainOf(value) : undefined;
  const subs = main ? subsOf(main) : [];
  return (
    <div className="cat-select">
      <select
        aria-label={t('Category')}
        value={main?.slug ?? ''}
        onChange={(e) => onChange(e.target.value)}
        required={required}
      >
        <option value="">{empty ?? t('Choose a category')}</option>
        {mains.map((c) => (
          <option key={c.id} value={c.slug}>
            {c.path}
          </option>
        ))}
      </select>
      {main && subs.length > 0 && (
        <select
          aria-label={t('Subcategory')}
          value={value === main.slug ? '' : value}
          onChange={(e) => onChange(e.target.value || main.slug)}
        >
          <option value="">{filter ? t('All in {name}', { name: main.path }) : 'No subcategory'}</option>
          {subs.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.path.slice(main.path.length + SEP.length)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
