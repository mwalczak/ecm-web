import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, LEVELS, unwrap, type Level, type Schemas } from '../api/client';
import { FlashcardManager } from '../components/FlashcardManager';
import { FlashcardTraining } from '../components/FlashcardTraining';
import { useToast } from '../components/Toast';
import { Empty, Loaded, PageHead } from '../components/ui';
import {
  countCards,
  DEFAULT_SETTINGS,
  makeQuestions,
  type FlashcardTopic,
  type Question,
  type TrainingSettings,
} from '../flashcards';
import { t, tn } from '../i18n';
import { useIsTeacher } from '../session';

type Training = Schemas['Training'];
/** A training in progress; `round` starts it afresh when it is repeated. */
type Session = { questions: Question[]; settings: TrainingSettings; round: number };

/** Flash cards: put a training together, or start a saved one. Teachers also add the cards here. */
export function FlashcardsPage() {
  const teacher = useIsTeacher();
  const toast = useToast();
  const client = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const topics = useQuery({
    queryKey: ['flashcards', 'topics'],
    queryFn: () => unwrap(api.GET('/v1/flashcards/topics')),
  });
  const draw = useMutation({
    mutationFn: (s: TrainingSettings) => unwrap(api.POST('/v1/flashcards/draw', { body: s })),
    onSuccess: ({ cards, others }, s) => {
      if (cards.length === 0) return toast.fail(new Error(t('No cards fit this training right now.')));
      setSession((old) => ({ questions: makeQuestions(cards, others, s), settings: s, round: (old?.round ?? 0) + 1 }));
    },
    onError: toast.fail,
  });

  if (session) {
    return (
      <FlashcardTraining
        key={session.round}
        questions={session.questions}
        mode={session.settings.mode}
        onRepeat={(questions) => setSession({ ...session, questions, round: session.round + 1 })}
        onDone={() => {
          client.invalidateQueries({ queryKey: ['flashcards'] });
          setSession(null);
        }}
      />
    );
  }
  return (
    <div className="stack">
      <PageHead title={t('Flashcards')} sub={t('Put together any training you like, and save it for next time.')} />
      <Loaded query={topics}>
        {(rows) =>
          rows.length === 0 ? (
            <Empty>
              {teacher
                ? 'No flashcards yet. Add the first ones below.'
                : t('No flashcards yet. They will appear here soon.')}
            </Empty>
          ) : (
            <>
              <SavedTrainings
                busy={draw.isPending}
                onStart={(s) => {
                  setSettings(s);
                  draw.mutate(s);
                }}
              />
              <Builder
                rows={rows}
                settings={settings}
                onChange={setSettings}
                busy={draw.isPending}
                onStart={() => draw.mutate(settings)}
              />
            </>
          )
        }
      </Loaded>
      {teacher && <FlashcardManager topics={topics.data ?? []} />}
    </div>
  );
}

function modeName(mode: TrainingSettings['mode']): string {
  return { flip: t('Turn the card over'), choose: t('Choose the answer'), type: t('Type the answer') }[mode];
}

function directionName(direction: TrainingSettings['direction']): string {
  return { front: t('English first'), back: t('Translation first'), mixed: t('Mixed') }[direction];
}

function cardsName(cards: TrainingSettings['cards']): string {
  return { all: t('All cards'), new: t('New to me'), due: t('Due for review'), hard: t('Difficult for me') }[cards];
}

/** "Travel, Work · B1 · All cards · up to 20 · Type the answer". */
function describe(s: TrainingSettings): string {
  return [
    s.topics.length ? s.topics.join(', ') : t('All topics'),
    s.levels.length ? s.levels.join(', ') : t('All levels'),
    cardsName(s.cards),
    t('up to {n}', { n: s.count }),
    directionName(s.direction),
    modeName(s.mode),
  ].join(' · ');
}

function SavedTrainings({ busy, onStart }: { busy: boolean; onStart: (s: TrainingSettings) => void }) {
  const client = useQueryClient();
  const toast = useToast();
  const saved = useQuery({
    queryKey: ['flashcards', 'trainings'],
    queryFn: () => unwrap(api.GET('/v1/flashcards/trainings')),
  });
  const remove = useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/v1/flashcards/trainings/{id}', { params: { path: { id } } })),
    onSuccess: () => client.invalidateQueries({ queryKey: ['flashcards', 'trainings'] }),
    onError: toast.fail,
  });
  if (!saved.data?.length) return null;
  return (
    <section className="card">
      <h2>{t('My trainings')}</h2>
      <ul className="list">
        {saved.data.map((training: Training) => {
          const settings = { ...DEFAULT_SETTINGS, ...training.settings };
          return (
            <li key={training.id} className="row">
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <b>{training.name}</b>
                <div className="small muted">{describe(settings)}</div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn small" disabled={busy} onClick={() => onStart(settings)}>
                  {t('Start')}
                </button>
                <button
                  className="btn danger small"
                  disabled={remove.isPending}
                  onClick={() => confirm(t('Remove “{word}”?', { word: training.name })) && remove.mutate(training.id)}
                >
                  {t('Remove')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A group of choices shown as buttons: one of them, or any number with `multiple`. */
function Choices<T extends string>({
  label,
  hint,
  options,
  selected,
  onToggle,
  multiple = false,
}: {
  label: string;
  hint?: string;
  options: { value: T; label: ReactNode }[];
  selected: T[];
  onToggle: (value: T) => void;
  multiple?: boolean;
}) {
  const name = useRef(`choices-${Math.random().toString(36).slice(2)}`).current;
  return (
    <fieldset className="choices">
      <legend>
        {label} {hint && <span className="hint">{hint}</span>}
      </legend>
      <div className="choices-list">
        {options.map((o) => (
          <label key={o.value} className={`choice${selected.includes(o.value) ? ' selected' : ''}`}>
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={name}
              checked={selected.includes(o.value)}
              onChange={() => onToggle(o.value)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Builder({
  rows,
  settings,
  onChange,
  busy,
  onStart,
}: {
  rows: FlashcardTopic[];
  settings: TrainingSettings;
  onChange: (s: TrainingSettings) => void;
  busy: boolean;
  onStart: () => void;
}) {
  const set = (change: Partial<TrainingSettings>) => onChange({ ...settings, ...change });
  const topics = [...new Set(rows.map((r) => r.topic))];
  const levels = LEVELS.filter((l) => rows.some((r) => r.level === l));
  const counts = countCards(rows, settings);
  const available = counts[settings.cards];
  const size = Math.min(available, settings.count);
  return (
    <section className="card stack" style={{ gap: 18 }}>
      <h2 style={{ margin: 0 }}>{t('New training')}</h2>
      <Choices
        multiple
        label={t('Topics')}
        hint={t('none chosen means all')}
        options={topics.map((topic) => ({
          value: topic,
          label: (
            <>
              {topic}{' '}
              <span className="muted small">{countCards(rows, { topics: [topic], levels: settings.levels }).all}</span>
            </>
          ),
        }))}
        selected={settings.topics}
        onToggle={(topic) => set({ topics: toggle(settings.topics, topic) })}
      />
      {levels.length > 0 && (
        <Choices<Level>
          multiple
          label={t('Level')}
          hint={t('none chosen means all')}
          options={levels.map((level) => ({ value: level, label: level }))}
          selected={settings.levels}
          onToggle={(level) => set({ levels: toggle(settings.levels, level) })}
        />
      )}
      <Choices
        label={t('Which cards')}
        options={(['all', 'new', 'due', 'hard'] as const).map((value) => ({
          value,
          label: (
            <>
              {cardsName(value)} <span className="muted small">{counts[value]}</span>
            </>
          ),
        }))}
        selected={[settings.cards]}
        onToggle={(cards) => set({ cards })}
      />
      <Choices
        label={t('How to answer')}
        options={(['flip', 'choose', 'type'] as const).map((value) => ({ value, label: modeName(value) }))}
        selected={[settings.mode]}
        onToggle={(mode) => set({ mode })}
      />
      <Choices
        label={t('Which side first')}
        options={(['front', 'back', 'mixed'] as const).map((value) => ({ value, label: directionName(value) }))}
        selected={[settings.direction]}
        onToggle={(direction) => set({ direction })}
      />
      <CountField count={settings.count} onChange={(count) => set({ count })} />
      <div className="row">
        <button className="btn accent" disabled={busy || size === 0} onClick={onStart}>
          {size > 0
            ? `${t('Start')}: ${tn(size, '{n} card', '{n} cards')}`
            : t('No cards fit this training right now.')}
        </button>
        <SaveTraining settings={settings} />
      </div>
    </section>
  );
}

/** Keeps what is typed while it is edited, so the field can be cleared; the training gets 1 to 100. */
function CountField({ count, onChange }: { count: number; onChange: (count: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="field" style={{ maxWidth: 200 }}>
      <span>{t('How many cards at most')}</span>
      <input
        type="number"
        min={1}
        max={100}
        value={draft ?? count}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Math.round(Number(e.target.value));
          if (n >= 1) onChange(Math.min(100, n));
        }}
        onBlur={() => setDraft(null)}
      />
    </label>
  );
}

function SaveTraining({ settings }: { settings: TrainingSettings }) {
  const client = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (name: string) => unwrap(api.POST('/v1/flashcards/trainings', { body: { name, settings } })),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['flashcards', 'trainings'] });
      setName(null);
      toast.ok(t('Training saved'));
    },
    onError: toast.fail,
  });
  if (name === null) {
    return (
      <button className="btn ghost" onClick={() => setName('')}>
        {t('Save this training')}
      </button>
    );
  }
  return (
    <form
      className="row"
      style={{ gap: 8, flex: '1 1 260px' }}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save.mutate(name);
      }}
    >
      <input
        type="text"
        autoFocus
        required
        maxLength={60}
        aria-label={t('Training name')}
        placeholder={t('Training name')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        style={{ flex: '1 1 140px', width: 'auto' }}
      />
      <button className="btn" disabled={save.isPending || !name.trim()}>
        {t('Save')}
      </button>
      <button type="button" className="btn ghost" onClick={() => setName(null)}>
        {t('Cancel')}
      </button>
    </form>
  );
}
