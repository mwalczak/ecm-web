import { useQuery } from '@tanstack/react-query';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { api, unwrap } from '../api/client';
import { displayName } from '../format';
import { signOut, useKey, useMe, useSessionReset } from '../session';
import { ErrorBox, Spinner } from './ui';

export function Shell() {
  useSessionReset();
  const key = useKey();
  const me = useMe();
  const location = useLocation();
  if (!key) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (me.isPending) return <Spinner />;
  if (me.error) {
    return (
      <main className="main">
        <ErrorBox error={me.error} />
      </main>
    );
  }
  const teacher = me.data.role === 'teacher';
  return (
    <>
      <header className="header">
        <div className="header-inner">
          <NavLink to="/" className="brand" aria-label="Connect English Method: home">
            <img src="/logo.png" alt="Connect English Method" width={54} height={42} />
          </NavLink>
          <nav className="nav" aria-label="Main">
            {teacher ? <TeacherNav /> : <StudentNav />}
          </nav>
          <div className="who">
            <NavLink to="/profile">{displayName(me.data)}</NavLink>
            <button className="link-btn" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
    </>
  );
}

function TeacherNav() {
  // The review queue's size, so waiting answers are noticed.
  const pending = useQuery({
    queryKey: ['attempts', { pending: true }],
    queryFn: () => unwrap(api.GET('/v1/attempts', { params: { query: { pending: true, limit: 100 } } })),
  });
  const waiting = pending.data?.items.length ?? 0;
  return (
    <>
      <NavLink to="/" end>
        Today
      </NavLink>
      <NavLink to="/students">Students</NavLink>
      <NavLink to="/exercises">Exercises</NavLink>
      <NavLink to="/categories">Categories</NavLink>
      <NavLink to="/links">Links</NavLink>
      <NavLink to="/review">Review{waiting > 0 && <span className="count">{waiting}</span>}</NavLink>
      <NavLink to="/agents">Agents</NavLink>
    </>
  );
}

function StudentNav() {
  return (
    <>
      <NavLink to="/" end>
        My lessons
      </NavLink>
      <NavLink to="/progress">Progress</NavLink>
      <NavLink to="/exercises">Exercises</NavLink>
    </>
  );
}
