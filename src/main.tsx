import './fonts';
import './styles.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom';
import { Shell } from './components/Shell';
import { ToastProvider } from './components/Toast';
import { Empty } from './components/ui';
import { AgentsPage } from './pages/AgentsPage';
import { AttemptPage } from './pages/AttemptPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { EditExercisePage, NewExercisePage } from './pages/ExerciseFormPage';
import { ExercisePage } from './pages/ExercisePage';
import { ExercisesPage } from './pages/ExercisesPage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { GroupPage } from './pages/GroupPage';
import { LinksPage } from './pages/LinksPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProgressPage } from './pages/ProgressPage';
import { ReviewPage } from './pages/ReviewPage';
import { StudentHome } from './pages/StudentHome';
import { StudentPage } from './pages/StudentPage';
import { StudentsPage } from './pages/StudentsPage';
import { TeacherHome } from './pages/TeacherHome';
import { VocabularyPage } from './pages/VocabularyPage';
import { createQueryClient } from './query';
import { useIsTeacher } from './session';
import { getLang, t, useLang } from './i18n';

function Home() {
  return useIsTeacher() ? <TeacherHome /> : <StudentHome />;
}

function NotFound() {
  return (
    <Empty>
      {t('This page doesn’t exist.')} <Link to="/">{t('Go home')}</Link>
    </Empty>
  );
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <Shell />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/exercises', element: <ExercisesPage /> },
      { path: '/exercises/new', element: <NewExercisePage /> },
      { path: '/exercises/:id', element: <ExercisePage /> },
      { path: '/exercises/:id/edit', element: <EditExercisePage /> },
      { path: '/attempts/:id', element: <AttemptPage /> },
      { path: '/progress', element: <ProgressPage /> },
      { path: '/vocabulary', element: <VocabularyPage /> },
      { path: '/flashcards', element: <FlashcardsPage /> },
      { path: '/profile', element: <ProfilePage /> },
      // Teachers.
      { path: '/students', element: <StudentsPage /> },
      { path: '/students/:id', element: <StudentPage /> },
      { path: '/groups/:id', element: <GroupPage /> },
      { path: '/categories', element: <CategoriesPage /> },
      { path: '/review', element: <ReviewPage /> },
      { path: '/agents', element: <AgentsPage /> },
      { path: '/links', element: <LinksPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

/** Pages re-render in the new language when it is switched. */
function App() {
  const lang = useLang();
  return <RouterProvider key={lang} router={router} />;
}

document.documentElement.lang = getLang();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <ToastProvider>
        <App />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
