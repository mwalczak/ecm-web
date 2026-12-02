import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ErrorBox } from '../components/ui';
import { loadGoogle, signIn, signInWithGoogle, useAuthConfig, useKey } from '../session';

export function LoginPage() {
  const key = useKey();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const config = useAuthConfig();
  const clientId = config.data?.google_client_id ?? null;
  const button = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState('');
  const [pasting, setPasting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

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
          locale: 'en',
          width: 280,
        });
      })
      .catch(setError);
    return () => {
      cancelled = true;
    };
  }, [clientId, from, navigate]);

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

  // Without Google (not configured, or the API is unreachable), pasting a key is the only way.
  const showKeyForm = pasting || (!config.isLoading && !clientId);

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <img src="/logo.png" alt="Connect English Method" width={220} height={171} />
        <div>
          <h1 style={{ fontSize: '1.4rem' }}>Sign in</h1>
          {clientId && (
            <p className="muted" style={{ marginTop: 6 }}>
              Use your Google account. New here? Signing in with Google lets you join as a student.
            </p>
          )}
        </div>
        {clientId && <div ref={button} style={{ minHeight: 44 }} aria-busy={busy} />}
        {showKeyForm ? (
          <>
            <p className="muted">
              Paste the personal key from your welcome e-mail. It starts with <code>ecm_u_</code>.
            </p>
            <label className="field">
              <span>Your key</span>
              <input
                type="password"
                autoComplete="current-password"
                placeholder="ecm_u_…"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
                autoFocus={!clientId}
              />
            </label>
            <button className={clientId ? 'btn ghost' : 'btn'} disabled={busy || !value.trim()}>
              {busy ? 'Checking…' : 'Sign in with a key'}
            </button>
          </>
        ) : (
          clientId && (
            <button type="button" className="link-btn" onClick={() => setPasting(true)}>
              Sign in with a key instead
            </button>
          )
        )}
        {error != null && <ErrorBox error={error} />}
        {!clientId && <p className="muted small">No key? Ask your teacher to add you.</p>}
      </form>
    </div>
  );
}
