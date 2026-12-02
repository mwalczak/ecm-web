import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, unwrap } from '../api/client';
import { displayName } from '../format';
import { Empty, LevelBadge, Loaded } from './ui';

function toggle(list: string[], id: string, on: boolean): string[] {
  return on ? [...list, id] : list.filter((x) => x !== id);
}

/**
 * Checkboxes for choosing students and, when `onGroups` is given, whole groups. A group stands for its members
 * who aren't paused when the work is shared.
 */
export function StudentPicker({
  value,
  onChange,
  groups,
  onGroups,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  groups?: string[];
  onGroups?: (ids: string[]) => void;
}) {
  const students = useQuery({
    queryKey: ['students', 'all'],
    queryFn: () => unwrap(api.GET('/v1/students', { params: { query: { limit: 200 } } })),
  });
  const allGroups = useQuery({
    queryKey: ['groups'],
    queryFn: () => unwrap(api.GET('/v1/groups')),
    enabled: !!onGroups,
  });
  return (
    <Loaded query={students}>
      {(page) =>
        page.items.length === 0 ? (
          <Empty>
            <Link to="/students">Add a student</Link> first.
          </Empty>
        ) : (
          <div className="picker" role="group" aria-label="Students and groups">
            {onGroups && (allGroups.data ?? []).length > 0 && (
              <>
                <div className="picker-heading">Groups</div>
                {(allGroups.data ?? []).map((g) => (
                  <label key={g.id} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                    <input
                      type="checkbox"
                      checked={groups?.includes(g.id) ?? false}
                      onChange={(e) => onGroups(toggle(groups ?? [], g.id, e.target.checked))}
                    />
                    <span>
                      <b>{g.name}</b>{' '}
                      <span className="muted small">
                        {g.active} active
                        {g.members.length > g.active && `, ${g.members.length - g.active} paused`}
                      </span>
                    </span>
                  </label>
                ))}
                <div className="picker-heading">Students</div>
              </>
            )}
            {page.items.map((s) => (
              <label key={s.id} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                <input
                  type="checkbox"
                  checked={value.includes(s.id)}
                  onChange={(e) => onChange(toggle(value, s.id, e.target.checked))}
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
