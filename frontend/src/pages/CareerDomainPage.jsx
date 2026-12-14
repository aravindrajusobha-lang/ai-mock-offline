import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Navigate, useParams } from 'react-router-dom';
import Breadcrumbs from '../components/career-library/Breadcrumbs.jsx';
import CommonModuleSection from '../components/career-library/CommonModuleSection.jsx';
import RoleCard from '../components/career-library/RoleCard.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { getCareerDomain } from '../data/careerLibrary.js';

export default function CareerDomainPage() {
  const { domainSlug } = useParams();
  const [query, setQuery] = useState('');
  const domain = getCareerDomain(domainSlug);
  const normalizedQuery = query.trim().toLowerCase();
  const roles = useMemo(() => (
    domain?.roles.filter((role) => role.title.toLowerCase().includes(normalizedQuery)) ?? []
  ), [domain, normalizedQuery]);

  if (!domain) return <Navigate to="/career-library" replace />;
  const Icon = domain.icon;

  return (
    <PageFrame>
      <div className="career-page">
        <Breadcrumbs items={[
          { label: 'Career Library', to: '/career-library' },
          { label: domain.title },
        ]} />

        <section className="career-detail-hero" aria-labelledby="career-domain-title">
          <span className="career-detail-icon" aria-hidden="true"><Icon size={28} /></span>
          <div>
            <p className="career-eyebrow">Career domain · {domain.roles.length} roles</p>
            <h1 id="career-domain-title">{domain.title}</h1>
            <p>{domain.description}</p>
          </div>
        </section>

        <section className="career-role-section" aria-labelledby="career-roles-title">
          <div className="career-section-heading">
            <div>
              <p className="career-eyebrow">Choose a specialization</p>
              <h2 id="career-roles-title">Explore job roles</h2>
            </div>
            <label className="career-inline-search">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Filter roles"
                aria-label={`Filter ${domain.title} roles`}
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear role filter">
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </label>
          </div>
          {roles.length > 0 ? (
            <div className="career-role-grid">
              {roles.map((role) => <RoleCard key={role.slug} role={role} />)}
            </div>
          ) : (
            <div className="career-empty-state" role="status">
              <Search size={22} aria-hidden="true" />
              <strong>No roles match “{query}”</strong>
              <span>Try a shorter search or clear the filter.</span>
            </div>
          )}
        </section>

        <CommonModuleSection />
      </div>
    </PageFrame>
  );
}
