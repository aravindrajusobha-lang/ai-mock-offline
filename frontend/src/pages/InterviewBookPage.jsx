import { ArrowRight, BookOpen, Check, CircleHelp, Target } from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Breadcrumbs from '../components/career-library/Breadcrumbs.jsx';
import CommonModuleSection from '../components/career-library/CommonModuleSection.jsx';
import ProgressNotice from '../components/career-library/ProgressNotice.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { getCareerDomain, getCareerRole, getChaptersForRole } from '../data/careerLibrary.js';
import useCareerProgress from '../hooks/useCareerProgress.js';

export default function InterviewBookPage() {
  const { roleSlug } = useParams();
  const role = getCareerRole(roleSlug);
  const { progress, loaded, storageError } = useCareerProgress();
  const chapters = role ? getChaptersForRole(role) : [];

  if (!role) return <Navigate to="/career-library" replace />;
  const domain = getCareerDomain(role.domainSlug);
  const completedCount = chapters.filter((chapter) => progress[role.slug]?.[chapter.slug]).length;
  const completion = chapters.length ? Math.round((completedCount / chapters.length) * 100) : 0;
  const questionCount = chapters.reduce((total, chapter) => total + chapter.questionCount, 0);

  return (
    <PageFrame>
      <div className="career-page">
        <Breadcrumbs items={[
          { label: 'Career Library', to: '/career-library' },
          { label: domain.title, to: `/career-library/${domain.slug}` },
          { label: role.title },
        ]} />

        <section className="career-book-hero" aria-labelledby="career-book-title">
          <div className="career-book-copy">
            <p className="career-eyebrow">Interview preparation book</p>
            <h1 id="career-book-title">{role.title}</h1>
            <p>{role.summary}</p>
            <Link className="career-primary-link" to={`/setup?role=${encodeURIComponent(role.title)}`}>
              Start an AI mock interview <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="career-book-summary" aria-label="Interview book overview">
            <div className="career-book-summary-icon" aria-hidden="true"><BookOpen size={23} /></div>
            <span className="career-eyebrow">{domain.title}</span>
            <strong>{chapters.length} chapters</strong>
            <span>{questionCount} practice prompts</span>
            <div className="career-progress-track" role="progressbar" aria-label="Chapter completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow={completion}>
              <span style={{ width: `${completion}%` }} />
            </div>
            <span>{loaded ? `${completedCount} of ${chapters.length} chapters complete` : 'Loading progress…'}</span>
          </div>
        </section>

        <ProgressNotice loaded={loaded} storageError={storageError} />

        <section className="career-chapter-section" aria-labelledby="career-chapters-title">
          <div className="career-section-heading">
            <div>
              <p className="career-eyebrow">Your learning path</p>
              <h2 id="career-chapters-title">Interview book chapters</h2>
            </div>
            <span><Check size={16} aria-hidden="true" /> {completion}% complete</span>
          </div>
          <div className="career-chapter-grid">
            {chapters.map((chapter, index) => {
              const isComplete = Boolean(progress[role.slug]?.[chapter.slug]);
              return (
                <Link
                  className={`career-chapter-card${isComplete ? ' is-complete' : ''}`}
                  key={chapter.slug}
                  to={`/interview-book/${role.slug}/${chapter.slug}`}
                >
                  <span className="career-chapter-number">{String(index + 1).padStart(2, '0')}</span>
                  {isComplete && <span className="career-chapter-complete"><Check size={14} aria-hidden="true" /> Complete</span>}
                  <strong>{chapter.title}</strong>
                  <span className="career-chapter-description">{chapter.description}</span>
                  <span className="career-chapter-meta">
                    <span><CircleHelp size={15} aria-hidden="true" /> {chapter.questionCount} questions</span>
                    <span><Target size={15} aria-hidden="true" /> {chapter.difficulty}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <CommonModuleSection />
      </div>
    </PageFrame>
  );
}
