import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, unwrap, type Answer, type Attempt } from '../api/client';
import { AnswerResult } from '../components/AnswerResult';
import { useToast } from '../components/Toast';
import { BackLink, Loaded, PageHead, ScoreRing, ScoreText } from '../components/ui';
import { formatDate } from '../format';
import { useIsTeacher } from '../session';
import { t } from '../i18n';
import { Passage } from '../components/Passage';

export function AttemptPage() {
  const { id = '' } = useParams();
  const attempt = useQuery({
    queryKey: ['attempt', id],
    queryFn: () => unwrap(api.GET('/v1/attempts/{id}', { params: { path: { id } } })),
  });
  return <Loaded query={attempt}>{(a) => <AttemptView attempt={a} />}</Loaded>;
}

function AttemptView({ attempt }: { attempt: Attempt }) {
  const teacher = useIsTeacher();
  const exercise = useQuery({
    queryKey: ['exercise', attempt.exercise_id],
    queryFn: () => unwrap(api.GET('/v1/exercises/{id}', { params: { path: { id: attempt.exercise_id } } })),
  });
  const { score } = attempt;
  const headline =
    score.pending > 0
      ? t('Checked! Your teacher will look at the open answers.')
      : score.correct === score.total
        ? t('Perfect score!')
        : score.correct / Math.max(score.total, 1) >= 0.8
          ? t('Great work!')
          : t('Done. Go through the mistakes below.');
  return (
    <div className="stack">
      <div>
        <BackLink to={teacher ? `/students/${attempt.student.id}` : '/'}>
          {teacher ? (attempt.student.name ?? 'Student') : t('My lessons')}
        </BackLink>
        <PageHead
          title={attempt.exercise_title}
          sub={`${teacher ? `${attempt.student.name ?? 'Student'} · ` : ''}${t('Submitted {date}', { date: formatDate(attempt.created_at) })}`}
          actions={
            !teacher && (
              <Link className="btn ghost" to={`/exercises/${attempt.exercise_id}`}>
                {t('Try again')}
              </Link>
            )
          }
        />
      </div>
      <section className="card row" style={{ gap: 20 }}>
        <ScoreRing score={score} />
        <div className="stack" style={{ gap: 4 }}>
          <h2>{teacher ? 'Score' : headline}</h2>
          <ScoreText score={score} />
          {attempt.feedback && (
            <p className="note feedback" style={{ marginTop: 8 }}>
              {attempt.feedback}
            </p>
          )}
        </div>
      </section>
      {teacher ? (
        <ReviewForm attempt={attempt} l1={exercise.data?.l1} />
      ) : (
        <>
          {exercise.data?.passage && (
            <details open={exercise.data.key_words.length > 0}>
              <summary className="link-btn">{t('The reading')}</summary>
              <div style={{ marginTop: 10 }}>
                <Passage
                  text={exercise.data.passage}
                  keyWords={exercise.data.key_words}
                  exerciseId={exercise.data.id}
                  canAdd
                />
              </div>
            </details>
          )}
          {attempt.answers.map((a, i) => (
            <AnswerResult
              key={a.item_id}
              answer={a}
              index={i}
              l1={exercise.data?.l1}
              actions={a.can_retry && <Rewrite attempt={attempt} answer={a} />}
            />
          ))}
        </>
      )}
    </div>
  );
}

/** A student rewrites an answer the teacher marked wrong; it goes back to the teacher. */
function Rewrite({ attempt, answer }: { attempt: Attempt; answer: Answer }) {
  const [text, setText] = useState(answer.given);
  const toast = useToast();
  const client = useQueryClient();
  const send = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/attempts/{id}/retries', {
          params: { path: { id: attempt.id } },
          body: { item_id: answer.item_id, answer: text },
        }),
      ),
    onSuccess: (updated) => {
      client.setQueryData(['attempt', attempt.id], updated);
      client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'attempt' });
      toast.ok(t('Sent to your teacher'));
    },
    onError: toast.fail,
  });
  return (
    <form
      className="stack rewrite"
      style={{ gap: 8 }}
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <label className="field">
        <span>{t('Your teacher marked this wrong. Read the comment and write it again:')}</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} required />
      </label>
      <div>
        <button className="btn" disabled={send.isPending || !text.trim() || text.trim() === answer.given.trim()}>
          {t('Send the new answer')}
        </button>
      </div>
    </form>
  );
}

type Review = { correct?: boolean; feedback?: string };

/** The teacher grades open answers, overrides automatic grades and comments. */
function ReviewForm({ attempt, l1 }: { attempt: Attempt; l1?: string | null }) {
  const [reviews, setReviews] = useState<Record<string, Review>>({});
  const [feedback, setFeedback] = useState(attempt.feedback ?? '');
  const toast = useToast();
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/v1/attempts/{id}', {
          params: { path: { id: attempt.id } },
          body: {
            feedback,
            answers: Object.entries(reviews).map(([item_id, r]) => ({ item_id, ...r })),
          },
        }),
      ),
    onSuccess: (updated) => {
      client.setQueryData(['attempt', attempt.id], updated);
      client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'attempt' });
      setReviews({});
      toast.ok(updated.score.pending ? 'Saved' : 'Reviewed. The assignment is complete.');
    },
    onError: toast.fail,
  });
  const set = (itemId: string, r: Review) => setReviews((all) => ({ ...all, [itemId]: { ...all[itemId], ...r } }));
  const shown = (a: Answer): Answer => {
    const r = reviews[a.item_id];
    return r ? { ...a, correct: r.correct ?? a.correct, feedback: r.feedback ?? a.feedback } : a;
  };
  return (
    <>
      {attempt.answers.map((a, i) => {
        const answer = shown(a);
        return (
          <AnswerResult
            key={a.item_id}
            answer={answer}
            index={i}
            l1={l1}
            actions={
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div className="row" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className={`btn small ${answer.correct === true ? '' : 'ghost'}`}
                    onClick={() => set(a.item_id, { correct: true })}
                  >
                    ✓ Correct
                  </button>
                  <button
                    type="button"
                    className={`btn small ${answer.correct === false ? 'accent' : 'ghost'}`}
                    onClick={() => set(a.item_id, { correct: false })}
                  >
                    ✗ Wrong
                  </button>
                </div>
                <input
                  type="text"
                  placeholder={
                    a.type === 'open' && answer.correct === false
                      ? 'What to fix: the student can rewrite it'
                      : 'Comment on this answer'
                  }
                  aria-label={`Comment on answer ${i + 1}`}
                  value={reviews[a.item_id]?.feedback ?? a.feedback ?? ''}
                  onChange={(e) => set(a.item_id, { feedback: e.target.value })}
                  style={{ flex: 1, minWidth: 200 }}
                />
              </div>
            }
          />
        );
      })}
      <section className="card">
        <label className="field">
          <span>Comment for the student</span>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="What went well, what to practise"
          />
        </label>
        <div className="form-actions">
          <button className="btn accent" onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save review'}
          </button>
        </div>
      </section>
    </>
  );
}
