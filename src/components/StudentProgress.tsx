import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, unwrap, type Mistake, type Progress } from '../api/client';
import { formatDate, percent, skillName } from '../format';
import { AnswerResult } from './AnswerResult';
import { Empty, Loaded, Meter } from './ui';
import { t, tn } from '../i18n';

/** Totals, categories (weakest first) and skills (most mistakes first). */
export function ProgressSummary({ progress }: { progress: Progress }) {
  const { totals } = progress;
  const graded = totals.correct + totals.wrong;
  if (totals.total === 0) return <Empty>{t('No answers yet. Progress shows up after the first exercise.')}</Empty>;
  return (
    <div className="stack">
      <div className="stats">
        <div className="stat">
          <b>{totals.total}</b>
          <span>{t('answers')}</span>
        </div>
        <div className="stat">
          <b>{percent(graded ? totals.correct / graded : null)}</b>
          <span>{t('correct')}</span>
        </div>
        <div className="stat">
          <b>{totals.wrong}</b>
          <span>{t('mistakes')}</span>
        </div>
        {totals.pending > 0 && (
          <div className="stat">
            <b>{totals.pending}</b>
            <span>{t('waiting for review')}</span>
          </div>
        )}
      </div>
      <div className="grid-2">
        <section className="card">
          <h3>{t('By category')}</h3>
          <ul className="list">
            {progress.categories.map((c) => (
              <li key={c.category.id} className="progress-row">
                <div>
                  <div style={{ fontWeight: 700 }}>{c.category.path}</div>
                  <div className="muted small">
                    {tn(c.answered, '{n} answer', '{n} answers')} · {tn(c.attempts, '{n} attempt', '{n} attempts')} ·{' '}
                    {t('last {date}', { date: formatDate(c.last_practised_at) })}
                  </div>
                </div>
                <Meter value={c.accuracy} />
                <span className="pct">{percent(c.accuracy)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h3>{t('Skills to work on')}</h3>
          {progress.skills.length === 0 ? (
            <p className="muted">{t('No skills tagged yet.')}</p>
          ) : (
            <ul className="list">
              {progress.skills.slice(0, 12).map((s) => (
                <li key={s.skill} className="progress-row">
                  <div>
                    <div style={{ fontWeight: 700 }}>{skillName(s.skill)}</div>
                    <div className="muted small">
                      {t('{wrong} wrong of {answered}', { wrong: s.wrong, answered: s.answered })}
                      {s.last_wrong_at && ` · ${t('last wrong {date}', { date: formatDate(s.last_wrong_at) })}`}
                    </div>
                  </div>
                  <Meter value={s.accuracy} />
                  <span className="pct">{percent(s.accuracy)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/** A student's wrong answers, newest first, with "show more". */
export function MistakeList({ studentId }: { studentId: string }) {
  const [limit, setLimit] = useState(20);
  const query = useQuery({
    queryKey: ['mistakes', studentId, limit],
    queryFn: () =>
      unwrap(api.GET('/v1/students/{id}/mistakes', { params: { path: { id: studentId }, query: { limit } } })),
    placeholderData: (previous) => previous,
  });
  return (
    <Loaded query={query}>
      {(page) =>
        page.items.length === 0 ? (
          <Empty>{t('No mistakes yet.')} 🎉</Empty>
        ) : (
          <div className="stack">
            {page.items.map((m, i) => (
              <MistakeCard key={`${m.attempt_id}-${m.item_id}`} mistake={m} index={i} />
            ))}
            {page.next_offset != null && (
              <button className="btn ghost" onClick={() => setLimit((l) => l + 20)}>
                {t('Show more')}
              </button>
            )}
          </div>
        )
      }
    </Loaded>
  );
}

function MistakeCard({ mistake, index }: { mistake: Mistake; index: number }) {
  return (
    <div>
      <p className="small muted" style={{ marginBottom: 6 }}>
        {formatDate(mistake.at)} · <Link to={`/attempts/${mistake.attempt_id}`}>{mistake.exercise.title}</Link> ·{' '}
        {mistake.exercise.category.path}
      </p>
      <AnswerResult
        index={index}
        answer={{ ...mistake, correct: false, type: mistake.type, can_retry: false, earlier_tries: [] }}
      />
    </div>
  );
}
