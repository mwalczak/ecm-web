import type { Answer } from '../api/client';
import { formatDate, skillName } from '../format';
import { locale, t, tn } from '../i18n';

/** One answered item: what was given, the right answer, and why. */
export function AnswerResult({
  answer,
  index,
  l1,
  actions,
}: {
  answer: Answer;
  index: number;
  l1?: string | null;
  actions?: React.ReactNode;
}) {
  const state = answer.correct == null ? 'pending' : answer.correct ? 'right' : 'wrong';
  return (
    <div className={`item result ${state}`}>
      <div className="item-head">
        <span className="item-no">{index + 1}</span>
        <p className="prompt">{answer.prompt}</p>
        <span className="spacer" />
        {state === 'right' && <span className="badge green">{t('Correct')}</span>}
        {state === 'wrong' && <span className="badge red">{t('Wrong')}</span>}
        {state === 'pending' && <span className="badge amber">{t('Waiting for teacher')}</span>}
        {answer.can_retry && <span className="badge blue">{t('Rewrite')}</span>}
      </div>
      <div className="item-body">
        <dl className="answer-line">
          <dt>{t('Your answer')}</dt>
          <dd className={`given ${state === 'pending' ? '' : state}`}>
            {answer.given || <i className="muted">{t('no answer')}</i>}
          </dd>
          {state !== 'right' && answer.expected.length > 0 && (
            <>
              <dt>{answer.type === 'open' ? t('Example') : t('Answer')}</dt>
              <dd>
                <b>{answer.expected.join(' / ')}</b>
              </dd>
            </>
          )}
          {answer.skill && (
            <>
              <dt>{t('Skill')}</dt>
              <dd className="muted">{skillName(answer.skill)}</dd>
            </>
          )}
        </dl>
        {answer.explanation && (
          <div className="note">
            <b>{t('Why')}</b>
            {answer.explanation}
          </div>
        )}
        {answer.l1_note && (
          <div className="note l1">
            <b>{l1 ? t('Note for {language} speakers', { language: languageName(l1) }) : t('Note')}</b>
            {answer.l1_note}
          </div>
        )}
        {answer.feedback && (
          <div className="note feedback">
            <b>{t('Teacher')}</b>
            {answer.feedback}
          </div>
        )}
        {answer.earlier_tries.length > 0 && (
          <details className="earlier-tries">
            <summary className="link-btn small">
              {tn(answer.earlier_tries.length, 'Earlier answer ({n})', 'Earlier answers ({n})')}
            </summary>
            <ol>
              {answer.earlier_tries.map((tr, i) => (
                <li key={i}>
                  <span className="given wrong">{tr.given}</span>
                  {tr.feedback && (
                    <span className="small muted">
                      {' '}
                      · {t('Teacher')}: {tr.feedback}
                    </span>
                  )}
                  <span className="small muted"> · {formatDate(tr.at)}</span>
                </li>
              ))}
            </ol>
          </details>
        )}
        {actions}
      </div>
    </div>
  );
}

export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames([locale()], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}
