import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, unwrap, type Exercise, type Item } from '../api/client';
import { languageName } from '../components/AnswerResult';
import { StudentPicker } from '../components/StudentPicker';
import { useToast } from '../components/Toast';
import {
  BackLink,
  CategoryPath,
  DueBadge,
  LevelBadge,
  Loaded,
  PageHead,
  ScoreText,
  StatusBadge,
} from '../components/ui';
import { formatDate, skillName } from '../format';
import { useIsTeacher } from '../session';
import { DoExercise } from './DoExercise';
import { t } from '../i18n';
import { Passage } from '../components/Passage';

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
          <h3>{t('Your attempts')}</h3>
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
      <div className="layout main-side">
        <div className="stack">
          {e.passage && <Passage text={e.passage} keyWords={e.key_words} exerciseId={e.id} canAdd={false} />}
          {e.items.map((item, i) => (
            <ItemPreview key={item.id} item={item} index={i} l1={e.l1} />
          ))}
        </div>
        <div className="stack first-on-mobile">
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
  const [groups, setGroups] = useState<string[]>([]);
  const [dueOn, setDueOn] = useState('');
  const [note, setNote] = useState('');
  const assign = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/exercises/{id}/assignments', {
          params: { path: { id: exerciseId } },
          body: { student_ids: chosen, group_ids: groups, due_on: dueOn || null, note: note || null },
        }),
      ),
    onSuccess: (made) => {
      client.invalidateQueries({ queryKey: ['assignments'] });
      toast.ok(`Assigned to ${made.length} ${made.length === 1 ? 'student' : 'students'}`);
      setChosen([]);
      setGroups([]);
      setNote('');
    },
    onError: toast.fail,
  });
  const nothing = chosen.length === 0 && groups.length === 0;
  return (
    <section className="card stack" style={{ gap: 12 }}>
      <h3>Assign</h3>
      <StudentPicker value={chosen} onChange={setChosen} groups={groups} onGroups={setGroups} />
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
      <button className="btn" disabled={nothing || assign.isPending} onClick={() => assign.mutate()}>
        Assign
      </button>
      {groups.length > 0 && (
        <p className="small muted">Group members on a pause are skipped; students who join later don't get it.</p>
      )}
    </section>
  );
}
