import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '../components/common/Button.jsx';
import ErrorBanner from '../components/common/ErrorBanner.jsx';
import Input from '../components/common/Input.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { BackendUnreachableError } from '../api/client.js';
import { requestPasswordReset, resetPassword } from '../api/auth.js';

export default function PasswordResetPage({ mode }) {
  const isReset = mode === 'reset';
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(isReset && !token
    ? new Error('This password reset link is invalid or has expired.')
    : null);
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError(null);
    setSuccess('');
    if (isReset && !token) {
      setError(new Error('This password reset link is invalid or has expired.'));
      return;
    }
    if (isReset && password !== confirmPassword) {
      setError(new Error('Passwords do not match.'));
      return;
    }
    if (isReset && (password.length < 6 || password.length > 128)) {
      setError(new Error('Password must be between 6 and 128 characters.'));
      return;
    }
    if (!isReset && (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
      setError(new Error('Enter a valid email address.'));
      return;
    }

    setSubmitting(true);
    try {
      if (isReset) {
        const result = await resetPassword({ token, password });
        setSuccess(result.message);
      } else {
        const result = await requestPasswordReset(email.trim());
        setSuccess(result.message);
      }
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageFrame>
      <section className="auth-panel" aria-labelledby="password-reset-title">
        <p className="eyebrow">AI Mock Interview</p>
        <h1 id="password-reset-title">{isReset ? 'Choose a new password' : 'Forgot your password?'}</h1>
        <p className="auth-intro">
          {isReset
            ? 'Enter a new password for your account.'
            : 'Enter your email address and we will send a password reset link if an account exists.'}
        </p>

        {error && (
          error instanceof BackendUnreachableError
            ? <ErrorBanner error={error} />
            : <div className="auth-error" role="alert">{error.message}</div>
        )}
        {success && <p className="settings-success" role="status">{success}</p>}

        {!(isReset && (!token || success)) && (
          <form className="auth-form" onSubmit={submit} noValidate>
            {isReset ? (
              <>
                <Input
                  id="new-password"
                  name="password"
                  label="New password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={128}
                  required
                />
                <Input
                  id="confirm-password"
                  name="confirmPassword"
                  label="Confirm new password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={128}
                  required
                />
              </>
            ) : (
              <Input
                id="reset-email"
                name="email"
                label="Email address"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                maxLength={254}
                required
              />
            )}
            <Button className="auth-submit" type="submit" disabled={submitting}>
              {submitting
                ? (isReset ? 'Updating password...' : 'Sending reset link...')
                : (isReset ? 'Reset password' : 'Send reset link')}
            </Button>
          </form>
        )}

        <p className="auth-switch">
          <Link to="/login">Back to sign in</Link>
        </p>
      </section>
    </PageFrame>
  );
}
