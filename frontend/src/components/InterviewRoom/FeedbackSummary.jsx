import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';

function FeedbackList({ title, items, className }) {
  return (
    <section className={`summary-list ${className}`}>
      <h4>{title}</h4>
      <ul>{items.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}</ul>
    </section>
  );
}

export default function FeedbackSummary({ summary, onRestart }) {
  if (!summary) return null;
  return (
    <section className="feedback-summary" aria-label="Interview feedback summary">
      <div className="summary-heading">
        <span><Sparkles size={15} /></span>
        <div><strong>Session feedback</strong><small>Your practice, thoughtfully reviewed</small></div>
        <div className="summary-score"><b>{summary.overallScore}</b><small>/ 10</small></div>
      </div>
      <FeedbackList title="Strengths" items={summary.strengths || []} className="summary-strengths" />
      <FeedbackList title="Areas to improve" items={summary.weaknesses || []} className="summary-weaknesses" />
      <FeedbackList title="Your next steps" items={summary.nextSteps || []} className="summary-next-steps" />
      <button className="summary-restart" type="button" onClick={onRestart}>
        <RotateCcw size={14} /> Start new interview <ArrowRight size={14} />
      </button>
    </section>
  );
}
