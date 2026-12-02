import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, unwrap, type Exercise, type Item } from '../api/client';
import { languageName } from '../components/AnswerResult';
import { useToast } from '../components/Toast';
import {
  BackLink,
  CategoryPath,
  DueBadge,
  Empty,
  LevelBadge,
  Loaded,
  PageHead,
  ScoreText,
  StatusBadge,
} from '../components/ui';
import { displayName, formatDate, skillName } from '../format';
import { useIsTeacher } from '../session';
import { DoExercise } from './DoExercise';

export function ExercisePage() {
  const { id = '' } = useParams();
  const teacher = useIsTeacher();
  const exercise = useQuery({
    queryKey: ['exercise', id],
    queryFn: () => unwrap(api.GET('/v1/exercises/{id}', { params: { path: { id } } })),
  });
  return (
    <Loaded query={exercise}>
      {(e) => (teacher ? <ExerciseDetail exercise={e} /> : <StudentExercise exercise={e} />)}
    </Loaded>
  );
}

function StudentExercise({ exercise }: { exercise: Exercise }) {
  const attempts = useQuery({
    queryKey: ['attempts', { exercise: exercise.id }],
    queryFn: () => unwrap(api.GET('/v1/attempts', { params: { query: { exercise: exercise.id, limit: 20 } } })),
  });
  const previous = attempts.data?.items ?? [];
  return (
    <div className="stack">
      {previous.length > 0 && (
        <section className="card">
          <h3>Your attempts</h3>
          <ul className="list">
            {previous.map((a) => (
              <li key={a.id} className="row">
                <Link to={`/attempts/${a.id}`}>{formatDate(a.created_at)}</Link>
                <ScoreText score={a.score} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <DoExercise key={previous.length} exercise={exercise} />
    </div>
  );
}

/** The teacher's view: the items with answers, who has it, and assigning it. */
function ExerciseDetail({ exercise: e }: { exercise: Exercise }) {
  const navigate = useNavigate();
  const toast = useToast();
  const client = useQueryClient();
  const assignments = useQuery({
    queryKey: ['assignments', { exercise: e.id }],
    queryFn: () => unwrap(api.GET('/v1/assignments', { params: { query: { exercise: e.id, limit: 200 } } })),
  });
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/exercises/{id}', { params: { path: { id: e.id } } })),
    onSuccess: () => {
      client.invalidateQueries();
      toast.ok('Exercise deleted');
      navigate('/exercises');
    },
    onError: toast.fail,
  });
  return (
    <div className="stack">
      <div>
        <BackLink to="/exercises">Exercises</BackLink>
        <PageHead
          title={e.title}
          sub={
            <span className="row" style={{ gap: 8 }}>
              <CategoryPath category={e.category} />
              <LevelBadge level={e.level} max={e.level_max} />
              <span className="muted small">
                {e.items.length} questions
                {e.author?.name && ` · by ${e.author.name}`} · {formatDate(e.created_at)}
              </span>
            </span>
          }
          actions={
            <>
              <Link className="btn ghost" to={`/exercises/${e.id}/edit`}>
                Edit
              </Link>
              <button
                className="btn danger"
                disabled={remove.isPending}
                onClick={() => confirm(`Delete "${e.title}"?`) && remove.mutate()}
              >
                Delete
              </button>
            </>
          }
        />
        {e.description && <p>{e.description}</p>}
      </div>
      {e.rationale && (
        <div className="note feedback">
          <b>Why this exercise</b>
          {e.rationale}
        </div>
      )}
      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0, 2fr) minmax(280px, 1fr)' }}>
        <div className="stack">
          {e.passage && <div className="passage">{e.passage}</div>}
          {e.items.map((item, i) => (
            <ItemPreview key={item.id} item={item} index={i} l1={e.l1} />
          ))}
        </div>
        <div className="stack">
          <AssignForm exerciseId={e.id} />
          <section className="card">
            <h3>Assigned to</h3>
            <Loaded query={assignments}>
              {(page) =>
                page.items.length === 0 ? (
                  <p className="muted">Nobody yet.</p>
                ) : (
                  <ul className="list">
                    {page.items.map((a) => (
                      <li key={a.id}>
                        <Link to={`/students/${a.student.id}`} style={{ fontWeight: 700 }}>
                          {a.student.name ?? 'Unnamed'}
                        </Link>
                        <div className="row small" style={{ gap: 6, marginTop: 4 }}>
                          <StatusBadge status={a.status} />
                          {a.status !== 'completed' && <DueBadge dueOn={a.due_on} />}
                          {a.attempts > 0 && <span className="muted">{a.attempts} attempts</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )
              }
            </Loaded>
          </section>
        </div>
      </div>
    </div>
  );
}

export function ItemPreview({ item, index, l1 }: { item: Item; index: number; l1?: string | null }) {
  return (
    <div className="item">
      <div className="item-head">
        <span className="item-no">{index + 1}</span>
        <p className="prompt">{item.prompt}</p>
        <span className="spacer" />
        {item.skill && <span className="badge grey">{skillName(item.skill)}</span>}
      </div>
      <div className="item-body">
        {item.type === 'multiple_choice' && (
          <div className="options">
            {(item.options ?? []).map((o) => (
              <div
                key={o.id}
                className={`option${o.id === item.correct_option_id ? ' selected' : ''}`}
                style={{ cursor: 'default' }}
              >
                <span className="key">{o.id}</span>
                {o.text}
                {o.id === item.correct_option_id && (
                  <span className="badge green" style={{ marginLeft: 'auto' }}>
                    correct
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
        {item.type !== 'multiple_choice' && (
          <p className="small">
            <span className="muted">
              {item.type === 'gap_fill' ? 'Accepted: ' : 'Open answer, graded by you. Example: '}
            </span>
            <b>{(item.answers ?? []).join(' / ') || '–'}</b>
          </p>
        )}
        {item.hint && <div className="hint-box">💡 {item.hint}</div>}
        {item.explanation && (
          <div className="note">
            <b>Why</b>
            {item.explanation}
          </div>
        )}
        {item.l1_note && (
          <div className="note l1">
            <b>Note{l1 ? ` for ${languageName(l1)} speakers` : ''}</b>
            {item.l1_note}
          </div>
        )}
      </div>
    </div>
  );
}

/** Assign the exercise to students. */
export function AssignForm({ exerciseId }: { exerciseId: string }) {
  const toast = useToast();
  const client = useQueryClient();
  const [chosen, setChosen] = useState<string[]>([]);
  const [dueOn, setDueOn] = useState('');
  const [note, setNote] = useState('');
  const students = useQuery({
    queryKey: ['students', 'all'],
    queryFn: () => unwrap(api.GET('/v1/students', { params: { query: { limit: 200 } } })),
  });
  const assign = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/exercises/{id}/assignments', {
          params: { path: { id: exerciseId } },
          body: { student_ids: chosen, due_on: dueOn || null, note: note || null },
        }),
      ),
    onSuccess: (made) => {
      client.invalidateQueries({ queryKey: ['assignments'] });
      toast.ok(`Assigned to ${made.length} ${made.length === 1 ? 'student' : 'students'}`);
      setChosen([]);
      setNote('');
    },
    onError: toast.fail,
  });
  return (
    <section className="card">
      <h3>Assign</h3>
      <Loaded query={students}>
        {(page) =>
          page.items.length === 0 ? (
            <Empty>
              <Link to="/students">Add a student</Link> first.
            </Empty>
          ) : (
            <div className="stack" style={{ gap: 12 }}>
              <div style={{ maxHeight: 220, overflowY: 'auto', display: 'grid', gap: 6 }}>
                {page.items.map((s) => (
                  <label key={s.id} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                    <input
                      type="checkbox"
                      checked={chosen.includes(s.id)}
                      onChange={(ev) =>
                        setChosen((c) => (ev.target.checked ? [...c, s.id] : c.filter((x) => x !== s.id)))
                      }
                    />
                    <span>{displayName(s)}</span>
                    <LevelBadge level={s.level} />
                  </label>
                ))}
              </div>
              <label className="field">
                <span>Due</span>
                <input type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
              </label>
              <label className="field">
                <span>Note</span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. before Thursday's lesson"
                />
              </label>
              <button className="btn" disabled={!chosen.length || assign.isPending} onClick={() => assign.mutate()}>
                Assign{chosen.length > 0 && ` to ${chosen.length}`}
              </button>
            </div>
          )
        }
      </Loaded>
    </section>
  );
}
