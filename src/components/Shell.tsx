import { LanguageSwitch } from './LanguageSwitch';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { api, unwrap } from '../api/client';
import { signOut, useKey, useMe, useSessionReset } from '../session';
import { ErrorBox, Spinner } from './ui';
import { setLang, t, type Lang } from '../i18n';

export function Shell() {
  useSessionReset();
  const key = useKey();
  const me = useMe();
  const location = useLocation();
  // The account's language; teachers' pages are in English.
  const lang: Lang | undefined = me.data && (me.data.role === 'student' && me.data.ui_language === 'pl' ? 'pl' : 'en');
  useEffect(() => {
    if (lang) setLang(lang);
  }, [lang]);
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
      <Header teacher={teacher} name={me.data.name || t('Profile')} />
      <main className="main">
        <Outlet />
      </main>
    </>
  );
}

/** The review queue's size, so waiting answers are noticed. */
function useWaiting(enabled: boolean): number {
  const pending = useQuery({
    queryKey: ['attempts', { pending: true }],
    queryFn: () => unwrap(api.GET('/v1/attempts', { params: { query: { pending: true, limit: 100 } } })),
    enabled,
  });
  return pending.data?.items.length ?? 0;
}

/**
 * On wide screens: logo, the menu as tabs, the user and "Sign out". On phones the user and "Sign out" move into a
 * menu; teachers' pages too, while students keep their six tabs.
 */
function Header({ teacher, name }: { teacher: boolean; name: string }) {
  const waiting = useWaiting(teacher);
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const header = useRef<HTMLElement>(null);

  // Close the menu after navigating, on Escape and on a tap outside it.
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onTap = (e: PointerEvent) => header.current?.contains(e.target as Node) || setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onTap);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onTap);
    };
  }, [open]);

  return (
    <header className="header" ref={header}>
      <div className="header-inner">
        <NavLink to="/" className="brand" aria-label="Connect English Method: home">
          <img src="/logo.svg" alt="Connect English Method" width={66} height={50} />
        </NavLink>
        <nav className={`nav${teacher ? ' collapsible' : ''}`} aria-label={t('Main')}>
          {teacher ? <TeacherLinks waiting={waiting} /> : <StudentLinks />}
        </nav>
        {teacher && <SettingsMenu />}
        <LanguageSwitch save />
        <div className="who">
          <NavLink to="/profile">{name}</NavLink>
          <button className="link-btn" onClick={() => void signOut()}>
            {t('Sign out')}
          </button>
        </div>
        <button className="menu-toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)}>
          {teacher && waiting > 0 && !open && <span className="count">{waiting}</span>}
          <span className="menu-icon" aria-hidden="true">
            {open ? '✕' : '☰'}
          </span>
          {t('Menu')}
        </button>
      </div>
      {open && (
        <nav id="menu" className="menu" aria-label={t('Menu')}>
          {teacher && (
            <>
              <TeacherLinks waiting={waiting} />
              <div className="menu-heading" aria-hidden="true">
                ⚙ Settings
              </div>
              <SettingsLinks />
            </>
          )}
          <div className="menu-account">
            <NavLink to="/profile" className="menu-profile">
              <span className="avatar" aria-hidden="true">
                {(name.trim()[0] ?? '?').toUpperCase()}
              </span>
              <span>
                {name}
                <span className="hint">{teacher ? 'Profile and API keys' : t('Profile and AI agent')}</span>
              </span>
            </NavLink>
            <button className="btn ghost" onClick={() => void signOut()}>
              {t('Sign out')}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}

function TeacherLinks({ waiting }: { waiting: number }) {
  return (
    <>
      <NavLink to="/" end>
        Today
      </NavLink>
      <NavLink to="/students">Students</NavLink>
      <NavLink to="/exercises">Exercises</NavLink>
      <NavLink to="/flashcards">Flashcards</NavLink>
      <NavLink to="/links">Links</NavLink>
      <NavLink to="/review">Review{waiting > 0 && <span className="count">{waiting}</span>}</NavLink>
    </>
  );
}

/** Pages set up once and rarely changed. */
const SETTINGS = [
  { to: '/categories', label: 'Categories', hint: 'The tree of topics, described per level' },
  { to: '/agents', label: 'AI agents', hint: 'How students practise with their own agent' },
];

function SettingsLinks() {
  return (
    <>
      {SETTINGS.map((s) => (
        <NavLink key={s.to} to={s.to}>
          {s.label}
          <span className="hint">{s.hint}</span>
        </NavLink>
      ))}
    </>
  );
}

/** "Settings" on wide screens: a drop-down with the rarely used pages. */
function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const box = useRef<HTMLDivElement>(null);
  const active = SETTINGS.some((s) => location.pathname.startsWith(s.to));
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onTap = (e: PointerEvent) => box.current?.contains(e.target as Node) || setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onTap);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onTap);
    };
  }, [open]);
  return (
    <div className="settings" ref={box}>
      <button
        className={`settings-toggle${active ? ' active' : ''}`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">⚙</span> Settings <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="settings-menu" role="menu">
          <SettingsLinks />
        </div>
      )}
    </div>
  );
}

function StudentLinks() {
  return (
    <>
      <NavLink to="/" end>
        <span className="hide-sm">{t('My lessons')}</span>
        <span className="show-sm">{t('Lessons')}</span>
      </NavLink>
      <NavLink to="/progress">{t('Progress')}</NavLink>
      <NavLink to="/exercises">{t('Exercises')}</NavLink>
      <NavLink to="/vocabulary">{t('Vocabulary')}</NavLink>
      <NavLink to="/flashcards">{t('Flashcards')}</NavLink>
      <NavLink to="/links">{t('Links')}</NavLink>
    </>
  );
}
