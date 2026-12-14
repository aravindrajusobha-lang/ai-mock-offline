import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { COMMON_MODULES } from '../../data/careerLibrary.js';

export default function CommonModuleSection() {
  return (
    <section className="career-common-section" id="common-modules" aria-labelledby="common-modules-title">
      <div className="career-section-heading">
        <div>
          <p className="career-eyebrow">Available for every path</p>
          <h2 id="common-modules-title">Common interview modules</h2>
        </div>
        <p>Build the communication and storytelling skills that support every technical role.</p>
      </div>
      <div className="career-common-grid">
        {COMMON_MODULES.map((module) => {
          const Icon = module.icon;
          return (
            <Link
              className="career-common-card"
              key={module.slug}
              to={`/setup?role=${encodeURIComponent(module.title)}`}
            >
              <span className="career-common-icon" aria-hidden="true"><Icon size={20} /></span>
              <strong>{module.title}</strong>
              <span>{module.description}</span>
              <span className="career-common-action">
                Practice module <ArrowUpRight size={15} aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
