import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, BookOpen, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import CommonModuleSection from '../components/career-library/CommonModuleSection.jsx';
import DomainCard from '../components/career-library/DomainCard.jsx';
import RoleCard from '../components/career-library/RoleCard.jsx';
import ErrorBanner from '../components/common/ErrorBanner.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { getPortalBooks } from '../api/portal.js';
import { COMMON_MODULES } from '../data/careerLibrary.js';

export default function CareerLibraryPage() {
  const [query, setQuery] = useState('');
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const normalizedQuery = query.trim().toLowerCase();

  useEffect(() => {
    let active = true;
    getPortalBooks()
      .then(result => {
        if (active) setBooks(result);
      })
      .catch(requestError => {
        if (active) setError(requestError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const careerDomains = useMemo(() => books.map(book => ({
    ...book,
    icon: BookOpen,
    roles: book.roles.map(role => ({
      ...role,
      bookSlug: book.slug,
      summary: role.description || `Explore interview preparation for ${role.title}.`,
    })),
  })), [books]);
  const careerRoles = useMemo(() => careerDomains.flatMap(domain => domain.roles), [careerDomains]);

  const matchingDomains = useMemo(() => {
    if (!normalizedQuery) return careerDomains;
    return careerDomains.filter((domain) => (
      domain.title.toLowerCase().includes(normalizedQuery)
      || domain.description.toLowerCase().includes(normalizedQuery)
      || domain.roles.some((role) => role.title.toLowerCase().includes(normalizedQuery))
    ));
  }, [careerDomains, normalizedQuery]);

  const matchingRoles = useMemo(() => (
    normalizedQuery
      ? careerRoles.filter((role) => role.title.toLowerCase().includes(normalizedQuery)).slice(0, 8)
      : []
  ), [careerRoles, normalizedQuery]);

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
          {error && <ErrorBanner error={error} />}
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
            <span><strong>{careerDomains.length}</strong> career domains</span>
            <span><strong>{careerRoles.length}</strong> job roles</span>
            <span><strong>{COMMON_MODULES.length}</strong> common modules</span>
          </div>
        </section>

        {!loading && !error && matchingRoles.length > 0 && (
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
          {loading ? (
            <div className="career-empty-state" role="status">Loading books and career paths…</div>
          ) : matchingDomains.length > 0 ? (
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
