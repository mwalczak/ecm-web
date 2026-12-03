import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ErrorBox } from '../components/ui';
import { loadGoogle, signIn, signInWithGoogle, useAuthConfig, useKey } from '../session';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { t, useLang } from '../i18n';

export function LoginPage() {
  const key = useKey();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const config = useAuthConfig();
  const clientId = config.data?.google_client_id ?? null;
  const button = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const lang = useLang();

  useEffect(() => {
    if (!clientId || !button.current) return;
    let cancelled = false;
    loadGoogle()
      .then((google) => {
        if (cancelled || !button.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: ({ credential }) => {
            setBusy(true);
            setError(null);
            signInWithGoogle(credential)
              .then(() => navigate(from, { replace: true }))
              .catch(setError)
              .finally(() => setBusy(false));
          },
        });
        google.accounts.id.renderButton(button.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'signin_with',
          locale: lang,
          width: 280,
        });
      })
      .catch(setError);
    return () => {
      cancelled = true;
    };
  }, [clientId, from, navigate, lang]);

  if (key) return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(value);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  // Signing in is with Google. Only without it (not configured, e.g. in development, or the API is unreachable)
  // can a key from the welcome e-mail be pasted instead.
  const showKeyForm = !config.isLoading && !clientId;

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <img src="/logo.png" alt="Connect English Method" width={220} height={171} />
        <LanguageSwitch />
        <div>
          <h1 style={{ fontSize: '1.4rem' }}>{t('Sign in')}</h1>
          {clientId && (
            <p className="muted" style={{ marginTop: 6 }}>
              {t('Use your Google account. New here? Signing in with Google lets you join as a student.')}
            </p>
          )}
        </div>
        {clientId && (
          <div ref={button} style={{ minHeight: 44, display: 'flex', justifyContent: 'center' }} aria-busy={busy} />
        )}
        {showKeyForm && (
          <>
            <p className="muted">
              {t('Paste the personal key from your welcome e-mail. It starts with')} <code>ecm_u_</code>.
            </p>
            <label className="field">
              <span>{t('Your key')}</span>
              <input
                type="password"
                autoComplete="current-password"
                placeholder="ecm_u_…"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
                autoFocus
              />
            </label>
            <button className="btn" disabled={busy || !value.trim()}>
              {busy ? t('Checking…') : t('Sign in with a key')}
            </button>
          </>
        )}
        {error != null && <ErrorBox error={error} />}
        {!clientId && <p className="muted small">{t('No key? Ask your teacher to add you.')}</p>}
      </form>
    </div>
  );
}
