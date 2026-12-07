import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/common/Button.jsx';
import ErrorBanner from '../components/common/ErrorBanner.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { deleteAllData } from '../api/settings.js';
import { createRecoveryCode } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';

const interviewStyles = [
  { value: 'friendly_coach', label: 'Friendly Coach' },
  { value: 'standard', label: 'Standard' },
  { value: 'strict', label: 'Strict' },
  { value: 'rapidfire', label: 'Rapidfire' },
];

const questionCounts = Array.from({ length: 13 }, (_, index) => index + 3);

export default function SettingsPage() {
  const { preferences, error: preferencesError, savePreferences, resetPreferences } = usePreferences();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [style, setStyle] = useState(preferences.interviewStyle);
  const [questionCount, setQuestionCount] = useState(preferences.questionCount);
  const [difficulty, setDifficulty] = useState(preferences.difficulty ?? 'medium');
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryError, setRecoveryError] = useState(null);
  const [creatingRecoveryCode, setCreatingRecoveryCode] = useState(false);

  async function generateRecoveryCode() {
    setCreatingRecoveryCode(true);
    setRecoveryError(null);
    try {
      const response = await createRecoveryCode();
      setRecoveryCode(response.recoveryCode);
    } catch (error) {
      setRecoveryError(error);
    } finally {
      setCreatingRecoveryCode(false);
    }
  }

  function save(event) {
    event.preventDefault();
    setFormError(null);
    setSaved(false);
    try {
      savePreferences({ interviewStyle: style, questionCount: Number(questionCount), difficulty });
      setSaved(true);
    } catch (error) {
      setFormError(error);
    }
  }

  function retryPreferenceSave() {
    try {
      savePreferences({ interviewStyle: style, questionCount: Number(questionCount), difficulty });
      setFormError(null);
      setSaved(true);
    } catch (error) {
      setFormError(error);
    }
  }

  async function executeDelete() {
    if (deleting) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    let preferenceResetError = null;
    try {
      await deleteAllData();
      try {
        resetPreferences();
      } catch (error) {
        preferenceResetError = error;
      }
      logout();
      navigate('/login', {
        replace: true,
        state: {
          notice: 'Your AI Mock Interview data has been deleted.',
          warning: preferenceResetError
            ? 'The server data was deleted, but local preferences could not be reset.'
            : null,
        },
      });
    } catch (error) {
      setDeleteError(error);
    } finally {
      setDeleting(false);
    }
  }

  function confirmDelete() {
    if (window.confirm('Delete all AI Mock Interview notes and practice data? This cannot be undone.')) {
      void executeDelete();
    }
  }

  return (
    <PageFrame>
      <section className="settings-page" aria-labelledby="settings-title">
        <p className="eyebrow">Make AI Mock Interview yours</p>
        <h1 id="settings-title">Settings</h1>
        <p className="welcome-copy">Choose defaults for new practice sessions.</p>

        {preferencesError && <ErrorBanner error={preferencesError} onRetry={retryPreferenceSave} />}
        {formError && <ErrorBanner error={formError} />}
        {deleteError && <ErrorBanner error={deleteError} onRetry={executeDelete} />}
        {saved && <p className="settings-success" role="status">Preferences saved on this device.</p>}

        <section className="account-recovery-panel" aria-labelledby="recovery-title">
          <div>
            <p className="eyebrow">Account access</p>
            <h2 id="recovery-title">Password recovery code</h2>
            <p>Save a recovery code somewhere private. You will need it with your email address to reset your password.</p>
            {recoveryError && <ErrorBanner error={recoveryError} onRetry={generateRecoveryCode} />}
            {recoveryCode && <code className="recovery-code">{recoveryCode}</code>}
          </div>
          <Button disabled={creatingRecoveryCode} onClick={generateRecoveryCode}>
            {creatingRecoveryCode ? 'Generating...' : recoveryCode ? 'Replace recovery code' : 'Generate recovery code'}
          </Button>
        </section>

        <form className="settings-form" onSubmit={save}>
          <div className="field">
            <label htmlFor="default-style">Default interview style</label>
            <select
              id="default-style"
              value={style}
              onChange={(event) => {
                setStyle(event.target.value);
                setSaved(false);
              }}
            >
              {interviewStyles.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="default-difficulty">Default difficulty</label>
            <select id="default-difficulty" value={difficulty} onChange={(event) => { setDifficulty(event.target.value); setSaved(false); }}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="default-question-count">Default main questions</label>
            <select id="default-question-count" value={questionCount} onChange={(event) => { setQuestionCount(Number(event.target.value)); setSaved(false); }}>
              {questionCounts.map((count) => <option key={count} value={count}>{count} questions</option>)}
            </select>
          </div>
          <Button type="submit">Save preferences</Button>
        </form>

        <section className="delete-data-panel" aria-labelledby="delete-data-title">
          <div>
            <p className="eyebrow">Destructive action</p>
            <h2 id="delete-data-title">Delete all data</h2>
            <p>
              Remove your notes, interview sessions, and reports from AI Mock Interview.
              This action cannot be undone.
            </p>
          </div>
          <Button
            variant="danger"
            disabled={deleting}
            onClick={confirmDelete}
          >
            {deleting ? 'Deleting data...' : 'Delete all data'}
          </Button>
        </section>
      </section>
    </PageFrame>
  );
}
