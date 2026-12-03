import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../api/client';
import { MistakeList, ProgressSummary } from '../components/StudentProgress';
import { Loaded, PageHead } from '../components/ui';
import { t } from '../i18n';

/** The student's own progress and mistakes. */
export function ProgressPage() {
  const progress = useQuery({
    queryKey: ['progress', 'me'],
    queryFn: () => unwrap(api.GET('/v1/students/{id}/progress', { params: { path: { id: 'me' } } })),
  });
  return (
    <div className="stack">
      <PageHead title={t('Progress')} sub={t("How you're doing, and the mistakes worth another look.")} />
      <Loaded query={progress}>{(p) => <ProgressSummary progress={p} />}</Loaded>
      <h2 style={{ marginTop: 12 }}>{t('Your mistakes')}</h2>
      <MistakeList studentId="me" />
    </div>
  );
}
