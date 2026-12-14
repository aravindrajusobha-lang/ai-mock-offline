import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function DomainCard({ domain }) {
  const Icon = domain.icon;

  return (
    <Link
      className="career-domain-card"
      to={`/career-library/${domain.slug}`}
      aria-label={`Explore ${domain.title}, ${domain.roles.length} job roles`}
    >
      <span className="career-card-icon" aria-hidden="true"><Icon size={22} /></span>
      <span className="career-card-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
      <strong>{domain.title}</strong>
      <span className="career-card-description">{domain.description}</span>
      <span className="career-card-count">{domain.roles.length} job roles</span>
    </Link>
  );
}
