import { Navigate, Route, Routes } from 'react-router-dom';
import { BookThemeProvider } from './context/BookThemeContext.jsx';
import AdminPage from './pages/AdminPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import NotesImportPage from './pages/NotesImportPage.jsx';
import NotesPage from './pages/NotesPage.jsx';
import SetupPage from './pages/SetupPage.jsx';
import InterviewPage from './pages/InterviewPage.jsx';
import HomePage from './pages/HomePage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ReportPage from './pages/ReportPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import PasswordResetPage from './pages/PasswordResetPage.jsx';
import AdminRoute from './routes/AdminRoute.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import CareerLibraryPage from './pages/CareerLibraryPage.jsx';
import CareerDomainPage from './pages/CareerDomainPage.jsx';
import CareerBranchPage from './pages/CareerBranchPage.jsx';
import InterviewBookPage from './pages/InterviewBookPage.jsx';
import InterviewChapterPage from './pages/InterviewChapterPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/forgot-password" element={<PasswordResetPage mode="request" />} />
      <Route path="/reset-password" element={<PasswordResetPage mode="reset" />} />
      <Route path="/" element={<Navigate to="/book-showcase" replace />} />
      <Route path="/book-showcase" element={<HomePage />} />
      <Route path="/career-library" element={<CareerLibraryPage />} />
      <Route path="/career-library/:domainSlug/roles/:nodeId" element={<CareerBranchPage nodeType="role" />} />
      <Route path="/career-library/:domainSlug/sub-roles/:nodeId" element={<CareerBranchPage nodeType="sub-role" />} />
      <Route path="/career-library/:domainSlug/specializations/:nodeId" element={<CareerBranchPage nodeType="specialization" />} />
      <Route path="/career-library/:domainSlug/topics/:nodeId" element={<CareerBranchPage nodeType="topic" />} />
      <Route path="/career-library/:domainSlug" element={<CareerDomainPage />} />
      <Route path="/interview-book/:roleSlug" element={<BookThemeProvider />}>
        <Route index element={<InterviewBookPage />} />
        <Route path=":chapterSlug" element={<InterviewChapterPage />} />
      </Route>
      <Route path="/app" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route
        path="/admin"
        element={<AdminRoute><AdminPage /></AdminRoute>}
      />
      <Route
        path="/notes"
        element={<ProtectedRoute><NotesPage /></ProtectedRoute>}
      />
      <Route
        path="/notes/new"
        element={<ProtectedRoute><NotesImportPage /></ProtectedRoute>}
      />
      <Route
        path="/setup"
        element={<ProtectedRoute><BookThemeProvider><SetupPage /></BookThemeProvider></ProtectedRoute>}
      />
      <Route
        path="/interview/:id"
        element={<ProtectedRoute><BookThemeProvider><InterviewPage /></BookThemeProvider></ProtectedRoute>}
      />
      <Route
        path="/report/:sessionId"
        element={<ProtectedRoute><BookThemeProvider><ReportPage /></BookThemeProvider></ProtectedRoute>}
      />
      <Route
        path="/history"
        element={<ProtectedRoute><HistoryPage /></ProtectedRoute>}
      />
      <Route
        path="/progress"
        element={<ProtectedRoute><ProgressPage /></ProtectedRoute>}
      />
      <Route
        path="/settings"
        element={<ProtectedRoute><SettingsPage /></ProtectedRoute>}
      />
      <Route path="*" element={<Navigate to="/career-library" replace />} />
    </Routes>
  );
}
