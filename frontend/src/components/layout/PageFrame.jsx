import NavBar from './NavBar.jsx';
import { useBookTheme } from '../../context/BookThemeContext.jsx';

export default function PageFrame({ children }) {
  const { bookName, colorIndicator } = useBookTheme();

  return (
    <div className="app-shell">
      <NavBar />
      {bookName && (
        <div className="book-session-indicator" aria-label={`${bookName} interview track`}>
          <span style={{ backgroundColor: colorIndicator }} aria-hidden="true" />
          <span>{bookName}</span>
          <small>Interview track</small>
        </div>
      )}
      <main className="page-content">{children}</main>
      <footer className="site-footer">
        <span>Private practice, right on your device.</span>
        <span className="offline-indicator">
          <span className="status-dot" aria-hidden="true" />
          Designed for offline use
        </span>
      </footer>
    </div>
  );
}
