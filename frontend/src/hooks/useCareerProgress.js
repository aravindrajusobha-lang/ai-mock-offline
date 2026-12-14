import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'intellimock-career-library-progress';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export default function useCareerProgress() {
  const [progress, setProgress] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState('');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (!isRecord(parsed) || Object.values(parsed).some((value) => !isRecord(value))) {
          throw new Error('Saved career progress has an unexpected format.');
        }
        setProgress(parsed);
      }
    } catch {
      setStorageError('Saved progress could not be loaded. Progress will remain available for this visit.');
    } finally {
      setLoaded(true);
    }
  }, []);

  const markChapterComplete = useCallback((roleSlug, chapterSlug, complete) => {
    const updated = {
      ...progress,
      [roleSlug]: {
        ...(progress[roleSlug] ?? {}),
        [chapterSlug]: complete,
      },
    };
    setProgress(updated);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setStorageError('');
    } catch {
      setStorageError('Progress could not be saved in this browser.');
    }
  }, [progress]);

  return {
    progress,
    loaded,
    storageError,
    markChapterComplete,
  };
}
