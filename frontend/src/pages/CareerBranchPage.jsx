import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, BookOpen, Briefcase, FileText } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import Breadcrumbs from '../components/career-library/Breadcrumbs.jsx';
import ErrorBanner from '../components/common/ErrorBanner.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { getPortalNode, getPortalQuestions } from '../api/portal.js';

function getBook(nodeType, node) {
  if (nodeType === 'role') return node.book;
  if (nodeType === 'sub-role') return node.role?.book;
  if (nodeType === 'specialization') return node.subRole?.role?.book;
  return node.specialization?.subRole?.role?.book;
}

function getBreadcrumbs(nodeType, node, book) {
  const items = [{ label: 'Career Library', to: '/career-library' }];
  if (book) items.push({ label: book.title, to: `/career-library/${book.slug}` });
  if (nodeType === 'sub-role') {
    items.push({
      label: node.role.title,
      to: `/career-library/${book.slug}/roles/${node.role.id}`,
    });
  }
  if (nodeType === 'specialization' || nodeType === 'topic') {
    const subRole = nodeType === 'specialization' ? node.subRole : node.specialization.subRole;
    const role = subRole.role;
    items.push({
      label: role.title,
      to: `/career-library/${book.slug}/roles/${role.id}`,
    });
    items.push({
      label: subRole.title,
      to: `/career-library/${book.slug}/sub-roles/${subRole.id}`,
    });
  }
  if (nodeType === 'topic') {
    const specialization = node.specialization;
    items.push({
      label: specialization.title,
      to: `/career-library/${book.slug}/specializations/${specialization.id}`,
    });
  }
  items.push({ label: node.title });
  return items;
}

function getChildren(nodeType, node) {
  if (nodeType === 'role') {
    return (node.subRoles ?? []).map(item => ({
      ...item,
      type: 'sub-roles',
      description: item.description || `Specializations for ${item.title}.`,
    }));
  }
  if (nodeType === 'sub-role') {
    return (node.specializations ?? []).map(item => ({
      ...item,
      type: 'specializations',
      description: item.description || `Topics and interview questions for ${item.title}.`,
    }));
  }
  if (nodeType === 'specialization') {
    return (node.topics ?? []).map(item => ({
      ...item,
      type: 'topics',
      description: item.description || `Study ${item.title} interview concepts.`,
    }));
  }
  return [];
}

export default function CareerBranchPage({ nodeType }) {
  const { domainSlug, nodeId } = useParams();
  const [node, setNode] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      getPortalNode(nodeType, nodeId),
      nodeType === 'specialization'
        ? getPortalQuestions({ specializationId: nodeId })
        : nodeType === 'topic'
          ? getPortalQuestions({ topicId: nodeId })
          : Promise.resolve([]),
    ])
      .then(([result, questionResults]) => {
        if (!active) return;
        setNode(result);
        setQuestions(questionResults);
      })
      .catch(requestError => {
        if (active) setError(requestError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [nodeId, nodeType]);

  const book = node ? getBook(nodeType, node) : null;
  const children = useMemo(
    () => node ? getChildren(nodeType, node) : [],
    [node, nodeType],
  );
  const parentPath = `/career-library/${domainSlug}`;

  if (loading) {
    return <PageFrame><div className="career-page"><div className="career-empty-state" role="status">Loading interview pathway…</div></div></PageFrame>;
  }
  if (error) {
    return <PageFrame><div className="career-page"><ErrorBanner error={error} /></div></PageFrame>;
  }
  if (!node || !book || book.slug !== domainSlug) {
    return <PageFrame><div className="career-page"><ErrorBanner error={new Error('This career pathway could not be found.')} /></div></PageFrame>;
  }

  return (
    <PageFrame>
      <div className="career-page">
        <Breadcrumbs items={getBreadcrumbs(nodeType, node, book)} />
        <section className="career-detail-hero" aria-labelledby="career-node-title">
          <span className="career-detail-icon" aria-hidden="true">
            {nodeType === 'topic' ? <FileText size={28} /> : <Briefcase size={28} />}
          </span>
          <div>
            <p className="career-eyebrow">{book.title} · Interview pathway</p>
            <h1 id="career-node-title">{node.title}</h1>
            {node.description && <p>{node.description}</p>}
          </div>
        </section>

        {children.length > 0 && (
          <section className="career-role-section" aria-labelledby="career-children-title">
            <div className="career-section-heading">
              <div>
                <p className="career-eyebrow">Continue exploring</p>
                <h2 id="career-children-title">
                  {nodeType === 'role' ? 'Sub-roles' : nodeType === 'sub-role' ? 'Specializations' : 'Topics'}
                </h2>
              </div>
              <span>{children.length} available</span>
            </div>
            <div className="career-role-grid">
              {children.map(child => (
                <Link
                  className="career-role-card"
                  key={child.id}
                  to={`${parentPath}/${child.type}/${child.id}`}
                >
                  <span className="career-role-icon" aria-hidden="true"><BookOpen size={19} /></span>
                  <span className="career-role-copy">
                    <strong>{child.title}</strong>
                    <span>{child.description}</span>
                  </span>
                  <ArrowUpRight className="career-role-arrow" size={18} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {(nodeType === 'specialization' || nodeType === 'topic') && (
          <section className="career-chapter-section" aria-labelledby="career-questions-title">
            <div className="career-section-heading">
              <div>
                <p className="career-eyebrow">Practice</p>
                <h2 id="career-questions-title">Interview questions</h2>
              </div>
              <span>{questions.length} questions</span>
            </div>
            {questions.length > 0 ? (
              <ol className="career-question-list">
                {questions.map(question => (
                  <li className="career-question-card" key={question.id}>
                    <strong>{question.question}</strong>
                    <p>{question.answer || question.expectedAnswer}</p>
                    {question.explanation && <p>{question.explanation}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <div className="career-empty-state" role="status">No published questions are available here yet.</div>
            )}
          </section>
        )}
      </div>
    </PageFrame>
  );
}
