import type { Answer } from '../api/client';
import { skillName } from '../format';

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
        {state === 'right' && <span className="badge green">Correct</span>}
        {state === 'wrong' && <span className="badge red">Wrong</span>}
        {state === 'pending' && <span className="badge amber">Waiting for teacher</span>}
      </div>
      <div className="item-body">
        <dl className="answer-line">
          <dt>Your answer</dt>
          <dd className={`given ${state === 'pending' ? '' : state}`}>
            {answer.given || <i className="muted">no answer</i>}
          </dd>
          {state !== 'right' && answer.expected.length > 0 && (
            <>
              <dt>{answer.type === 'open' ? 'Example' : 'Answer'}</dt>
              <dd>
                <b>{answer.expected.join(' / ')}</b>
              </dd>
            </>
          )}
          {answer.skill && (
            <>
              <dt>Skill</dt>
              <dd className="muted">{skillName(answer.skill)}</dd>
            </>
          )}
        </dl>
        {answer.explanation && (
          <div className="note">
            <b>Why</b>
            {answer.explanation}
          </div>
        )}
        {answer.l1_note && (
          <div className="note l1">
            <b>Note{l1 ? ` for ${languageName(l1)} speakers` : ''}</b>
            {answer.l1_note}
          </div>
        )}
        {answer.feedback && (
          <div className="note feedback">
            <b>Teacher</b>
            {answer.feedback}
          </div>
        )}
        {actions}
      </div>
    </div>
  );
}

export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}
