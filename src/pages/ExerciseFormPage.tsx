import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, LEVELS, unwrap, type Exercise, type ItemType, type Level } from '../api/client';
import { CategorySelect } from '../components/CategorySelect';
import { useToast } from '../components/Toast';
import { BackLink, Loaded, PageHead } from '../components/ui';

type DraftItem = {
  key: number;
  id: string;
  type: ItemType;
  skill: string;
  prompt: string;
  options: { id: string; text: string }[];
  correct_option_id: string;
  answers: string;
  hint: string;
  explanation: string;
  l1_note: string;
};

let nextKey = 1;
const letters = 'abcdefghij';

/** "word — meaning" lines (also "word - meaning" or "word: meaning") into key words. */
export function parseKeyWords(text: string): { word: string; meaning: string | null }[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const m = /^(.+?)\s*(?:\s[—–-]\s|:\s)\s*(.*)$/.exec(line);
      return m ? { word: m[1]!.trim(), meaning: m[2]!.trim() || null } : { word: line, meaning: null };
    });
}

function newItem(type: ItemType = 'multiple_choice'): DraftItem {
  return {
    key: nextKey++,
    id: '',
    type,
    skill: '',
    prompt: '',
    options: type === 'multiple_choice' ? [0, 1, 2].map((i) => ({ id: letters[i]!, text: '' })) : [],
    correct_option_id: 'a',
    answers: '',
    hint: '',
    explanation: '',
    l1_note: '',
  };
}

function fromExercise(e: Exercise): DraftItem[] {
  return e.items.map((i) => ({
    key: nextKey++,
    id: i.id,
    type: i.type,
    skill: i.skill ?? '',
    prompt: i.prompt,
    options: i.options ?? [],
    correct_option_id: i.correct_option_id ?? '',
    answers: (i.answers ?? []).join('\n'),
    hint: i.hint ?? '',
    explanation: i.explanation ?? '',
    l1_note: i.l1_note ?? '',
  }));
}

export function NewExercisePage() {
  return <ExerciseForm />;
}

export function EditExercisePage() {
  const { id = '' } = useParams();
  const exercise = useQuery({
    queryKey: ['exercise', id],
    queryFn: () => unwrap(api.GET('/v1/exercises/{id}', { params: { path: { id } } })),
  });
  return <Loaded query={exercise}>{(e) => <ExerciseForm exercise={e} />}</Loaded>;
}

function ExerciseForm({ exercise }: { exercise?: Exercise }) {
  const navigate = useNavigate();
  const toast = useToast();
  const client = useQueryClient();
  const [meta, setMeta] = useState({
    category: exercise?.category.slug ?? '',
    title: exercise?.title ?? '',
    level: (exercise?.level ?? 'B1') as Level,
    level_max: (exercise?.level_max ?? '') as Level | '',
    description: exercise?.description ?? '',
    passage: exercise?.passage ?? '',
    media_url: exercise?.media_url ?? '',
    key_words: (exercise?.key_words ?? []).map((k) => (k.meaning ? `${k.word} — ${k.meaning}` : k.word)).join('\n'),
    word_bank: (exercise?.word_bank ?? []).join('\n'),
    shared: exercise?.shared ?? true,
    l1: exercise?.l1 ?? 'pl',
    rationale: exercise?.rationale ?? '',
  });
  const [items, setItems] = useState<DraftItem[]>(() => (exercise ? fromExercise(exercise) : [newItem()]));
  const update = (key: number, patch: Partial<DraftItem>) =>
    setItems((all) => all.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const move = (key: number, by: number) =>
    setItems((all) => {
      const from = all.findIndex((i) => i.key === key);
      const to = from + by;
      if (to < 0 || to >= all.length) return all;
      const next = [...all];
      [next[from], next[to]] = [next[to]!, next[from]!];
      return next;
    });

  const save = useMutation({
    mutationFn: () => {
      const body = {
        ...meta,
        level_max: meta.level_max || null,
        key_words: parseKeyWords(meta.key_words),
        word_bank: meta.word_bank
          .split('\n')
          .map((w) => w.trim())
          .filter(Boolean),
        items: items.map((i) => ({
          id: i.id || null,
          type: i.type,
          skill: i.skill || null,
          prompt: i.prompt,
          options: i.type === 'multiple_choice' ? i.options.filter((o) => o.text.trim()) : [],
          correct_option_id: i.type === 'multiple_choice' ? i.correct_option_id : null,
          answers: i.type === 'multiple_choice' ? [] : i.answers.split('\n').filter((a) => a.trim()),
          hint: i.hint || null,
          explanation: i.explanation || null,
          l1_note: i.l1_note || null,
        })),
      };
      return exercise
        ? unwrap(api.PATCH('/v1/exercises/{id}', { params: { path: { id: exercise.id } }, body }))
        : unwrap(api.POST('/v1/exercises', { body: { ...body, assign_to: [] } }));
    },
    onSuccess: (saved) => {
      client.invalidateQueries();
      toast.ok(exercise ? 'Saved' : 'Exercise created. Assign it to students here.');
      navigate(`/exercises/${saved.id}`);
    },
    onError: toast.fail,
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div>
        <BackLink to={exercise ? `/exercises/${exercise.id}` : '/exercises'}>
          {exercise ? exercise.title : 'Exercises'}
        </BackLink>
        <PageHead title={exercise ? 'Edit exercise' : 'New exercise'} />
      </div>
      <section className="card stack" style={{ gap: 14 }}>
        <div className="form-grid">
          <label className="field" style={{ gridColumn: '1 / -1' }}>
            <span>Title</span>
            <input
              type="text"
              required
              value={meta.title}
              onChange={(e) => setMeta({ ...meta, title: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Category</span>
            <CategorySelect required value={meta.category} onChange={(category) => setMeta({ ...meta, category })} />
          </label>
          <label className="field">
            <span>Level</span>
            <select value={meta.level} onChange={(e) => setMeta({ ...meta, level: e.target.value as Level })}>
              {LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>
              Up to <span className="hint">for a range</span>
            </span>
            <select
              value={meta.level_max}
              onChange={(e) => setMeta({ ...meta, level_max: e.target.value as Level | '' })}
            >
              <option value="">–</option>
              {LEVELS.filter((l) => l > meta.level).map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>
              Notes for speakers of <span className="hint">language code</span>
            </span>
            <input
              type="text"
              value={meta.l1}
              onChange={(e) => setMeta({ ...meta, l1: e.target.value })}
              maxLength={8}
            />
          </label>
        </div>
        <label className="field">
          <span>Instructions</span>
          <input
            type="text"
            value={meta.description}
            onChange={(e) => setMeta({ ...meta, description: e.target.value })}
            placeholder="e.g. Choose the correct form."
          />
        </label>
        <details open={!!(meta.passage || meta.media_url || meta.key_words)}>
          <summary className="link-btn">Reading text or recording</summary>
          <div className="stack" style={{ gap: 12, marginTop: 12 }}>
            <label className="field">
              <span>Text or transcript</span>
              <textarea value={meta.passage} onChange={(e) => setMeta({ ...meta, passage: e.target.value })} rows={6} />
            </label>
            <label className="field">
              <span>
                Key words{' '}
                <span className="hint">
                  one per line, as in the text, with a meaning after a dash: reluctant — not wanting to do something.
                  They are highlighted for students, who can add them to their vocabulary.
                </span>
              </span>
              <textarea
                value={meta.key_words}
                onChange={(e) => setMeta({ ...meta, key_words: e.target.value })}
                rows={5}
                placeholder={'reluctant — not wanting to do something\nthrive — to grow and do well'}
              />
            </label>
            <label className="field">
              <span>Audio or video link</span>
              <input
                type="text"
                value={meta.media_url}
                onChange={(e) => setMeta({ ...meta, media_url: e.target.value })}
                placeholder="https://…"
              />
            </label>
          </div>
        </details>
        <label className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
          <input
            type="checkbox"
            checked={meta.shared}
            onChange={(e) => setMeta({ ...meta, shared: e.target.checked })}
          />
          <span>
            In the library <span className="hint">every student can find and do it; untick for a private exercise</span>
          </span>
        </label>
        <label className="field">
          <span>
            Why this exercise <span className="hint">e.g. which mistakes it targets</span>
          </span>
          <input type="text" value={meta.rationale} onChange={(e) => setMeta({ ...meta, rationale: e.target.value })} />
        </label>
      </section>

      {items.map((item, index) => (
        <ItemEditor
          key={item.key}
          item={item}
          index={index}
          onChange={(patch) => update(item.key, patch)}
          onMove={(by) => move(item.key, by)}
          onRemove={items.length > 1 ? () => setItems((all) => all.filter((i) => i.key !== item.key)) : undefined}
        />
      ))}
      <div className="row">
        <span className="muted small">Add a question:</span>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => setItems((a) => [...a, newItem('multiple_choice')])}
        >
          + Multiple choice
        </button>
        <button type="button" className="btn ghost small" onClick={() => setItems((a) => [...a, newItem('gap_fill')])}>
          + Gap fill
        </button>
        <button type="button" className="btn ghost small" onClick={() => setItems((a) => [...a, newItem('open')])}>
          + Open answer
        </button>
      </div>
      {(items.some((i) => i.type === 'gap_fill') || meta.word_bank) && (
        <section className="card">
          <label className="field">
            <span>
              Word bank{' '}
              <span className="hint">
                optional, one per line: words students drag or tap into the gaps instead of typing. Add one or two extra
                words so the last gap isn't a giveaway.
              </span>
            </span>
            <textarea
              value={meta.word_bank}
              onChange={(e) => setMeta({ ...meta, word_bank: e.target.value })}
              rows={4}
              placeholder={'had taken\nwould be\nwent'}
            />
          </label>
        </section>
      )}
      <div className="submit-bar">
        <span className="muted">{items.length} questions</span>
        <span className="spacer" />
        <button type="button" className="btn ghost" onClick={() => navigate(-1)}>
          Cancel
        </button>
        <button className="btn accent" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : exercise ? 'Save changes' : 'Create exercise'}
        </button>
      </div>
    </form>
  );
}

const TYPE_LABELS: Record<ItemType, string> = {
  multiple_choice: 'Multiple choice',
  gap_fill: 'Gap fill',
  open: 'Open answer',
};

function ItemEditor({
  item,
  index,
  onChange,
  onMove,
  onRemove,
}: {
  item: DraftItem;
  index: number;
  onChange: (patch: Partial<DraftItem>) => void;
  onMove: (by: number) => void;
  onRemove?: () => void;
}) {
  const setOption = (i: number, text: string) =>
    onChange({ options: item.options.map((o, j) => (j === i ? { ...o, text } : o)) });
  return (
    <section className="item stack" style={{ gap: 12 }}>
      <div className="row">
        <span className="item-no">{index + 1}</span>
        <select
          value={item.type}
          aria-label="Question type"
          onChange={(e) => {
            const type = e.target.value as ItemType;
            onChange({
              type,
              options: type === 'multiple_choice' && item.options.length < 2 ? newItem().options : item.options,
            });
          }}
          style={{ width: 'auto' }}
        >
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          type="text"
          className="mono"
          placeholder="skill, e.g. third-conditional"
          aria-label="Skill"
          value={item.skill}
          onChange={(e) => onChange({ skill: e.target.value })}
          style={{ flex: 1, minWidth: 180 }}
        />
        <button type="button" className="btn ghost small" onClick={() => onMove(-1)} aria-label="Move up">
          ↑
        </button>
        <button type="button" className="btn ghost small" onClick={() => onMove(1)} aria-label="Move down">
          ↓
        </button>
        {onRemove && (
          <button type="button" className="btn danger small" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
      <label className="field">
        <span>Question</span>
        <textarea
          required
          rows={2}
          value={item.prompt}
          onChange={(e) => onChange({ prompt: e.target.value })}
          placeholder={item.type === 'gap_fill' ? 'If I ___ (know), I would have told you.' : ''}
        />
      </label>
      {item.type === 'multiple_choice' && (
        <div className="field">
          <span>
            Options <span className="hint">select the correct one</span>
          </span>
          <div className="options">
            {item.options.map((o, i) => (
              <div key={o.id} className="row" style={{ flexWrap: 'nowrap' }}>
                <input
                  type="radio"
                  name={`correct-${item.key}`}
                  aria-label={`Option ${o.id} is correct`}
                  checked={item.correct_option_id === o.id}
                  onChange={() => onChange({ correct_option_id: o.id })}
                />
                <span className="key badge grey">{o.id}</span>
                <input type="text" value={o.text} onChange={(e) => setOption(i, e.target.value)} />
                {item.options.length > 2 && (
                  <button
                    type="button"
                    className="link-btn small"
                    aria-label={`Remove option ${o.id}`}
                    onClick={() => onChange({ options: item.options.filter((_, j) => j !== i) })}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
          {item.options.length < 10 && (
            <button
              type="button"
              className="link-btn small"
              style={{ justifySelf: 'start' }}
              onClick={() =>
                onChange({
                  options: [
                    ...item.options,
                    { id: letters.split('').find((l) => !item.options.some((o) => o.id === l))!, text: '' },
                  ],
                })
              }
            >
              + Option
            </button>
          )}
        </div>
      )}
      {item.type !== 'multiple_choice' && (
        <label className="field">
          <span>
            {item.type === 'gap_fill' ? 'Accepted answers' : 'Example answers'}{' '}
            <span className="hint">
              one per line{item.type === 'gap_fill' && '; case, spacing and final punctuation are ignored'}
            </span>
          </span>
          <textarea
            rows={2}
            required={item.type === 'gap_fill'}
            value={item.answers}
            onChange={(e) => onChange({ answers: e.target.value })}
          />
        </label>
      )}
      <div className="form-grid">
        <label className="field">
          <span>
            Hint <span className="hint">shown before answering</span>
          </span>
          <input type="text" value={item.hint} onChange={(e) => onChange({ hint: e.target.value })} />
        </label>
        <label className="field">
          <span>
            Explanation <span className="hint">shown after</span>
          </span>
          <input type="text" value={item.explanation} onChange={(e) => onChange({ explanation: e.target.value })} />
        </label>
        <label className="field">
          <span>
            Note for native speakers <span className="hint">shown after</span>
          </span>
          <input type="text" value={item.l1_note} onChange={(e) => onChange({ l1_note: e.target.value })} />
        </label>
      </div>
    </section>
  );
}
