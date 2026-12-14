import { ArrowLeft, ArrowRight, Check, CircleHelp, Play } from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Breadcrumbs from '../components/career-library/Breadcrumbs.jsx';
import ProgressNotice from '../components/career-library/ProgressNotice.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { getCareerDomain, getCareerRole, getChaptersForRole } from '../data/careerLibrary.js';
import useCareerProgress from '../hooks/useCareerProgress.js';

export default function InterviewChapterPage() {
  const { roleSlug, chapterSlug } = useParams();
  const role = getCareerRole(roleSlug);
  const chapters = role ? getChaptersForRole(role) : [];
  const chapterIndex = chapters.findIndex((chapter) => chapter.slug === chapterSlug);
  const chapter = chapters[chapterIndex];
  const domain = role ? getCareerDomain(role.domainSlug) : null;
  const { progress, loaded, storageError, markChapterComplete } = useCareerProgress();

  if (!role || !chapter) return <Navigate to="/career-library" replace />;
  const isComplete = Boolean(progress[role.slug]?.[chapter.slug]);
  const previousChapter = chapters[chapterIndex - 1];
  const nextChapter = chapters[chapterIndex + 1];

  return (
    <PageFrame>
      <div className="career-page">
        <Breadcrumbs items={[
          { label: 'Career Library', to: '/career-library' },
          { label: domain.title, to: `/career-library/${domain.slug}` },
          { label: role.title, to: `/interview-book/${role.slug}` },
          { label: chapter.title },
        ]} />

        <section className="career-chapter-hero" aria-labelledby="career-chapter-title">
          <p className="career-eyebrow">
            {role.title} · Chapter {String(chapterIndex + 1).padStart(2, '0')} of {chapters.length}
          </p>
          <h1 id="career-chapter-title">{chapter.title}</h1>
          <p>{chapter.description}</p>
          <div className="career-chapter-hero-meta">
            <span><CircleHelp size={16} aria-hidden="true" /> {chapter.questionCount} questions in this chapter</span>
            <span>{chapter.difficulty} difficulty</span>
          </div>
        </section>

        <ProgressNotice loaded={loaded} storageError={storageError} />

        <section className="career-question-section" aria-labelledby="career-questions-title">
          <div className="career-section-heading">
            <div>
              <p className="career-eyebrow">Question preview</p>
              <h2 id="career-questions-title">Practice these prompts</h2>
            </div>
            <span>Showing {chapter.questions.length} sample questions</span>
          </div>
          <ol className="career-question-list">
            {chapter.questions.map((question, index) => (
              <li className="career-question-card" key={question}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <p>{question}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="career-chapter-actions" aria-label="Chapter actions">
          <button
            className={`career-complete-button${isComplete ? ' is-complete' : ''}`}
            type="button"
            aria-pressed={isComplete}
            onClick={() => markChapterComplete(role.slug, chapter.slug, !isComplete)}
          >
            <Check size={17} aria-hidden="true" />
            {isComplete ? 'Completed' : 'Mark chapter complete'}
          </button>
          <Link className="career-primary-link" to={`/setup?role=${encodeURIComponent(role.title)}`}>
            <Play size={16} aria-hidden="true" />
            Practice this role with AI
          </Link>
        </section>

        <nav className="career-chapter-navigation" aria-label="Chapter navigation">
          {previousChapter ? (
            <Link to={`/interview-book/${role.slug}/${previousChapter.slug}`}>
              <ArrowLeft size={16} aria-hidden="true" />
              <span><small>Previous</small>{previousChapter.title}</span>
            </Link>
          ) : (
            <Link to={`/interview-book/${role.slug}`}>
              <ArrowLeft size={16} aria-hidden="true" />
              <span><small>Back to book</small>{role.title}</span>
            </Link>
          )}
          {nextChapter && (
            <Link to={`/interview-book/${role.slug}/${nextChapter.slug}`}>
              <span><small>Next chapter</small>{nextChapter.title}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </nav>
      </div>
    </PageFrame>
  );
}
