import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const STORAGE_KEY = 'talkready.preferences';
const DEFAULT_PREFERENCES = {
  interviewStyle: 'friendly_coach',
  questionCount: 8,
  difficulty: 'medium',
};
const ALLOWED_STYLES = ['friendly_coach', 'standard', 'strict', 'rapidfire'];
const ALLOWED_QUESTION_COUNTS = Array.from({ length: 13 }, (_, index) => index + 3);
const ALLOWED_DIFFICULTIES = ['easy', 'medium', 'hard'];

function readStoredPreferences() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return { preferences: DEFAULT_PREFERENCES, error: null };
    }
    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Saved AI Mock Interview preferences must be an object.');
    }
    const valid = ALLOWED_STYLES.includes(parsed.interviewStyle)
      && ALLOWED_QUESTION_COUNTS.includes(parsed.questionCount)
      && (parsed.difficulty === undefined || ALLOWED_DIFFICULTIES.includes(parsed.difficulty));
    if (!valid) {
      throw new Error('Saved AI Mock Interview preferences contain unsupported values.');
    }
    return { preferences: { ...DEFAULT_PREFERENCES, ...parsed }, error: null };
  } catch (error) {
    return {
      preferences: DEFAULT_PREFERENCES,
      error: error instanceof SyntaxError
        ? new Error('Saved AI Mock Interview preferences could not be read. Save preferences to replace them.')
        : error,
    };
  }
}

const PreferencesContext = createContext(null);

export function PreferencesProvider({ children }) {
  const [stored, setStored] = useState(readStoredPreferences);

  const savePreferences = useCallback((preferences) => {
    const valid = ALLOWED_STYLES.includes(preferences.interviewStyle)
      && ALLOWED_QUESTION_COUNTS.includes(preferences.questionCount)
      && ALLOWED_DIFFICULTIES.includes(preferences.difficulty ?? DEFAULT_PREFERENCES.difficulty);
    if (!valid) {
      throw new TypeError('Choose a supported interview style and question count.');
    }
    try {
      const nextPreferences = { ...DEFAULT_PREFERENCES, ...preferences };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextPreferences));
      setStored({ preferences: nextPreferences, error: null });
    } catch (error) {
      setStored((current) => ({ ...current, error }));
      throw error;
    }
  }, []);

  const resetPreferences = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      setStored({ preferences: DEFAULT_PREFERENCES, error: null });
    } catch (error) {
      setStored((current) => ({ ...current, error }));
      throw error;
    }
  }, []);

  const value = useMemo(
    () => ({
      preferences: stored.preferences,
      error: stored.error,
      savePreferences,
      resetPreferences,
    }),
    [stored, savePreferences, resetPreferences],
  );
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error('usePreferences must be used within a PreferencesProvider.');
  }
  return context;
}
