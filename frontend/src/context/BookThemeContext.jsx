import { createContext, useContext, useEffect, useMemo } from 'react';
import { Outlet, useParams, useSearchParams } from 'react-router-dom';
import { CAREER_ROLES, COMMON_MODULES, slugify } from '../data/careerLibrary.js';
import { useTheme } from './ThemeContext.jsx';
import { getBookTheme, warnOnThemeContrast } from '../theme/bookThemes.js';

const BookThemeContext = createContext({
  bookId: null,
  bookName: null,
  colorIndicator: null,
  theme: null,
});

function findBookIdByName(name) {
  if (!name) return null;
  const role = CAREER_ROLES.find((item) => item.slug === slugify(name));
  if (role) return role.slug;
  const module = COMMON_MODULES.find((item) => item.slug === slugify(name));
  return module?.slug ?? null;
}

export function BookThemeProvider({ children }) {
  const { roleSlug } = useParams();
  const [searchParams] = useSearchParams();
  const { theme: colorMode } = useTheme();
  const bookId = roleSlug
    || searchParams.get('book')
    || findBookIdByName(searchParams.get('role'));
  const palette = useMemo(
    () => getBookTheme(bookId, colorMode === 'dark'),
    [bookId, colorMode],
  );
  const book = CAREER_ROLES.find((role) => role.slug === bookId)
    ?? COMMON_MODULES.find((module) => module.slug === bookId);
  const value = useMemo(() => ({
    bookId: book ? bookId : null,
    bookName: book?.title ?? null,
    colorIndicator: book ? palette.accent : null,
    theme: palette,
  }), [book, bookId, palette]);
  const style = useMemo(() => ({
    '--bg-primary': palette.bgPrimary,
    '--bg-secondary': palette.bgSecondary,
    '--surface': palette.surface,
    '--accent': palette.accent,
    '--accent-hover': palette.accentHover,
    '--text-primary': palette.textPrimary,
    '--text-secondary': palette.textSecondary,
    '--border': palette.border,
    '--gradient': palette.gradient,
    '--book-bg-primary': palette.bgPrimary,
    '--book-bg-secondary': palette.bgSecondary,
    '--book-surface': palette.surface,
    '--book-accent': palette.accent,
    '--book-accent-hover': palette.accentHover,
    '--book-accent-button': palette.accentButton,
    '--book-accent-button-hover': palette.accentButtonHover,
    '--book-danger-button': palette.dangerButton,
    '--book-accent-soft': palette.accentSoft,
    '--book-text-primary': palette.textPrimary,
    '--book-text-secondary': palette.textSecondary,
    '--book-border': palette.border,
    '--book-gradient': palette.gradient,
    '--color-primary': 'var(--accent)',
    '--color-primary-hover': 'var(--accent-hover)',
    '--color-primary-soft': palette.accentSoft,
    '--color-success': palette.success,
    '--color-warning': palette.warning,
    '--color-danger': palette.danger,
    '--color-accent': palette.accent,
    '--color-text': 'var(--text-secondary)',
    '--color-heading': 'var(--text-primary)',
    '--color-muted': 'var(--text-secondary)',
    '--color-background': 'var(--bg-primary)',
    '--color-surface': 'var(--bg-secondary)',
    '--color-surface-raised': palette.surface,
    '--color-border': 'var(--border)',
    '--color-focus': palette.accent,
  }), [palette]);

  useEffect(() => {
    if (import.meta.env.DEV) warnOnThemeContrast(palette);
  }, [palette]);

  return (
    <BookThemeContext.Provider value={value}>
      <div className="book-theme-root" style={style}>
        {children ?? <Outlet />}
      </div>
    </BookThemeContext.Provider>
  );
}

export function useBookTheme() {
  return useContext(BookThemeContext);
}
