import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/common/Button.jsx';
import ErrorBanner from '../components/common/ErrorBanner.jsx';
import Input from '../components/common/Input.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { BackendUnreachableError } from '../api/client.js';
import { resetPassword } from '../api/auth.js';

export default function PasswordResetPage() {
  const [email, setEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError(null);
    setSuccess('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(new Error('Enter a valid email address.'));
      return;
    }
    if (!/^[a-f0-9]{18}$/i.test(recoveryCode.trim())) {
      setError(new Error('Enter the 18-character recovery code you saved when you created your account.'));
      return;
    }
    if (password !== confirmPassword) {
      setError(new Error('Passwords do not match.'));
      return;
    }
    if (password.length < 6 || password.length > 128) {
      setError(new Error('Password must be between 6 and 128 characters.'));
      return;
    }

    setSubmitting(true);
    try {
      const result = await resetPassword({
        email: email.trim(),
        recoveryCode: recoveryCode.trim(),
        newPassword: password,
      });
      setSuccess(result.message);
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
        <h1 id="password-reset-title">Reset your password</h1>
        <p className="auth-intro">
          Enter your email address, saved recovery code, and a new password.
        </p>

        {error && (
          error instanceof BackendUnreachableError
            ? <ErrorBanner error={error} />
            : <div className="auth-error" role="alert">{error.message}</div>
        )}
        {success && <p className="settings-success" role="status">{success}</p>}

        {!success && (
          <form className="auth-form" onSubmit={submit} noValidate>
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
            <Input
              id="recovery-code"
              name="recoveryCode"
              label="Recovery code"
              value={recoveryCode}
              onChange={(event) => setRecoveryCode(event.target.value)}
              autoComplete="off"
              maxLength={18}
              required
            />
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
            <Button className="auth-submit" type="submit" disabled={submitting}>
              {submitting
                ? 'Updating password...'
                : 'Reset password'}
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
