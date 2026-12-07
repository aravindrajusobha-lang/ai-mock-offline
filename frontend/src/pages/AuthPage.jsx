import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Button from '../components/common/Button.jsx';
import ErrorBanner from '../components/common/ErrorBanner.jsx';
import Input from '../components/common/Input.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { BackendUnreachableError } from '../api/client.js';
import { resetPassword } from '../api/auth.js';

function validate(values, isRegister) {
  const errors = {};
  if (isRegister && !values.displayName.trim()) {
    errors.displayName = 'Enter your name.';
  }
  if (!values.email.trim()) {
    errors.email = 'Enter your email address.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!values.password) {
    errors.password = 'Enter your password.';
  }
  return errors;
}

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const formRef = useRef(null);
  const [values, setValues] = useState({ displayName: '', email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetComplete, setResetComplete] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    setFormError(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (forgotMode) {
      setFormError(null);
      if (!values.email.trim() || !/^[a-f0-9]{18}$/i.test(recoveryInput.trim()) || newPassword.length < 6 || newPassword.length > 128) {
        setFormError(new Error('Enter your email, 18-character recovery code, and a new password between 6 and 128 characters.'));
        return;
      }
      setSubmitting(true);
      try {
        await resetPassword({ email: values.email.trim(), recoveryCode: recoveryInput.trim(), newPassword });
        setResetComplete(true);
      } catch (error) {
        setFormError(error);
      } finally {
        setSubmitting(false);
      }
      return;
    }
    const errors = validate(values, isRegister);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const credentials = isRegister
        ? { displayName: values.displayName.trim(), email: values.email.trim(), password: values.password }
        : { email: values.email.trim(), password: values.password };
      if (isRegister) {
        const result = await register(credentials);
        if (!result.recoveryCode) throw new Error('The server did not return your recovery code. Contact support before signing out.');
        setRecoveryCode(result.recoveryCode);
        return;
      } else {
        await login(credentials);
      }
      navigate(location.state?.from?.pathname || '/app', { replace: true });
    } catch (error) {
      setFormError(error);
    } finally {
      setSubmitting(false);
    }
  }

  if (recoveryCode) {
    return (
      <PageFrame>
        <section className="auth-panel" aria-labelledby="recovery-code-title">
          <p className="eyebrow">Save this recovery code</p>
          <h1 id="recovery-code-title">Keep access to your account</h1>
          <p className="auth-intro">Store this code somewhere private. It is shown only once and is required to reset your password.</p>
          <code className="recovery-code">{recoveryCode}</code>
          <Button className="auth-submit" onClick={() => navigate('/app', { replace: true })}>I saved my code, continue</Button>
        </section>
      </PageFrame>
    );
  }

  if (resetComplete) {
    return (
      <PageFrame>
        <section className="auth-panel" aria-labelledby="reset-complete-title">
          <p className="eyebrow">Password updated</p>
          <h1 id="reset-complete-title">You can sign in again</h1>
          <p className="auth-intro">Your password has been reset. Sign in with your new password.</p>
          <Button className="auth-submit" onClick={() => { setResetComplete(false); setForgotMode(false); setRecoveryInput(''); setNewPassword(''); setValues((current) => ({ ...current, password: '' })); }}>Back to sign in</Button>
        </section>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <section className="auth-panel" aria-labelledby="auth-title">
        <p className="eyebrow">AI Mock Interview</p>
        <h1 id="auth-title">{forgotMode ? 'Reset your password' : isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-intro">
          {forgotMode
            ? 'Enter the recovery code you saved when you created your account.'
            : isRegister
            ? 'Create a local account to keep your interview practice organized.'
            : 'Sign in to pick up your interview practice.'}
        </p>

        {location.state?.notice && (
          <p className="settings-success" role="status">{location.state.notice}</p>
        )}
        {location.state?.warning && (
          <ErrorBanner error={new Error(location.state.warning)} />
        )}

        <form ref={formRef} className="auth-form" onSubmit={submit} noValidate>
          {formError && (
            formError instanceof BackendUnreachableError ? (
              <ErrorBanner error={formError} onRetry={() => formRef.current?.requestSubmit()} />
            ) : (
              <div className="auth-error" role="alert">
                <span className="error-icon" aria-hidden="true">!</span>
                <span>{formError.message || 'We could not sign you in. Check your details and try again.'}</span>
              </div>
            )
          )}
          {isRegister && !forgotMode && (
            <Input
              id="displayName"
              name="displayName"
              label="Your name"
              value={values.displayName}
              onChange={updateField}
              error={fieldErrors.displayName}
              autoComplete="name"
              maxLength={80}
              required
            />
          )}
          <Input
            id="email"
            name="email"
            label="Email address"
            type="email"
            value={values.email}
            onChange={updateField}
            error={fieldErrors.email}
            autoComplete="email"
            maxLength={254}
            required
          />
          <Input
            id="password"
            name="password"
            label={forgotMode ? 'New password' : 'Password'}
            type="password"
            value={forgotMode ? newPassword : values.password}
            onChange={forgotMode ? (event) => setNewPassword(event.target.value) : updateField}
            error={fieldErrors.password}
            autoComplete={isRegister || forgotMode ? 'new-password' : 'current-password'}
            required
          />
          {forgotMode && (
            <Input id="recovery-code" name="recoveryCode" label="Recovery code" value={recoveryInput}
              onChange={(event) => setRecoveryInput(event.target.value)} autoComplete="off" maxLength={18} required />
          )}
          {!isRegister && !forgotMode && (
            <button className="auth-forgot" type="button" onClick={() => { setForgotMode(true); setFormError(null); }}>
              Forgot password?
            </button>
          )}
          <Button className="auth-submit" type="submit" disabled={submitting}>
            {submitting
              ? (forgotMode ? 'Resetting password...' : isRegister ? 'Creating account...' : 'Signing in...')
              : (forgotMode ? 'Reset password' : isRegister ? 'Create account' : 'Sign in')}
          </Button>
        </form>

        <p className="auth-switch">
          {forgotMode ? 'Remembered your password?' : isRegister ? 'Already have an account?' : 'New to AI Mock Interview?'}{' '}
          {forgotMode ? (
            <button type="button" className="auth-inline-button" onClick={() => { setForgotMode(false); setFormError(null); }}>
              Sign in
            </button>
          ) : <Link to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Sign in' : 'Create an account'}
          </Link>
          }
        </p>
      </section>
    </PageFrame>
  );
}
