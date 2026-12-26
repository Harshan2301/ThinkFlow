import { FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CircleX, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from '../../components/AuthLayout';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LoginPage = () => {
  const { login, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const fromState = location.state as { from?: { pathname?: string } } | null;
  const from = fromState?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isLoading && isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Enter your email and password to continue.');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('That email address doesn’t look right. Check it and try again.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await login(trimmedEmail, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'We couldn’t sign you in. Check your details and try again.',
      );
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      headline={
        <>
          Welcome back.
          <em>Pick up the thread.</em>
        </>
      }
      blurb="Your transcripts, summaries, and tasks are exactly where you left them."
      points={[
        'Notes, transcripts, and tasks in one workspace',
        'Edit a transcript and re-run the analysis',
        'Every action item keeps its priority and deadline',
      ]}
    >
      <h1 className="auth-title">Sign in</h1>
      <p className="auth-sub">Enter the details you signed up with.</p>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="form-alert form-alert--error" role="alert">
            <CircleX size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            className="input"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={busy}
            required
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="login-password">
            Password
          </label>
          <div className="input-wrap">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              className="input"
              placeholder="Your password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy}
              required
            />
            <button
              type="button"
              className="input-affix"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-accent auth-submit" disabled={busy}>
          {busy && <span className="btn-spinner" aria-hidden="true" />}
          {busy ? 'Signing in…' : 'Sign in'}
          {!busy && <ArrowRight size={16} aria-hidden="true" />}
        </button>
      </form>

      <p className="auth-alt">
        New to ThinkFlow?
        <Link to="/register" state={{ from: location.state }} className="link">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
};

export default LoginPage;
