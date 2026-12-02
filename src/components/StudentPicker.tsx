import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, unwrap } from '../api/client';
import { displayName } from '../format';
import { Empty, LevelBadge, Loaded } from './ui';

/** Checkboxes for choosing students. */
export function StudentPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const students = useQuery({
    queryKey: ['students', 'all'],
    queryFn: () => unwrap(api.GET('/v1/students', { params: { query: { limit: 200 } } })),
  });
  return (
    <Loaded query={students}>
      {(page) =>
        page.items.length === 0 ? (
          <Empty>
            <Link to="/students">Add a student</Link> first.
          </Empty>
        ) : (
          <div className="picker" role="group" aria-label="Students">
            {page.items.map((s) => (
              <label key={s.id} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                <input
                  type="checkbox"
                  checked={value.includes(s.id)}
                  onChange={(e) => onChange(e.target.checked ? [...value, s.id] : value.filter((x) => x !== s.id))}
                />
                <span>{displayName(s)}</span>
                <LevelBadge level={s.level} />
              </label>
            ))}
          </div>
        )
      }
    </Loaded>
  );
}
