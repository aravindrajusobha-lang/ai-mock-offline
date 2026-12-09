const stageLabels = {
  INTRO: 'Introduction', WARMUP: 'Warm-up', MAIN_QUESTIONS: 'Main questions',
  FOLLOW_UPS: 'Follow-up', CANDIDATE_QUESTIONS: 'Your questions',
  CLOSING: 'Closing', REPORT: 'Interview complete',
};

export default function ProgressBar({ current, total, stage }) {
  const valid = Number.isFinite(current) && Number.isFinite(total) && total > 0;
  const isIntro = stage === 'INTRO' || stage === 'WARMUP';
  const isComplete = stage === 'CANDIDATE_QUESTIONS' || stage === 'CLOSING' || stage === 'REPORT';
  const progressValue = valid ? (isIntro ? 0 : isComplete ? total : current) : 0;
  const progress = valid ? Math.min(100, Math.max(0, (progressValue / total) * 100)) : 0;
  const label = stage
    ? `${stageLabels[stage] ?? 'Interview'} · ${progressValue} of ${total} main questions`
    : valid ? `Question ${current} of ${total}` : 'Progress updates as you go';

  return (
    <div className="progress-block">
      <div className="progress-label">
        <span>Interview progress</span>
        <span>{label}</span>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Interview progress"
        aria-valuemin="0"
        aria-valuemax={valid ? total : 100}
        aria-valuenow={valid ? progressValue : progress}
      >
        <span style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
