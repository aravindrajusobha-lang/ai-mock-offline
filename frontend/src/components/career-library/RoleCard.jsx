import { ArrowUpRight, Briefcase } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function RoleCard({ role }) {
  const destination = role.bookSlug && role.id
    ? `/career-library/${role.bookSlug}/roles/${role.id}`
    : `/interview-book/${role.slug}`;
  return (
    <Link className="career-role-card" to={destination}>
      <span className="career-role-icon" aria-hidden="true">
        <Briefcase size={19} />
      </span>
      <span className="career-role-copy">
        <strong>{role.title}</strong>
        <span>{role.summary}</span>
      </span>
      <ArrowUpRight className="career-role-arrow" size={18} aria-hidden="true" />
    </Link>
  );
}
