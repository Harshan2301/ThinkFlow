import { FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CircleX, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from '../../components/AuthLayout';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RegisterPage = () => {
  const { register, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const fromState = location.state as { from?: { pathname?: string } } | null;
  const from = fromState?.from?.pathname || '/dashboard';

  const [username, setUsername] = useState('');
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

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUsername) {
      setError('Pick a username so your workspace feels like yours.');
      return;
    }
    if (trimmedUsername.length < 2) {
      setError('Usernames need at least 2 characters.');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Passwords need at least 6 characters.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await register(trimmedUsername, trimmedEmail, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'We couldn’t create your account. Check your details and try again.',
      );
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      headline={
        <>
          Make room for
          <em>the good ideas.</em>
        </>
      }
      blurb="Sixty seconds of talking is usually enough. ThinkFlow handles the transcription, the summary, and the follow-through."
      points={[
        'Record up to 60 seconds per voice note',
        'Transcript, summary, and key points in seconds',
        'Tasks extracted with priorities and due dates',
      ]}
    >
      <h1 className="auth-title">Create your account</h1>
      <p className="auth-sub">It takes less time than your first voice note.</p>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="form-alert form-alert--error" role="alert">
            <CircleX size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="register-username">
            Username
          </label>
          <input
            id="register-username"
            name="username"
            type="text"
            className="input"
            placeholder="How should we greet you?"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            disabled={busy}
            maxLength={50}
            required
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="register-email">
            Email
          </label>
          <input
            id="register-email"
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
          <label className="field-label" htmlFor="register-password">
            Password
          </label>
          <div className="input-wrap">
            <input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              className="input"
              placeholder="At least 6 characters"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy}
              minLength={6}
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
          <span className="field-hint">Use at least 6 characters.</span>
        </div>

        <button type="submit" className="btn btn-accent auth-submit" disabled={busy}>
          {busy && <span className="btn-spinner" aria-hidden="true" />}
          {busy ? 'Creating your account…' : 'Create account'}
          {!busy && <ArrowRight size={16} aria-hidden="true" />}
        </button>
      </form>

      <p className="auth-alt">
        Already have an account?
        <Link to="/login" state={{ from: location.state }} className="link">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default RegisterPage;
