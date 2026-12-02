import { TeachersPanel } from '../components/TeachersPanel';
import { PageHead } from '../components/ui';

export function TeachersPage() {
  return (
    <div className="stack">
      <PageHead
        title="Teachers"
        sub="Teachers see every student, category and exercise, review answers and change roles."
      />
      <TeachersPanel />
    </div>
  );
}
