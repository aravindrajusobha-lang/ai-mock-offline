const OPTIONS = {
  role: [
    'Coding Fundamentals',
    'Algorithms & DSA',
    'Frontend Development',
    'Backend Development',
    'System Design',
    'Behavioral Interview',
    'HR & Career',
  ],
  level: ['Fresher', '1-3 yrs', '3+ yrs'],
  mode: ['Technical', 'Behavioral', 'Mixed'],
};

const LABELS = { role: 'Role', level: 'Level', mode: 'Mode' };

export default function SetupPanel({ session, onChange, onStart, loading }) {
  return (
    <div className="interview-setup" aria-label="Interview setup">
      {Object.entries(OPTIONS).map(([key, options]) => (
        <fieldset className="setup-choice" key={key}>
          <legend>{LABELS[key]}</legend>
          <div className="setup-chips" role="group" aria-label={LABELS[key]}>
            {options.map(option => (
              <button
                className={`setup-chip${session[key] === option ? ' is-selected' : ''}`}
                key={option}
                type="button"
                aria-pressed={session[key] === option}
                onClick={() => onChange(key, option)}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <button className="interview-start-button" type="button" onClick={onStart} disabled={loading}>
        Start free interview <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
