import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api, unwrap } from '../api/client';
import { accepts, shuffle, type Question, type TrainingSettings } from '../flashcards';
import { t } from '../i18n';
import { useToast } from './Toast';
import { PageHead } from './ui';

/**
 * One training. A card answered wrong comes back at the end until it is known; only the first answer to each card
 * counts towards how well it is known.
 */
export function FlashcardTraining({
  questions,
  mode,
  onRepeat,
  onDone,
}: {
  questions: Question[];
  mode: TrainingSettings['mode'];
  onRepeat: (questions: Question[]) => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [queue, setQueue] = useState(questions);
  const [missed, setMissed] = useState<Question[]>([]);
  /** Counts answers, so the same card coming back starts blank. */
  const [step, setStep] = useState(0);
  const review = useMutation({
    mutationFn: ({ id, remembered }: { id: string; remembered: boolean }) =>
      unwrap(api.POST('/v1/flashcards/{id}/reviews', { params: { path: { id } }, body: { remembered } })),
    onError: toast.fail,
  });
  const question = queue[0];

  function answer(remembered: boolean) {
    if (!question) return;
    if (!missed.includes(question)) {
      review.mutate({ id: question.card.id, remembered });
      if (!remembered) setMissed([...missed, question]);
    }
    setQueue(remembered ? queue.slice(1) : [...queue.slice(1), question]);
    setStep(step + 1);
  }

  if (!question) {
    return (
      <div className="stack">
        <PageHead title={t('Training finished!')} />
        <section className="card stack" style={{ gap: 14 }}>
          <p>
            {t('Known at the first try: {known} of {total}.', {
              known: questions.length - missed.length,
              total: questions.length,
            })}
          </p>
          {missed.length > 0 && (
            <div>
              <h3 style={{ marginBottom: 10 }}>{t('Worth another look')}</h3>
              <ul className="list">
                {missed.map(({ card }) => (
                  <li key={card.id}>
                    <b>{card.front}</b> – {card.back}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="row">
            <button className="btn" onClick={onDone}>
              {t('Back to flashcards')}
            </button>
            {missed.length > 0 && (
              <button className="btn ghost" onClick={() => onRepeat(shuffle(missed))}>
                {t('Practise these again')}
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }
  const Card = { flip: Flip, choose: Choose, type: Type }[mode];
  return (
    <div className="stack">
      <PageHead
        title={t('Training')}
        sub={t('{done} of {total} done', { done: questions.length - queue.length, total: questions.length })}
        actions={
          <button className="btn ghost small" onClick={onDone}>
            {t('Stop')}
          </button>
        }
      />
      <section className="card flashcard" aria-live="polite">
        <span className="path">
          {question.card.topic}
          {question.card.level && ` · ${question.card.level}`}
        </span>
        <b className="word">{question.ask}</b>
        <Card key={step} question={question} onAnswer={answer} />
      </section>
    </div>
  );
}

type CardProps = { question: Question; onAnswer: (remembered: boolean) => void };

function Example({ question }: { question: Question }) {
  return question.card.example ? <p className="example muted">“{question.card.example}”</p> : null;
}

function Flip({ question, onAnswer }: CardProps) {
  const [shown, setShown] = useState(false);
  if (!shown) {
    return (
      <button className="btn" autoFocus onClick={() => setShown(true)}>
        {t('Turn over')}
      </button>
    );
  }
  return (
    <>
      <p className="meaning">{question.answer}</p>
      <Example question={question} />
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn ghost" onClick={() => onAnswer(false)}>
          {t('Not yet')}
        </button>
        <button className="btn accent" autoFocus onClick={() => onAnswer(true)}>
          {t('I remembered')}
        </button>
      </div>
    </>
  );
}

function Choose({ question, onAnswer }: CardProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const right = chosen === question.answer;
  return (
    <>
      <div className="options flashcard-options">
        {question.options.map((option) => {
          const tone = chosen === null ? '' : option === question.answer ? ' right' : option === chosen ? ' wrong' : '';
          return (
            <button
              key={option}
              className={`option${tone}`}
              disabled={chosen !== null}
              onClick={() => setChosen(option)}
            >
              {option}
            </button>
          );
        })}
      </div>
      {chosen !== null && (
        <>
          <Verdict right={right} />
          <Example question={question} />
          <button className="btn" autoFocus onClick={() => onAnswer(right)}>
            {t('Next')}
          </button>
        </>
      )}
    </>
  );
}

function Type({ question, onAnswer }: CardProps) {
  const [given, setGiven] = useState('');
  const [checked, setChecked] = useState(false);
  if (!checked) {
    return (
      <form
        className="flashcard-type"
        onSubmit={(e) => {
          e.preventDefault();
          setChecked(true);
        }}
      >
        <input
          type="text"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          lang={question.english ? undefined : 'en'}
          aria-label={t('Your answer')}
          placeholder={t('Your answer')}
          value={given}
          onChange={(e) => setGiven(e.target.value)}
        />
        <button className="btn">{given.trim() ? t('Check') : t('I don’t know')}</button>
      </form>
    );
  }
  const right = accepts(question.answer, given);
  return (
    <>
      {given.trim() && <span className={`given ${right ? 'right' : 'wrong'}`}>{given}</span>}
      <Verdict right={right} />
      <p className="meaning">{question.answer}</p>
      <Example question={question} />
      <div className="row" style={{ justifyContent: 'center' }}>
        {!right && given.trim() && (
          <button className="btn ghost" onClick={() => onAnswer(true)}>
            {t('Count it as right')}
          </button>
        )}
        <button className="btn" autoFocus onClick={() => onAnswer(right)}>
          {t('Next')}
        </button>
      </div>
    </>
  );
}

function Verdict({ right }: { right: boolean }) {
  return <span className={`badge ${right ? 'green' : 'red'}`}>{right ? t('Correct') : t('Wrong')}</span>;
}
