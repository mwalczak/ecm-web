import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../api/client';
import { t } from '../i18n';

/** Every category by path, valued by slug. */
export function CategorySelect({
  value,
  onChange,
  empty,
  required,
}: {
  value: string;
  onChange: (slug: string) => void;
  empty?: string;
  required?: boolean;
}) {
  const categories = useQuery({
    queryKey: ['categories', 'flat'],
    queryFn: () => unwrap(api.GET('/v1/categories', { params: { query: { format: 'flat' } } })),
  });
  const sorted = [...(categories.data ?? [])].sort((a, b) => a.path.localeCompare(b.path));
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} required={required}>
      <option value="">{empty ?? t('Choose a category')}</option>
      {sorted.map((c) => (
        <option key={c.id} value={c.slug}>
          {c.path}
        </option>
      ))}
    </select>
  );
}
