import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, unwrap, type Exercise } from '../api/client';
import { ItemAnswer } from '../components/ItemAnswer';
import { useToast } from '../components/Toast';
import { BackLink, CategoryPath, LevelBadge, PageHead } from '../components/ui';
import { t, tn } from '../i18n';
import { Passage } from '../components/Passage';
import { WordBank } from '../components/WordBank';

/** A student answers an exercise. */
export function DoExercise({ exercise }: { exercise: Exercise }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const navigate = useNavigate();
  const toast = useToast();
  const client = useQueryClient();
  const gaps = exercise.items.filter((i) => i.type === 'gap_fill').map((i) => i.id);
  const bank = gaps.length ? exercise.word_bank : [];
  const [selected, setSelected] = useState<string | undefined>(gaps[0]);
  const place = (gap: string, word: string) => {
    const next = { ...answers, [gap]: word };
    setAnswers(next);
    // Move on to the next empty gap, so tapping word after word fills them in order.
    const after = [...gaps.slice(gaps.indexOf(gap) + 1), ...gaps].find((g) => !next[g]?.trim());
    setSelected(after ?? gap);
  };
  const tap = (word: string) => {
    const gap = selected ?? gaps.find((g) => !answers[g]?.trim()) ?? gaps[0];
    if (!gap) return;
    place(gap, word);
    document.getElementById(`item-${gap}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const answered = exercise.items.filter((i) => answers[i.id]?.trim()).length;
  const submit = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/exercises/{id}/attempts', {
          params: { path: { id: exercise.id } },
          body: { answers: Object.entries(answers).map(([item_id, answer]) => ({ item_id, answer })) },
        }),
      ),
    onSuccess: (attempt) => {
      client.invalidateQueries();
      navigate(`/attempts/${attempt.id}`);
    },
    onError: toast.fail,
  });

  function send() {
    const missing = exercise.items.length - answered;
    if (
      missing > 0 &&
      !confirm(
        tn(
          missing,
          '{n} question unanswered. Unanswered questions count as wrong. Submit anyway?',
          '{n} questions unanswered. Unanswered questions count as wrong. Submit anyway?',
        ),
      )
    )
      return;
    submit.mutate();
  }

  return (
    <div className="stack">
      <div>
        <BackLink to="/">{t('My lessons')}</BackLink>
        <PageHead
          title={exercise.title}
          sub={
            <span className="row" style={{ gap: 8 }}>
              <CategoryPath category={exercise.category} />
              <LevelBadge level={exercise.level} max={exercise.level_max} />
            </span>
          }
        />
        {exercise.description && <p>{exercise.description}</p>}
      </div>
      {exercise.media_url && (
        <audio controls src={exercise.media_url} style={{ width: '100%' }}>
          <a href={exercise.media_url}>{t('Open the recording')}</a>
        </audio>
      )}
      {exercise.passage && (
        <Passage text={exercise.passage} keyWords={exercise.key_words} exerciseId={exercise.id} canAdd />
      )}
      {bank.length > 0 && (
        <WordBank
          words={bank}
          used={gaps.map((g) => answers[g] ?? '').filter((a) => a.trim())}
          onPlace={place}
          onTap={tap}
        />
      )}
      {exercise.items.map((item, i) => (
        <ItemAnswer
          key={item.id}
          item={item}
          index={i}
          value={answers[item.id] ?? ''}
          onChange={(v) => setAnswers((a) => ({ ...a, [item.id]: v }))}
          selected={bank.length > 0 && selected === item.id}
          onSelect={() => setSelected(item.id)}
        />
      ))}
      <div className="submit-bar">
        <span className="muted">{t('{answered} of {total} answered', { answered, total: exercise.items.length })}</span>
        <span className="spacer" />
        <button className="btn accent" onClick={send} disabled={submit.isPending}>
          {submit.isPending ? t('Checking…') : t('Check my answers')}
        </button>
      </div>
    </div>
  );
}
