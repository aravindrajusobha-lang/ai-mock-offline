import { useMemo, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import CommonModuleSection from '../components/career-library/CommonModuleSection.jsx';
import DomainCard from '../components/career-library/DomainCard.jsx';
import RoleCard from '../components/career-library/RoleCard.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { CAREER_DOMAINS, CAREER_ROLES, COMMON_MODULES } from '../data/careerLibrary.js';

export default function CareerLibraryPage() {
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLowerCase();

  const matchingDomains = useMemo(() => {
    if (!normalizedQuery) return CAREER_DOMAINS;
    return CAREER_DOMAINS.filter((domain) => (
      domain.title.toLowerCase().includes(normalizedQuery)
      || domain.description.toLowerCase().includes(normalizedQuery)
      || domain.roles.some((role) => role.title.toLowerCase().includes(normalizedQuery))
    ));
  }, [normalizedQuery]);

  const matchingRoles = useMemo(() => (
    normalizedQuery
      ? CAREER_ROLES.filter((role) => role.title.toLowerCase().includes(normalizedQuery)).slice(0, 8)
      : []
  ), [normalizedQuery]);

  return (
    <PageFrame>
      <div className="career-page">
        <section className="career-hero" aria-labelledby="career-library-title">
          <div className="career-hero-copy">
            <p className="career-eyebrow">IntelliMock · Career Library</p>
            <h1 id="career-library-title">Explore IT Career Domains</h1>
            <p className="career-hero-subtitle">
              Choose your career path, explore job roles and prepare for real-world interviews with AI.
            </p>
          </div>
          <div className="career-library-search">
            <Search size={20} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search domains or job roles"
              aria-label="Search domains or job roles"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="career-library-stats" aria-label="Career library overview">
            <span><strong>{CAREER_DOMAINS.length}</strong> career domains</span>
            <span><strong>{CAREER_ROLES.length}</strong> job roles</span>
            <span><strong>{COMMON_MODULES.length}</strong> common modules</span>
          </div>
        </section>

        {matchingRoles.length > 0 && (
          <section className="career-search-results" aria-labelledby="career-role-results-title">
            <div className="career-section-heading">
              <div>
                <p className="career-eyebrow">Direct matches</p>
                <h2 id="career-role-results-title">Matching job roles</h2>
              </div>
              <span>{matchingRoles.length} shown</span>
            </div>
            <div className="career-role-grid career-role-grid-compact">
              {matchingRoles.map((role) => (
                <RoleCard key={role.slug} role={role} />
              ))}
            </div>
          </section>
        )}

        <section className="career-domain-section" aria-labelledby="career-domains-title">
          <div className="career-section-heading">
            <div>
              <p className="career-eyebrow">Find your direction</p>
              <h2 id="career-domains-title">Explore by industry domain</h2>
            </div>
            <span>{matchingDomains.length} domains</span>
          </div>
          {matchingDomains.length > 0 ? (
            <div className="career-domain-grid">
              {matchingDomains.map((domain) => <DomainCard key={domain.slug} domain={domain} />)}
            </div>
          ) : (
            <div className="career-empty-state" role="status">
              <Search size={22} aria-hidden="true" />
              <strong>No domains or roles found</strong>
              <span>Try a different title, skill, or career area.</span>
            </div>
          )}
        </section>

        <CommonModuleSection />

        <Link className="career-showcase-link" to="/book-showcase">
          Open the full-screen bookshelf
          <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </PageFrame>
  );
}
