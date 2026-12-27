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
 * On wide screens: logo, the menu as tabs, the user and "Sign out". On small ones teachers get a Menu button in the
 * header, and students a bar at the bottom with the pages they use most and a Menu for the rest.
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
        <nav className="nav collapsible" aria-label={t('Main')}>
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
        {teacher && (
          <button className="menu-toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)}>
            {waiting > 0 && !open && <span className="count">{waiting}</span>}
            <span className="menu-icon" aria-hidden="true">
              {open ? '✕' : '☰'}
            </span>
            {t('Menu')}
          </button>
        )}
      </div>
      {open && (
        <nav id="menu" className={`menu${teacher ? '' : ' sheet'}`} aria-label={t('Menu')}>
          {!teacher && (
            <>
              <NavLink to="/progress">
                <Icon name="progress" /> {t('Progress')}
              </NavLink>
              <NavLink to="/links">
                <Icon name="links" /> {t('Links')}
              </NavLink>
            </>
          )}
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
      {!teacher && <TabBar open={open} onMenu={() => setOpen((o) => !o)} />}
    </header>
  );
}

const ICONS = {
  lessons: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6',
  exercises: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  flashcards: 'M7 8h13v12H7zM4 16V4h13',
  vocabulary: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  progress: 'M4 20h16M7 16v-4M12 16V6M17 16v-7',
  links: 'M10 14 20 4M14 4h6v6M18 14v6H4V6h6',
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Students' menu on small screens: always four pages and Menu, so it fits in every language. */
function TabBar({ open, onMenu }: { open: boolean; onMenu: () => void }) {
  const { pathname } = useLocation();
  const inMenu = ['/progress', '/links', '/profile'].some((p) => pathname.startsWith(p));
  return (
    <nav className="tabbar" aria-label={t('Main')}>
      <NavLink to="/" end>
        <Icon name="lessons" />
        <span>{t('Lessons')}</span>
      </NavLink>
      <NavLink to="/exercises">
        <Icon name="exercises" />
        <span>{t('Exercises')}</span>
      </NavLink>
      <NavLink to="/flashcards">
        <Icon name="flashcards" />
        <span>{t('Flashcards')}</span>
      </NavLink>
      <NavLink to="/vocabulary">
        <Icon name="vocabulary" />
        <span>{t('Vocabulary')}</span>
      </NavLink>
      <button className={open || inMenu ? 'active' : ''} aria-expanded={open} aria-controls="menu" onClick={onMenu}>
        <Icon name={open ? 'close' : 'menu'} />
        <span>{t('Menu')}</span>
      </button>
    </nav>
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
        {t('My lessons')}
      </NavLink>
      <NavLink to="/progress">{t('Progress')}</NavLink>
      <NavLink to="/exercises">{t('Exercises')}</NavLink>
      <NavLink to="/vocabulary">{t('Vocabulary')}</NavLink>
      <NavLink to="/flashcards">{t('Flashcards')}</NavLink>
      <NavLink to="/links">{t('Links')}</NavLink>
    </>
  );
}
