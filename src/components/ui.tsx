import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { AssignmentStatus, CategoryRef, Level, Score } from '../api/client';
import { errorMessage } from '../errors';
import { dueLabel, levelRange, percent } from '../format';
import { t } from '../i18n';

export function Spinner() {
  return <div className="spinner" role="status" aria-label={t('Loading')} />;
}

export function ErrorBox({ error }: { error: unknown }) {
  return <div className="error-box">{errorMessage(error)}</div>;
}

/** Loading, error or the content, for a query. */
export function Loaded<T>({
  query,
  children,
}: {
  query: { data?: T; error: unknown; isPending: boolean };
  children: (data: T) => ReactNode;
}) {
  if (query.isPending) return <Spinner />;
  if (query.error || query.data === undefined) return <ErrorBox error={query.error} />;
  return <>{children(query.data)}</>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function PageHead({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function LevelBadge({ level, max }: { level?: Level | null; max?: Level | null }) {
  if (!level) return <span className="badge grey">{t('No level')}</span>;
  return <span className="badge level">{levelRange(level, max)}</span>;
}

const STATUS: Record<AssignmentStatus, [string, string]> = {
  assigned: ['To do', ''],
  submitted: ['Waiting for review', 'amber'],
  completed: ['Done', 'green'],
};
// For the translation check: t('To do'), t('Waiting for review'), t('Done').

export function StatusBadge({ status }: { status: AssignmentStatus }) {
  const [label, tone] = STATUS[status] ?? [status, 'grey'];
  return <span className={`badge ${tone}`}>{t(label)}</span>;
}

export function DueBadge({ dueOn }: { dueOn?: string | null }) {
  if (!dueOn) return null;
  const { text, overdue } = dueLabel(dueOn);
  return <span className={`badge ${overdue ? 'red' : 'grey'}`}>{text}</span>;
}

export function CategoryPath({ category }: { category: CategoryRef }) {
  return <span className="path">{category.path}</span>;
}

/** Accuracy as a coloured bar. */
export function Meter({ value }: { value: number | null | undefined }) {
  const tone = value == null ? '' : value < 0.6 ? 'low' : value < 0.8 ? 'mid' : 'high';
  return (
    <div
      className={`meter ${tone}`}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value == null ? undefined : Math.round(value * 100)}
    >
      <i style={{ width: `${Math.round((value ?? 0) * 100)}%` }} />
    </div>
  );
}

/** "7 / 10", with pending answers noted. */
export function ScoreText({ score }: { score: Score }) {
  return (
    <span>
      <b>
        {score.correct} / {score.total}
      </b>
      {score.pending > 0 && <span className="muted"> · {t('{n} to review', { n: score.pending })}</span>}
    </span>
  );
}

export function ScoreRing({ score }: { score: Score }) {
  const graded = score.correct + score.wrong;
  const value = graded ? score.correct / graded : null;
  return (
    <div className="score-ring" style={{ ['--p' as string]: Math.round((value ?? 0) * 100) }}>
      <span>{percent(value)}</span>
    </div>
  );
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <p className="small" style={{ marginBottom: 8 }}>
      <Link to={to}>← {children}</Link>
    </p>
  );
}
