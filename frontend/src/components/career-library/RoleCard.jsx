import { ArrowUpRight, Briefcase } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function RoleCard({ role }) {
  return (
    <Link className="career-role-card" to={`/interview-book/${role.slug}`}>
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
