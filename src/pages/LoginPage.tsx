import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ErrorBox } from '../components/ui';
import { signIn, useKey } from '../session';

export function LoginPage() {
  const key = useKey();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const [value, setValue] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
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

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <img src="/logo.png" alt="Connect English Method" width={220} height={171} />
        <div>
          <h1 style={{ fontSize: '1.4rem' }}>Sign in</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Paste the personal key from your welcome e-mail. It starts with <code>ecm_u_</code>.
          </p>
        </div>
        <label className="field">
          <span>Your key</span>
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
        {error != null && <ErrorBox error={error} />}
        <button className="btn" disabled={busy || !value.trim()}>
          {busy ? 'Checking…' : 'Sign in'}
        </button>
        <p className="muted small">No key? Ask your teacher to add you. Sign-in with Google is coming soon.</p>
      </form>
    </div>
  );
}
